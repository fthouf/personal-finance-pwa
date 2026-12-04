"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Account,
  Category,
  ExternalLoan,
  FinanceState,
  RecurringRule,
  RecurringStatus,
  SavingsGoal,
  Transaction,
} from "@/types/finance";
import {
  applyEarlyPayoffToSchedules,
  buildInstallmentSchedules,
  buildMonthlySnapshotRecord,
  computeAccountBalances,
  computeActiveInstallments,
  computeExternalLoans,
  computeMonthlyMetrics,
  computeObligationsForecast,
} from "@/lib/finance-engine";
import { createInitialSeedState, DEFAULT_CATEGORIES } from "@/lib/seed-data";
import { getScheduledDateForMonth, getTodayISO } from "@/lib/format";
import { newUUID } from "@/lib/id";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import {
  fetchFinanceStateFromSupabase,
  seedInitialStateToSupabase,
} from "@/lib/supabase/sync";

const STORAGE_KEY = "kasa_finance_state_v2";
const DEFAULT_MONTH = "2026-11";

const EMPTY_FINANCE_STATE: FinanceState = {
  accounts: [],
  categories: [],
  externalLoans: [],
  transactions: [],
  installmentSchedules: [],
  savingsGoals: [],
  monthlySnapshots: [],
  recurringRules: [],
};

export interface ToastNotice {
  id: string;
  message: string;
  tone: "default" | "success" | "warning";
}

export interface ScheduledRecurringItem {
  rule: RecurringRule;
  billingMonth: string;
  scheduledDate: string;
  isDueNow: boolean; // today >= scheduledDate (waiting for confirm)
}

interface FinanceContextValue {
  state: FinanceState;
  activeMonth: string;
  setActiveMonth: (month: string) => void;
  hydrated: boolean;
  todayISO: string;

  // Quick-Add / Edit Drawer controls
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  editingTransaction: Transaction | null;
  setEditingTransaction: (tx: Transaction | null) => void;

  // Computed selectors for activeMonth
  metrics: ReturnType<typeof computeMonthlyMetrics>;
  accountBalances: ReturnType<typeof computeAccountBalances>;
  externalLoansComputed: ReturnType<typeof computeExternalLoans>;
  activeInstallments: ReturnType<typeof computeActiveInstallments>;
  forecast: ReturnType<typeof computeObligationsForecast>;
  scheduledRecurringInMonth: ScheduledRecurringItem[];
  futureTransactionsInMonth: Transaction[];

  // Recurring Rules Lifecycle
  addRecurringRule: (
    input: Omit<
      RecurringRule,
      "id" | "created_at" | "skipped_months" | "posted_months" | "status"
    >
  ) => void;
  updateRecurringRule: (id: string, patch: Partial<RecurringRule>) => void;
  setRecurringRuleStatus: (id: string, status: RecurringStatus) => void;
  skipRecurringRuleMonth: (id: string, month: string) => void;
  postRecurringRuleNow: (id: string, month: string, overrideDate?: string) => void;
  deleteRecurringRule: (id: string) => void;
  postFutureTransactionNow: (txId: string) => void;

  // Mutations
  addTransaction: (
    input: Omit<Transaction, "id" | "created_at">
  ) => Transaction;
  updateTransaction: (
    id: string,
    patch: Partial<Omit<Transaction, "id" | "created_at">>
  ) => void;
  deleteTransaction: (id: string) => void;
  triggerEarlyPayoff: (
    transactionId: string,
    payoffMonth: string,
    penaltyFee: number
  ) => void;

  // External Loans
  addExternalLoan: (
    input: Omit<ExternalLoan, "id" | "created_at" | "is_active">
  ) => void;
  payExternalLoanMonth: (
    loanId: string,
    fromLiquidAccountId: string,
    payDate?: string
  ) => void;
  deleteExternalLoan: (loanId: string) => void;

  // Accounts & Categories
  addAccount: (input: Omit<Account, "id" | "created_at" | "is_active">) => void;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  toggleAccountActive: (id: string) => void;
  addCategory: (input: Omit<Category, "id" | "is_active">) => void;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  seedDefaultCategories: () => number;

  // Savings Goals & Market Sync
  addSavingsGoal: (input: Omit<SavingsGoal, "id" | "created_at">) => void;
  contributeSavingsGoal: (id: string, delta: number) => void;
  deleteSavingsGoal: (id: string) => void;
  syncMonthEndMarketValues: (
    marketValuesByAccountId: Record<string, number>
  ) => void;

  // Reset & Notifications
  resetDemoData: () => void;
  clearAllUserData: () => Promise<void>;
  toasts: ToastNotice[];
  pushToast: (message: string, tone?: ToastNotice["tone"]) => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<FinanceState>(() =>
    isSupabaseConfigured() ? EMPTY_FINANCE_STATE : createInitialSeedState()
  );
  const todayISO = useMemo(() => getTodayISO(), []);
  const [activeMonth, setActiveMonth] = useState<string>(() =>
    getTodayISO().slice(0, 7)
  );
  const [hydrated, setHydrated] = useState(false);
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<Transaction | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const pushToast = useCallback(
    (message: string, tone: ToastNotice["tone"] = "default") => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Hydrate from Supabase (when configured & logged in) or localStorage
  useEffect(() => {
    let active = true;

    async function loadForUser(
      supabase: NonNullable<ReturnType<typeof createClient>>,
      userId: string
    ) {
      if (!active) return;
      setSupabaseUserId(userId);
      const remote = await fetchFinanceStateFromSupabase(supabase);
      if (remote && active) {
        if (remote.categories.length === 0) {
          // Fresh production account: seed only default categories (0 accounts, 0 transactions, 0 loans)
          const cleanSeed: FinanceState = {
            accounts: [],
            categories: DEFAULT_CATEGORIES,
            externalLoans: [],
            transactions: [],
            installmentSchedules: [],
            savingsGoals: [],
            monthlySnapshots: [],
            recurringRules: [],
          };
          await seedInitialStateToSupabase(supabase, userId, cleanSeed);
          setState(cleanSeed);
        } else {
          setState(remote);
        }
      }
      if (active) setHydrated(true);
    }

    async function init() {
      const supabase = createClient();
      if (supabase && isSupabaseConfigured()) {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && active) {
          await loadForUser(supabase, user.id);
        } else if (active) {
          setHydrated(true);
        }

        const { data: sub } = supabase.auth.onAuthStateChange(
          async (event, session) => {
            if (!active) return;
            if (
              (event === "SIGNED_IN" || event === "INITIAL_SESSION") &&
              session?.user
            ) {
              await loadForUser(supabase, session.user.id);
            } else if (event === "SIGNED_OUT") {
              setSupabaseUserId(null);
              setState(EMPTY_FINANCE_STATE);
            }
          }
        );

        return () => {
          sub.subscription.unsubscribe();
        };
      }

      try {
        const saved = window.localStorage.getItem(STORAGE_KEY);
        if (saved && active) {
          const parsed = JSON.parse(saved) as Partial<FinanceState>;
          if (
            parsed &&
            Array.isArray(parsed.accounts) &&
            Array.isArray(parsed.transactions)
          ) {
            setState({
              accounts: parsed.accounts,
              categories: parsed.categories ?? DEFAULT_CATEGORIES,
              externalLoans: parsed.externalLoans ?? [],
              transactions: parsed.transactions,
              installmentSchedules: parsed.installmentSchedules ?? [],
              savingsGoals: parsed.savingsGoals ?? [],
              monthlySnapshots: parsed.monthlySnapshots ?? [],
              recurringRules: parsed.recurringRules ?? [],
            });
          }
        }
      } catch {
        // Fallback to initial seed state
      }
      if (active) setHydrated(true);
    }

    let cleanupSub: (() => void) | undefined;
    init().then((cleanup) => {
      if (typeof cleanup === "function") cleanupSub = cleanup;
    });

    return () => {
      active = false;
      cleanupSub?.();
    };
  }, []);

  // Safe current-month-only auto-posting for active auto_post recurring rules
  // (Never silently backfills missed past months; automatically ends rules past end_month)
  useEffect(() => {
    if (!hydrated || state.recurringRules.length === 0) return;
    const currentMonth = todayISO.slice(0, 7);

    let changed = false;
    const newTxs: Transaction[] = [];
    const rulePatches: {
      id: string;
      posted_months: string[];
      status: RecurringStatus;
    }[] = [];

    const updatedRules = state.recurringRules.map((rule) => {
      if (rule.status !== "active") return rule;

      if (rule.end_month && currentMonth > rule.end_month) {
        changed = true;
        rulePatches.push({
          id: rule.id,
          posted_months: rule.posted_months,
          status: "ended",
        });
        return { ...rule, status: "ended" as const };
      }

      if (currentMonth < rule.start_month) return rule;
      if (
        rule.posted_months.includes(currentMonth) ||
        rule.skipped_months.includes(currentMonth)
      ) {
        return rule;
      }

      const schedDate = getScheduledDateForMonth(
        currentMonth,
        rule.day_of_month,
        rule.use_last_day_of_month
      );

      if (rule.auto_post && todayISO >= schedDate) {
        changed = true;
        const tx: Transaction = {
          id: newUUID(),
          tx_date: schedDate,
          amount: rule.amount,
          tx_type: rule.tx_type,
          from_account_id: rule.tx_type === "expense" ? rule.account_id : null,
          to_account_id: rule.tx_type === "income" ? rule.account_id : null,
          category_id: rule.category_id,
          tenure_months: 1,
          upfront_fee: 0,
          monthly_fee: 0,
          is_reimbursable: false,
          recurring_rule_id: rule.id,
          note: rule.note || rule.name,
          created_at: new Date().toISOString(),
        };
        newTxs.push(tx);

        const nextPosted = [...rule.posted_months, currentMonth];
        const nextStatus: RecurringStatus =
          rule.end_month != null && currentMonth >= rule.end_month
            ? "ended"
            : rule.status;

        rulePatches.push({
          id: rule.id,
          posted_months: nextPosted,
          status: nextStatus,
        });

        return {
          ...rule,
          posted_months: nextPosted,
          status: nextStatus,
        };
      }

      return rule;
    });

    if (!changed) return;

    setState((prev) => ({
      ...prev,
      recurringRules: updatedRules,
      transactions: [...newTxs, ...prev.transactions],
    }));

    if (isSupabaseConfigured()) {
      const supabase = createClient();
      if (supabase) {
        void (async () => {
          const uid =
            supabaseUserId || (await supabase.auth.getUser()).data.user?.id;
          if (!uid) return;
          if (newTxs.length > 0) {
            await supabase
              .from("transactions")
              .insert(newTxs.map((t) => ({ ...t, user_id: uid })));
          }
          for (const patch of rulePatches) {
            await supabase
              .from("recurring_rules")
              .update({
                posted_months: patch.posted_months,
                status: patch.status,
              })
              .eq("id", patch.id);
          }
        })();
      }
    }
  }, [hydrated, todayISO, state.recurringRules, supabaseUserId]);

  // Persist to localStorage after hydration (only in local preview mode)
  useEffect(() => {
    if (!hydrated || isSupabaseConfigured()) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, hydrated]);

  // Global keyboard shortcut: 'n' opens Quick-Add when not focused in an input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setEditingTransaction(null);
        setQuickAddOpen(true);
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === "n") {
        e.preventDefault();
        setEditingTransaction(null);
        setQuickAddOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const runDb = useCallback(
    async (
      fn: (
        supabase: NonNullable<ReturnType<typeof createClient>>,
        userId: string
      ) => Promise<void>
    ) => {
      if (!isSupabaseConfigured()) return;
      const supabase = createClient();
      if (!supabase) return;

      let uid = supabaseUserId;
      if (!uid) {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        uid = user?.id ?? null;
        if (uid) setSupabaseUserId(uid);
      }
      if (!uid) return;

      try {
        await fn(supabase, uid);
      } catch (err) {
        console.error("Supabase sync failed:", err);
        pushToast("Cloud sync error — please check connection", "warning");
      }
    },
    [supabaseUserId, pushToast]
  );

  const addTransaction = useCallback(
    (input: Omit<Transaction, "id" | "created_at">): Transaction => {
      const tx: Transaction = {
        ...input,
        id: newUUID(),
        created_at: new Date().toISOString(),
      };

      const fromAcc = state.accounts.find((a) => a.id === tx.from_account_id);
      const generatedSchedules =
        tx.tx_type === "expense" &&
        fromAcc?.account_type === "credit" &&
        tx.tenure_months > 1
          ? buildInstallmentSchedules(tx)
          : [];

      setState((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
        installmentSchedules: [
          ...prev.installmentSchedules,
          ...generatedSchedules,
        ],
      }));

      void runDb(async (supabase, userId) => {
        await supabase.from("transactions").insert({ ...tx, user_id: userId });
        if (generatedSchedules.length > 0) {
          await supabase.from("installment_schedules").insert(
            generatedSchedules.map(({ total_due: _td, ...rest }) => ({
              ...rest,
              user_id: userId,
            }))
          );
        }
      });

      pushToast(
        tx.tx_date > todayISO
          ? `Scheduled for ${tx.tx_date} (excluded from today's balance)`
          : tx.tx_type === "transfer"
          ? "Transfer logged (excluded from cashflow)"
          : tx.tenure_months > 1
          ? `Expense logged across ${tx.tenure_months} monthly installments`
          : "Transaction logged",
        "success"
      );

      return tx;
    },
    [pushToast, todayISO, state.accounts, runDb]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Omit<Transaction, "id" | "created_at">>) => {
      const existing = state.transactions.find((t) => t.id === id);
      if (!existing) return;

      const updatedTx: Transaction = {
        ...existing,
        ...patch,
        installment_status:
          patch.tenure_months === 1
            ? "completed"
            : patch.installment_status || existing.installment_status || "active",
      };

      const fromAcc = state.accounts.find(
        (a) => a.id === updatedTx.from_account_id
      );
      const regenerated =
        updatedTx.tx_type === "expense" &&
        fromAcc?.account_type === "credit" &&
        updatedTx.tenure_months > 1
          ? buildInstallmentSchedules(updatedTx)
          : [];

      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === id ? updatedTx : t
        ),
        installmentSchedules: [
          ...prev.installmentSchedules.filter((s) => s.transaction_id !== id),
          ...regenerated,
        ],
      }));

      void runDb(async (supabase, userId) => {
        await supabase.from("transactions").update(patch).eq("id", id);
        await supabase
          .from("installment_schedules")
          .delete()
          .eq("transaction_id", id);
        if (regenerated.length > 0) {
          await supabase.from("installment_schedules").insert(
            regenerated.map(({ total_due: _td, ...rest }) => ({
              ...rest,
              user_id: userId,
            }))
          );
        }
      });

      pushToast("Transaction updated & ledger recalculated", "success");
    },
    [pushToast, state.transactions, state.accounts, runDb]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
        installmentSchedules: prev.installmentSchedules.filter(
          (s) => s.transaction_id !== id
        ),
      }));
      void runDb(async (supabase) => {
        await supabase.from("transactions").delete().eq("id", id);
      });
      pushToast("Transaction removed", "default");
    },
    [pushToast, runDb]
  );

  const triggerEarlyPayoff = useCallback(
    (transactionId: string, payoffMonth: string, penaltyFee: number) => {
      const nextSchedules = applyEarlyPayoffToSchedules(
        state.installmentSchedules,
        transactionId,
        payoffMonth,
        penaltyFee
      );
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === transactionId
            ? { ...t, installment_status: "early_payoff" as const }
            : t
        ),
        installmentSchedules: nextSchedules,
      }));
      void runDb(async (supabase, userId) => {
        await supabase
          .from("transactions")
          .update({ installment_status: "early_payoff" })
          .eq("id", transactionId);
        await supabase
          .from("installment_schedules")
          .delete()
          .eq("transaction_id", transactionId);
        const txRows = nextSchedules.filter(
          (s) => s.transaction_id === transactionId
        );
        if (txRows.length > 0) {
          await supabase.from("installment_schedules").insert(
            txRows.map(({ total_due: _td, ...rest }) => ({
              ...rest,
              user_id: userId,
            }))
          );
        }
      });
      pushToast(`Early payoff settled in ${payoffMonth}`, "success");
    },
    [pushToast, state.installmentSchedules, runDb]
  );

  const addExternalLoan = useCallback(
    (input: Omit<ExternalLoan, "id" | "created_at" | "is_active">) => {
      const loan: ExternalLoan = {
        ...input,
        id: newUUID(),
        is_active: true,
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        externalLoans: [...prev.externalLoans, loan],
      }));
      void runDb(async (supabase, userId) => {
        await supabase.from("external_loans").insert({ ...loan, user_id: userId });
      });
      pushToast(`Added external loan "${loan.name}"`, "success");
    },
    [pushToast, runDb]
  );

  const payExternalLoanMonth = useCallback(
    (loanId: string, fromLiquidAccountId: string, payDate?: string) => {
      const loan = state.externalLoans.find((l) => l.id === loanId);
      if (!loan) return;

      const day = String(Math.min(28, loan.billing_day || 10)).padStart(2, "0");
      const txDate = payDate || `${activeMonth}-${day}`;

      const tx: Transaction = {
        id: newUUID(),
        tx_date: txDate,
        amount: loan.monthly_payment,
        tx_type: "expense",
        from_account_id: fromLiquidAccountId,
        category_id:
          loan.linked_category_id || "11111111-1111-4111-8111-000000000011",
        external_loan_id: loan.id,
        tenure_months: 1,
        upfront_fee: 0,
        monthly_fee: 0,
        is_reimbursable: false,
        note: `${loan.name} — Monthly Installment`,
        created_at: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
      }));
      void runDb(async (supabase, userId) => {
        await supabase.from("transactions").insert({ ...tx, user_id: userId });
      });
      pushToast("Monthly loan payment logged", "success");
    },
    [activeMonth, pushToast, state.externalLoans, runDb]
  );

  const deleteExternalLoan = useCallback(
    (loanId: string) => {
      setState((prev) => ({
        ...prev,
        externalLoans: prev.externalLoans.filter((l) => l.id !== loanId),
      }));
      void runDb(async (supabase) => {
        await supabase.from("external_loans").delete().eq("id", loanId);
      });
      pushToast("External loan removed", "default");
    },
    [pushToast, runDb]
  );

  const addAccount = useCallback(
    (input: Omit<Account, "id" | "created_at" | "is_active">) => {
      const acc: Account = {
        ...input,
        id: newUUID(),
        is_active: true,
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, accounts: [...prev.accounts, acc] }));
      void runDb(async (supabase, userId) => {
        await supabase.from("accounts").insert({ ...acc, user_id: userId });
      });
      pushToast(`Account "${acc.name}" added`, "success");
    },
    [pushToast, runDb]
  );

  const updateAccount = useCallback(
    (id: string, patch: Partial<Account>) => {
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, ...patch } : a
        ),
      }));
      void runDb(async (supabase) => {
        await supabase.from("accounts").update(patch).eq("id", id);
      });
      pushToast("Account updated", "success");
    },
    [pushToast, runDb]
  );

  const toggleAccountActive = useCallback(
    (id: string) => {
      const current = state.accounts.find((a) => a.id === id);
      if (!current) return;
      const nextActive = !current.is_active;
      setState((prev) => ({
        ...prev,
        accounts: prev.accounts.map((a) =>
          a.id === id ? { ...a, is_active: nextActive } : a
        ),
      }));
      void runDb(async (supabase) => {
        await supabase
          .from("accounts")
          .update({ is_active: nextActive })
          .eq("id", id);
      });
    },
    [state.accounts, runDb]
  );

  const addCategory = useCallback(
    (input: Omit<Category, "id" | "is_active">) => {
      const cat: Category = {
        ...input,
        id: newUUID(),
        is_active: true,
      };
      setState((prev) => ({ ...prev, categories: [...prev.categories, cat] }));
      void runDb(async (supabase, userId) => {
        await supabase.from("categories").insert({ ...cat, user_id: userId });
      });
      pushToast(`Category "${cat.name}" added`, "success");
    },
    [pushToast, runDb]
  );

  const updateCategory = useCallback(
    (id: string, patch: Partial<Category>) => {
      setState((prev) => ({
        ...prev,
        categories: prev.categories.map((c) =>
          c.id === id ? { ...c, ...patch } : c
        ),
      }));
      void runDb(async (supabase) => {
        await supabase.from("categories").update(patch).eq("id", id);
      });
      pushToast("Budget cap saved", "success");
    },
    [pushToast, runDb]
  );

  const seedDefaultCategories = useCallback((): number => {
    const existingNames = new Set(
      state.categories.map((c) => c.name.toLowerCase())
    );
    const missing = DEFAULT_CATEGORIES.filter(
      (d) => !existingNames.has(d.name.toLowerCase())
    );
    if (missing.length > 0) {
      setState((prev) => ({
        ...prev,
        categories: [...prev.categories, ...missing],
      }));
      void runDb(async (supabase, userId) => {
        await supabase
          .from("categories")
          .upsert(missing.map((c) => ({ ...c, user_id: userId })));
      });
    }
    pushToast(
      missing.length > 0
        ? `Seeded ${missing.length} missing default categories`
        : "All default categories are already present",
      "success"
    );
    return missing.length;
  }, [pushToast, state.categories, runDb]);

  const addSavingsGoal = useCallback(
    (input: Omit<SavingsGoal, "id" | "created_at">) => {
      const goal: SavingsGoal = {
        ...input,
        id: newUUID(),
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        savingsGoals: [...prev.savingsGoals, goal],
      }));
      void runDb(async (supabase, userId) => {
        await supabase.from("savings_goals").insert({ ...goal, user_id: userId });
      });
      pushToast(`Created savings goal "${goal.name}"`, "success");
    },
    [pushToast, runDb]
  );

  const contributeSavingsGoal = useCallback(
    (id: string, delta: number) => {
      const goal = state.savingsGoals.find((g) => g.id === id);
      if (!goal) return;
      const nextAmount = Math.max(0, goal.current_amount + delta);
      setState((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.map((g) =>
          g.id === id ? { ...g, current_amount: nextAmount } : g
        ),
      }));
      void runDb(async (supabase) => {
        await supabase
          .from("savings_goals")
          .update({ current_amount: nextAmount })
          .eq("id", id);
      });
      pushToast("Savings goal progress updated", "success");
    },
    [pushToast, state.savingsGoals, runDb]
  );

  const deleteSavingsGoal = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        savingsGoals: prev.savingsGoals.filter((g) => g.id !== id),
      }));
      void runDb(async (supabase) => {
        await supabase.from("savings_goals").delete().eq("id", id);
      });
      pushToast("Savings goal removed", "default");
    },
    [pushToast, runDb]
  );

  const syncMonthEndMarketValues = useCallback(
    (marketValuesByAccountId: Record<string, number>) => {
      const snapshot = buildMonthlySnapshotRecord(
        state,
        activeMonth,
        marketValuesByAccountId
      );
      setState((prev) => {
        const updatedAccounts = prev.accounts.map((acc) =>
          acc.account_type === "investment" &&
          marketValuesByAccountId[acc.id] != null
            ? { ...acc, market_value: marketValuesByAccountId[acc.id] }
            : acc
        );
        const otherSnapshots = prev.monthlySnapshots.filter(
          (s) => s.snapshot_month !== activeMonth
        );
        const nextSnapshots = [...otherSnapshots, snapshot].sort((a, b) =>
          a.snapshot_month.localeCompare(b.snapshot_month)
        );

        return {
          ...prev,
          accounts: updatedAccounts,
          monthlySnapshots: nextSnapshots,
        };
      });
      void runDb(async (supabase, userId) => {
        for (const [accId, mVal] of Object.entries(marketValuesByAccountId)) {
          await supabase
            .from("accounts")
            .update({ market_value: mVal })
            .eq("id", accId);
        }
        const { valuation_adjustment: _va, ...snapPayload } = snapshot;
        await supabase
          .from("monthly_snapshots")
          .upsert(
            { ...snapPayload, user_id: userId },
            { onConflict: "user_id,snapshot_month" }
          );
      });
      pushToast(
        `Month-end snapshot locked for ${activeMonth} (cashflow isolated)`,
        "success"
      );
    },
    [activeMonth, pushToast, state, runDb]
  );

  const addRecurringRule = useCallback(
    (
      input: Omit<
        RecurringRule,
        "id" | "created_at" | "skipped_months" | "posted_months" | "status"
      >
    ) => {
      const rule: RecurringRule = {
        ...input,
        id: newUUID(),
        status: "active",
        skipped_months: [],
        posted_months: [],
        created_at: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        recurringRules: [...prev.recurringRules, rule],
      }));
      void runDb(async (supabase, userId) => {
        await supabase
          .from("recurring_rules")
          .insert({ ...rule, user_id: userId });
      });
      pushToast(`Recurring rule "${rule.name}" created`, "success");
    },
    [pushToast, runDb]
  );

  const updateRecurringRule = useCallback(
    (id: string, patch: Partial<RecurringRule>) => {
      setState((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.map((r) =>
          r.id === id ? { ...r, ...patch } : r
        ),
      }));
      void runDb(async (supabase) => {
        await supabase.from("recurring_rules").update(patch).eq("id", id);
      });
      pushToast("Recurring rule updated (applies to future months)", "success");
    },
    [pushToast, runDb]
  );

  const setRecurringRuleStatus = useCallback(
    (id: string, status: RecurringStatus) => {
      setState((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.map((r) =>
          r.id === id ? { ...r, status } : r
        ),
      }));
      void runDb(async (supabase) => {
        await supabase.from("recurring_rules").update({ status }).eq("id", id);
      });
      pushToast(
        status === "paused"
          ? "Recurring rule paused (past entries untouched)"
          : status === "ended"
          ? "Recurring rule stopped permanently (past entries untouched)"
          : "Recurring rule resumed",
        "default"
      );
    },
    [pushToast, runDb]
  );

  const skipRecurringRuleMonth = useCallback(
    (id: string, month: string) => {
      const rule = state.recurringRules.find((r) => r.id === id);
      if (!rule || rule.skipped_months.includes(month)) return;
      const nextSkipped = [...rule.skipped_months, month];
      setState((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.map((r) =>
          r.id === id ? { ...r, skipped_months: nextSkipped } : r
        ),
      }));
      void runDb(async (supabase) => {
        await supabase
          .from("recurring_rules")
          .update({ skipped_months: nextSkipped })
          .eq("id", id);
      });
      pushToast(`Skipped recurring entry for ${month}`, "default");
    },
    [pushToast, state.recurringRules, runDb]
  );

  const postRecurringRuleNow = useCallback(
    (id: string, month: string, overrideDate?: string) => {
      const rule = state.recurringRules.find((r) => r.id === id);
      if (!rule || rule.posted_months.includes(month)) return;

      const postDate = overrideDate || todayISO;
      const tx: Transaction = {
        id: newUUID(),
        tx_date: postDate,
        amount: rule.amount,
        tx_type: rule.tx_type,
        from_account_id: rule.tx_type === "expense" ? rule.account_id : null,
        to_account_id: rule.tx_type === "income" ? rule.account_id : null,
        category_id: rule.category_id,
        tenure_months: 1,
        upfront_fee: 0,
        monthly_fee: 0,
        is_reimbursable: false,
        recurring_rule_id: rule.id,
        note: rule.note || rule.name,
        created_at: new Date().toISOString(),
      };

      const shouldEnd = rule.end_month != null && month >= rule.end_month;
      const nextPosted = [...rule.posted_months, month];
      const nextStatus = shouldEnd ? ("ended" as const) : rule.status;

      setState((prev) => ({
        ...prev,
        transactions: [tx, ...prev.transactions],
        recurringRules: prev.recurringRules.map((r) =>
          r.id === id
            ? {
                ...r,
                posted_months: nextPosted,
                status: nextStatus,
              }
            : r
        ),
      }));
      void runDb(async (supabase, userId) => {
        await supabase.from("transactions").insert({ ...tx, user_id: userId });
        await supabase
          .from("recurring_rules")
          .update({ posted_months: nextPosted, status: nextStatus })
          .eq("id", id);
      });
      pushToast("Recurring entry posted to ledger", "success");
    },
    [pushToast, todayISO, state.recurringRules, runDb]
  );

  const deleteRecurringRule = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        recurringRules: prev.recurringRules.filter((r) => r.id !== id),
      }));
      void runDb(async (supabase) => {
        await supabase.from("recurring_rules").delete().eq("id", id);
      });
      pushToast("Recurring rule deleted (past entries untouched)", "default");
    },
    [pushToast, runDb]
  );

  const postFutureTransactionNow = useCallback(
    (txId: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) =>
          t.id === txId ? { ...t, tx_date: todayISO } : t
        ),
      }));
      void runDb(async (supabase) => {
        await supabase
          .from("transactions")
          .update({ tx_date: todayISO })
          .eq("id", txId);
      });
      pushToast("Scheduled entry posted to today's balance", "success");
    },
    [pushToast, todayISO, runDb]
  );

  const clearAllUserData = useCallback(async () => {
    setState((prev) => ({
      ...EMPTY_FINANCE_STATE,
      categories: prev.categories.length > 0 ? prev.categories : DEFAULT_CATEGORIES,
    }));

    if (isSupabaseConfigured()) {
      await runDb(async (supabase, userId) => {
        await supabase.from("installment_schedules").delete().eq("user_id", userId);
        await supabase.from("transactions").delete().eq("user_id", userId);
        await supabase.from("recurring_rules").delete().eq("user_id", userId);
        await supabase.from("external_loans").delete().eq("user_id", userId);
        await supabase.from("savings_goals").delete().eq("user_id", userId);
        await supabase.from("monthly_snapshots").delete().eq("user_id", userId);
        await supabase.from("accounts").delete().eq("user_id", userId);
      });
    } else {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            ...EMPTY_FINANCE_STATE,
            categories: DEFAULT_CATEGORIES,
          })
        );
      } catch {
        // ignore
      }
    }

    pushToast("All accounts, loans, and transactions cleared", "success");
  }, [runDb, pushToast]);

  const resetDemoData = useCallback(() => {
    if (supabaseUserId) {
      pushToast(
        "Connected to Supabase production — manage accounts & entries directly in Settings or Ledger",
        "warning"
      );
      return;
    }
    const fresh = createInitialSeedState();
    setState(fresh);
    setActiveMonth(DEFAULT_MONTH);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
    pushToast("Demo ledger reset to initial state", "default");
  }, [pushToast, supabaseUserId]);

  const metrics = useMemo(
    () => computeMonthlyMetrics(state, activeMonth, todayISO),
    [state, activeMonth, todayISO]
  );
  const accountBalances = useMemo(
    () => computeAccountBalances(state, activeMonth, todayISO),
    [state, activeMonth, todayISO]
  );
  const externalLoansComputed = useMemo(
    () => computeExternalLoans(state, activeMonth),
    [state, activeMonth]
  );
  const activeInstallments = useMemo(
    () => computeActiveInstallments(state, activeMonth),
    [state, activeMonth]
  );
  const forecast = useMemo(
    () => computeObligationsForecast(state, activeMonth, 6),
    [state, activeMonth]
  );

  const futureTransactionsInMonth = useMemo(
    () =>
      state.transactions
        .filter(
          (t) =>
            t.tx_date.slice(0, 7) === activeMonth && t.tx_date > todayISO
        )
        .sort((a, b) => a.tx_date.localeCompare(b.tx_date)),
    [state.transactions, activeMonth, todayISO]
  );

  const scheduledRecurringInMonth = useMemo<ScheduledRecurringItem[]>(() => {
    return state.recurringRules
      .filter((r) => {
        if (r.status !== "active") return false;
        if (activeMonth < r.start_month) return false;
        if (r.end_month && activeMonth > r.end_month) return false;
        if (r.posted_months.includes(activeMonth)) return false;
        if (r.skipped_months.includes(activeMonth)) return false;
        return true;
      })
      .map((rule) => {
        const scheduledDate = getScheduledDateForMonth(
          activeMonth,
          rule.day_of_month,
          rule.use_last_day_of_month
        );
        return {
          rule,
          billingMonth: activeMonth,
          scheduledDate,
          isDueNow: todayISO >= scheduledDate,
        };
      })
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate));
  }, [state.recurringRules, activeMonth, todayISO]);

  const value = useMemo(
    () => ({
      state,
      activeMonth,
      setActiveMonth,
      hydrated,
      todayISO,
      quickAddOpen,
      setQuickAddOpen,
      editingTransaction,
      setEditingTransaction,
      metrics,
      accountBalances,
      externalLoansComputed,
      activeInstallments,
      forecast,
      scheduledRecurringInMonth,
      futureTransactionsInMonth,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      triggerEarlyPayoff,
      addExternalLoan,
      payExternalLoanMonth,
      deleteExternalLoan,
      addAccount,
      updateAccount,
      toggleAccountActive,
      addCategory,
      updateCategory,
      seedDefaultCategories,
      addSavingsGoal,
      contributeSavingsGoal,
      deleteSavingsGoal,
      syncMonthEndMarketValues,
      addRecurringRule,
      updateRecurringRule,
      setRecurringRuleStatus,
      skipRecurringRuleMonth,
      postRecurringRuleNow,
      deleteRecurringRule,
      postFutureTransactionNow,
      resetDemoData,
      clearAllUserData,
      toasts,
      pushToast,
    }),
    [
      state,
      activeMonth,
      hydrated,
      todayISO,
      quickAddOpen,
      editingTransaction,
      metrics,
      accountBalances,
      externalLoansComputed,
      activeInstallments,
      forecast,
      scheduledRecurringInMonth,
      futureTransactionsInMonth,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      triggerEarlyPayoff,
      addExternalLoan,
      payExternalLoanMonth,
      deleteExternalLoan,
      addAccount,
      updateAccount,
      toggleAccountActive,
      addCategory,
      updateCategory,
      seedDefaultCategories,
      addSavingsGoal,
      contributeSavingsGoal,
      deleteSavingsGoal,
      syncMonthEndMarketValues,
      addRecurringRule,
      updateRecurringRule,
      setRecurringRuleStatus,
      skipRecurringRuleMonth,
      postRecurringRuleNow,
      deleteRecurringRule,
      postFutureTransactionNow,
      resetDemoData,
      clearAllUserData,
      toasts,
      pushToast,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}
