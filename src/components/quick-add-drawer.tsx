"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  ChevronDown,
  CreditCard,
  Layers,
  PauseCircle,
  Repeat,
  StopCircle,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { TenureMonths, TxType } from "@/types/finance";
import { formatIDR, getMonthFromDate } from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";

const TENURE_OPTIONS: TenureMonths[] = [1, 3, 6, 12, 18, 24];
const QUICK_AMOUNTS = [50_000, 100_000, 250_000, 500_000, 1_000_000];

const quickEntrySchema = z.object({
  tx_type: z.enum(["expense", "income", "transfer"]),
  amount: z
    .number({ invalid_type_error: "Enter an amount" })
    .positive("Amount must be greater than 0"),
  tx_date: z.string().min(10, "Select a date"),
  from_account_id: z.string().optional(),
  to_account_id: z.string().optional(),
  category_id: z.string().optional(),
  tenure_months: z.union([
    z.literal(1),
    z.literal(3),
    z.literal(6),
    z.literal(12),
    z.literal(18),
    z.literal(24),
  ]),
  upfront_fee: z.number().min(0),
  monthly_fee: z.number().min(0),
  first_billing_month: z.string().optional(),
  is_reimbursable: z.boolean(),
  note: z.string().max(160).optional(),
});

type QuickEntryValues = z.infer<typeof quickEntrySchema>;

export function QuickAddDrawer() {
  const {
    state,
    activeMonth,
    todayISO,
    accountBalances,
    quickAddOpen,
    setQuickAddOpen,
    editingTransaction,
    setEditingTransaction,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    triggerEarlyPayoff,
    addRecurringRule,
    setRecurringRuleStatus,
    postFutureTransactionNow,
  } = useFinance();

  const [installmentAccordionOpen, setInstallmentAccordionOpen] =
    useState(false);
  const [earlyPayoffOpen, setEarlyPayoffOpen] = useState(false);
  const [payoffMonth, setPayoffMonth] = useState(activeMonth);
  const [payoffPenalty, setPayoffPenalty] = useState("0");
  const [amountDisplay, setAmountDisplay] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  // Optional Recurring Rule creation controls (new entries only)
  const [makeRecurring, setMakeRecurring] = useState(false);
  const [recUseLastDay, setRecUseLastDay] = useState(false);
  const [recAutoPost, setRecAutoPost] = useState(true);
  const [recEndMonth, setRecEndMonth] = useState("");

  const activeAccounts = useMemo(
    () => state.accounts.filter((a) => a.is_active),
    [state.accounts]
  );
  const spendAccounts = useMemo(
    () => activeAccounts.filter((a) => a.account_type !== "investment"),
    [activeAccounts]
  );
  const liquidAccounts = useMemo(
    () => activeAccounts.filter((a) => a.account_type === "liquid"),
    [activeAccounts]
  );

  const defaultDate = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (today.startsWith(activeMonth)) return today;
    return `${activeMonth}-15`;
  }, [activeMonth]);

  const {
    register,
    watch,
    setValue,
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm<QuickEntryValues>({
    resolver: zodResolver(quickEntrySchema),
    defaultValues: {
      tx_type: "expense",
      amount: 0,
      tx_date: defaultDate,
      from_account_id: spendAccounts[0]?.id || "",
      to_account_id: activeAccounts[1]?.id || "",
      category_id: "11111111-1111-4111-8111-000000000012",
      tenure_months: 1,
      upfront_fee: 0,
      monthly_fee: 0,
      first_billing_month: activeMonth,
      is_reimbursable: false,
      note: "",
    },
  });

  // Sync form when opening for new entry vs editing existing transaction
  useEffect(() => {
    if (!quickAddOpen) return;
    setFormError(null);
    setEarlyPayoffOpen(false);
    setPayoffMonth(activeMonth);
    setPayoffPenalty("0");
    setMakeRecurring(false);
    setRecUseLastDay(false);
    setRecAutoPost(true);
    setRecEndMonth("");

    if (editingTransaction) {
      reset({
        tx_type: editingTransaction.tx_type,
        amount: editingTransaction.amount,
        tx_date: editingTransaction.tx_date,
        from_account_id: editingTransaction.from_account_id || "",
        to_account_id: editingTransaction.to_account_id || "",
        category_id: editingTransaction.category_id || "",
        tenure_months: editingTransaction.tenure_months,
        upfront_fee: editingTransaction.upfront_fee || 0,
        monthly_fee: editingTransaction.monthly_fee || 0,
        first_billing_month:
          editingTransaction.first_billing_month ||
          getMonthFromDate(editingTransaction.tx_date),
        is_reimbursable: editingTransaction.is_reimbursable,
        note: editingTransaction.note || "",
      });
      setAmountDisplay(
        new Intl.NumberFormat("id-ID").format(editingTransaction.amount)
      );
      setInstallmentAccordionOpen(editingTransaction.tenure_months > 1);
    } else {
      const defaultFrom = spendAccounts[0]?.id || "";
      const defaultTo =
        activeAccounts.find((a) => a.id !== defaultFrom)?.id || "";
      reset({
        tx_type: "expense",
        amount: 0,
        tx_date: defaultDate,
        from_account_id: defaultFrom,
        to_account_id: defaultTo,
        category_id:
          state.categories.find((c) => c.category_group === "want")?.id || "",
        tenure_months: 1,
        upfront_fee: 0,
        monthly_fee: 0,
        first_billing_month: activeMonth,
        is_reimbursable: false,
        note: "",
      });
      setAmountDisplay("");
      setInstallmentAccordionOpen(false);
    }
  }, [
    quickAddOpen,
    editingTransaction,
    reset,
    defaultDate,
    activeMonth,
    spendAccounts,
    activeAccounts,
    state.categories,
  ]);

  // Escape key closes drawer
  useEffect(() => {
    if (!quickAddOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setQuickAddOpen(false);
        setEditingTransaction(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickAddOpen, setQuickAddOpen, setEditingTransaction]);

  const txType = watch("tx_type");
  const amount = watch("amount");
  const fromAccountId = watch("from_account_id");
  const toAccountId = watch("to_account_id");
  const categoryId = watch("category_id");
  const tenureMonths = watch("tenure_months");
  const upfrontFee = watch("upfront_fee");
  const monthlyFee = watch("monthly_fee");
  const txDate = watch("tx_date");
  const isReimbursable = watch("is_reimbursable");

  const selectedFromAccount = activeAccounts.find(
    (a) => a.id === fromAccountId
  );
  const isCreditExpense =
    txType === "expense" && selectedFromAccount?.account_type === "credit";

  const filteredCategories = useMemo(() => {
    if (txType === "income") {
      return state.categories.filter(
        (c) => c.is_active && c.category_group === "income"
      );
    }
    return state.categories.filter(
      (c) => c.is_active && c.category_group !== "income"
    );
  }, [state.categories, txType]);

  // Installment preview calculation
  const installmentPreview = useMemo(() => {
    if (!isCreditExpense || tenureMonths <= 1 || !amount || amount <= 0) {
      return null;
    }
    const basePrincipal = Math.round((amount / tenureMonths) * 100) / 100;
    const month1 = basePrincipal + (upfrontFee || 0) + (monthlyFee || 0);
    const otherMonths = basePrincipal + (monthlyFee || 0);
    const totalPayable =
      amount + (upfrontFee || 0) + (monthlyFee || 0) * tenureMonths;
    return { month1, otherMonths, totalPayable };
  }, [isCreditExpense, tenureMonths, amount, upfrontFee, monthlyFee]);

  const handleAmountChange = (raw: string) => {
    const digitsOnly = raw.replace(/[^\d]/g, "");
    const numeric = digitsOnly ? parseInt(digitsOnly, 10) : 0;
    setValue("amount", numeric, { shouldValidate: true });
    setAmountDisplay(
      digitsOnly ? new Intl.NumberFormat("id-ID").format(numeric) : ""
    );
  };

  const addQuickAmount = (delta: number) => {
    const next = (amount || 0) + delta;
    setValue("amount", next, { shouldValidate: true });
    setAmountDisplay(new Intl.NumberFormat("id-ID").format(next));
  };

  const switchTab = (nextType: TxType) => {
    setValue("tx_type", nextType);
    setFormError(null);
    if (nextType === "income") {
      const firstIncomeCat = state.categories.find(
        (c) => c.is_active && c.category_group === "income"
      );
      if (firstIncomeCat) setValue("category_id", firstIncomeCat.id);
      if (!toAccountId || !liquidAccounts.some((a) => a.id === toAccountId)) {
        setValue("to_account_id", liquidAccounts[0]?.id || "");
      }
      setValue("tenure_months", 1);
    } else if (nextType === "expense") {
      const firstExpCat = state.categories.find(
        (c) => c.is_active && c.category_group !== "income"
      );
      if (
        !categoryId ||
        state.categories.find((c) => c.id === categoryId)?.category_group ===
          "income"
      ) {
        if (firstExpCat) setValue("category_id", firstExpCat.id);
      }
      if (!fromAccountId) {
        setValue("from_account_id", spendAccounts[0]?.id || "");
      }
    } else if (nextType === "transfer") {
      const firstLiquid = liquidAccounts[0]?.id || activeAccounts[0]?.id || "";
      const secondAcc =
        activeAccounts.find((a) => a.id !== firstLiquid)?.id || "";
      setValue("from_account_id", firstLiquid);
      setValue("to_account_id", secondAcc);
      setValue("tenure_months", 1);
    }
  };

  const closeDrawer = () => {
    setQuickAddOpen(false);
    setEditingTransaction(null);
  };

  const onSubmit = (values: QuickEntryValues) => {
    setFormError(null);

    if (values.tx_type === "expense") {
      if (!values.from_account_id) {
        setFormError("Select an account to pay from.");
        return;
      }
      if (!values.category_id) {
        setFormError("Select a category.");
        return;
      }
    } else if (values.tx_type === "income") {
      if (!values.to_account_id) {
        setFormError("Select a destination account.");
        return;
      }
      if (!values.category_id) {
        setFormError("Select an income category.");
        return;
      }
    } else if (values.tx_type === "transfer") {
      if (!values.from_account_id || !values.to_account_id) {
        setFormError("Select both source and destination accounts.");
        return;
      }
      if (values.from_account_id === values.to_account_id) {
        setFormError("Source and destination accounts must be different.");
        return;
      }
    }

    const fromAcc = activeAccounts.find((a) => a.id === values.from_account_id);
    const effectiveTenure: TenureMonths =
      values.tx_type === "expense" && fromAcc?.account_type === "credit"
        ? values.tenure_months
        : 1;

    const payload = {
      tx_date: values.tx_date,
      amount: values.amount,
      tx_type: values.tx_type,
      from_account_id:
        values.tx_type === "income" ? null : values.from_account_id || null,
      to_account_id:
        values.tx_type === "expense" ? null : values.to_account_id || null,
      category_id:
        values.tx_type === "transfer" ? null : values.category_id || null,
      external_loan_id: editingTransaction?.external_loan_id || null,
      tenure_months: effectiveTenure,
      upfront_fee: effectiveTenure > 1 ? values.upfront_fee || 0 : 0,
      monthly_fee: effectiveTenure > 1 ? values.monthly_fee || 0 : 0,
      first_billing_month:
        effectiveTenure > 1
          ? values.first_billing_month || getMonthFromDate(values.tx_date)
          : null,
      installment_status:
        effectiveTenure > 1 ? ("active" as const) : ("completed" as const),
      is_reimbursable:
        values.tx_type === "expense" ? values.is_reimbursable : false,
      note: values.note?.trim() || "",
    };

    if (editingTransaction) {
      updateTransaction(editingTransaction.id, payload);
    } else if (makeRecurring && (values.tx_type === "income" || values.tx_type === "expense")) {
      const targetAccountId =
        values.tx_type === "income"
          ? values.to_account_id!
          : values.from_account_id!;
      const dayNum = parseInt(values.tx_date.slice(8, 10), 10) || 1;
      const catName =
        state.categories.find((c) => c.id === values.category_id)?.name ||
        "Recurring Entry";
      addRecurringRule({
        name: values.note?.trim() || catName,
        tx_type: values.tx_type,
        amount: values.amount,
        account_id: targetAccountId,
        category_id: values.category_id!,
        day_of_month: dayNum,
        use_last_day_of_month: recUseLastDay,
        auto_post: recAutoPost,
        start_month: getMonthFromDate(values.tx_date),
        end_month: recEndMonth || null,
        note: values.note?.trim() || catName,
      });
    } else {
      addTransaction(payload);
    }

    closeDrawer();
  };

  const linkedRecurringRule = editingTransaction?.recurring_rule_id
    ? state.recurringRules.find(
        (r) => r.id === editingTransaction.recurring_rule_id
      )
    : undefined;
  const isFutureDate = Boolean(txDate && txDate > todayISO);

  const handleConfirmEarlyPayoff = () => {
    if (!editingTransaction) return;
    const penalty = parseInt(payoffPenalty.replace(/[^\d]/g, ""), 10) || 0;
    triggerEarlyPayoff(editingTransaction.id, payoffMonth, penalty);
    closeDrawer();
  };

  const handleDelete = () => {
    if (!editingTransaction) return;
    deleteTransaction(editingTransaction.id);
    closeDrawer();
  };

  if (!quickAddOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0E1F1A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-entry-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <div className="relative flex h-full w-full max-w-[480px] flex-col bg-[var(--surface)] shadow-[0_18px_48px_-12px_rgba(16,43,36,0.28)] border-l border-[var(--border)]">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <h2
              id="quick-entry-title"
              className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]"
            >
              {editingTransaction ? "Edit Entry" : "Quick Entry"}
            </h2>
            <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">
              {editingTransaction
                ? "Changes immediately recalculate balances and schedules."
                : "Log cashflow, credit accrual, or zero-double-count transfer."}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close entry drawer"
            className="flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-5 py-5 space-y-5"
        >
          {/* Segmented Type Control */}
          <div
            className="grid grid-cols-3 rounded-[6px] bg-[var(--surface-subtle)] p-1 border border-[var(--border)]"
            role="tablist"
            aria-label="Transaction type"
          >
            {(["expense", "income", "transfer"] as TxType[]).map((type) => {
              const active = txType === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => switchTab(type)}
                  className={`h-9 rounded-[4px] text-[13px] font-medium capitalize transition-colors duration-150 cursor-pointer ${
                    active
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-[var(--border)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>

          {/* Numeric Keypad Amount Input */}
          <div>
            <label
              htmlFor="quick-amount"
              className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1.5"
            >
              Amount (IDR)
            </label>
            <div className="relative flex items-center rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] focus-within:border-[var(--emerald)] focus-within:ring-2 focus-within:ring-[var(--emerald)]/15">
              <span className="pl-3.5 pr-1 text-[15px] font-mono text-[var(--ink-muted)] select-none">
                Rp
              </span>
              <input
                id="quick-amount"
                type="text"
                inputMode="numeric"
                autoFocus={!editingTransaction}
                value={amountDisplay}
                onChange={(e) => handleAmountChange(e.target.value)}
                placeholder="0"
                className="w-full bg-transparent py-3 pr-4 text-[26px] font-semibold text-[var(--ink)] num placeholder:text-[var(--ink-muted)]/40 focus:outline-none"
              />
            </div>
            {errors.amount && (
              <p className="mt-1.5 text-[12px] text-[var(--crimson)]">
                {errors.amount.message}
              </p>
            )}
            <div className="mt-2 flex flex-wrap gap-1.5">
              {QUICK_AMOUNTS.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => addQuickAmount(val)}
                  className="rounded-[4px] border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] num hover:border-[var(--border-strong)] hover:text-[var(--ink)] transition-colors cursor-pointer"
                >
                  +{val >= 1_000_000 ? `${val / 1_000_000}jt` : `${val / 1_000}rb`}
                </button>
              ))}
            </div>
          </div>

          {/* Account Selection Chips */}
          {txType === "expense" && (
            <div>
              <span className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
                Paid With Account
              </span>
              <div className="grid grid-cols-2 gap-2">
                {spendAccounts.map((acc) => {
                  const selected = fromAccountId === acc.id;
                  const bal = accountBalances[acc.id];
                  const isCC = acc.account_type === "credit";
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setValue("from_account_id", acc.id);
                        if (!isCC) {
                          setValue("tenure_months", 1);
                          setInstallmentAccordionOpen(false);
                        }
                      }}
                      className={`flex flex-col items-start rounded-[6px] border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                        selected
                          ? isCC
                            ? "border-[var(--amber)] bg-[var(--amber-tint)]/70 text-[var(--ink)]"
                            : "border-[var(--emerald)] bg-[var(--emerald-tint)]/70 text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-[12.5px] font-medium truncate">
                          {acc.name}
                        </span>
                        <span
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded-[3px] shrink-0 ${
                            isCC
                              ? "bg-[var(--amber)]/12 text-[var(--amber)]"
                              : "bg-[var(--emerald)]/12 text-[var(--emerald)]"
                          }`}
                        >
                          {isCC ? "Credit" : "Liquid"}
                        </span>
                      </div>
                      <span className="mt-1 text-[11.5px] text-[var(--ink-muted)] num">
                        {isCC
                          ? `Avail ${formatIDR(bal?.availableCreditLimit ?? 0, true)}`
                          : formatIDR(bal?.balance ?? 0, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {txType === "income" && (
            <div>
              <span className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
                Deposit Into Account
              </span>
              <div className="grid grid-cols-2 gap-2">
                {liquidAccounts.map((acc) => {
                  const selected = toAccountId === acc.id;
                  const bal = accountBalances[acc.id];
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setValue("to_account_id", acc.id)}
                      className={`flex flex-col items-start rounded-[6px] border px-3 py-2.5 text-left transition-colors duration-150 cursor-pointer ${
                        selected
                          ? "border-[var(--emerald)] bg-[var(--emerald-tint)]/70 text-[var(--ink)]"
                          : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="text-[12.5px] font-medium truncate w-full">
                        {acc.name}
                      </span>
                      <span className="mt-1 text-[11.5px] text-[var(--ink-muted)] num">
                        {formatIDR(bal?.balance ?? 0, true)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {txType === "transfer" && (
            <div className="space-y-3 rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] p-3.5">
              <div className="text-[12px] text-[var(--ink-secondary)]">
                Internal transfers move balances without affecting monthly Income
                or Expense totals.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                    From Account
                  </label>
                  <select
                    {...register("from_account_id")}
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] text-[var(--ink)]"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.account_type})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="hidden sm:flex h-10 items-center justify-center text-[var(--ink-muted)]">
                  <ArrowRight className="h-4 w-4" />
                </div>
                <div>
                  <label className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1">
                    To Account
                  </label>
                  <select
                    {...register("to_account_id")}
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] text-[var(--ink)]"
                  >
                    {activeAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.account_type})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Conditional Credit Card Installment Plan Accordion */}
          {isCreditExpense && (
            <div className="rounded-[6px] border border-[var(--amber)]/35 bg-[var(--amber-tint)]/45">
              <button
                type="button"
                onClick={() =>
                  setInstallmentAccordionOpen(!installmentAccordionOpen)
                }
                className="flex w-full items-center justify-between px-3.5 py-3 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[var(--amber)]" />
                  <span className="text-[13px] font-semibold text-[var(--ink)]">
                    Credit Card Installment Plan
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-[4px] bg-[var(--surface)] border border-[var(--border)] px-2 py-0.5 text-[11.5px] font-mono font-medium text-[var(--ink)]">
                    {tenureMonths === 1 ? "Full 1x" : `${tenureMonths} Mo`}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform duration-150 ${
                      installmentAccordionOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </button>

              {installmentAccordionOpen && (
                <div className="border-t border-[var(--amber)]/20 px-3.5 py-3.5 space-y-3.5">
                  <div>
                    <span className="block text-[11.5px] font-medium text-[var(--ink-secondary)] mb-1.5">
                      Tenure (Months)
                    </span>
                    <div className="grid grid-cols-6 gap-1.5">
                      {TENURE_OPTIONS.map((t) => {
                        const active = tenureMonths === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              setValue("tenure_months", t);
                              if (t > 1 && !watch("first_billing_month")) {
                                setValue(
                                  "first_billing_month",
                                  getMonthFromDate(txDate)
                                );
                              }
                            }}
                            className={`h-9 rounded-[5px] text-[12px] font-mono font-medium transition-colors cursor-pointer ${
                              active
                                ? "bg-[var(--rail-bg)] text-white"
                                : "bg-[var(--surface)] border border-[var(--border)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                            }`}
                          >
                            {t === 1 ? "1x" : `${t}m`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {tenureMonths > 1 && (
                    <>
                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                            Upfront Fee
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            {...register("upfront_fee", {
                              valueAsNumber: true,
                            })}
                            className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                            Monthly Fee
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            {...register("monthly_fee", {
                              valueAsNumber: true,
                            })}
                            className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] num"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                            First Bill
                          </label>
                          <input
                            type="month"
                            {...register("first_billing_month")}
                            className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-[12px] num"
                          />
                        </div>
                      </div>

                      {installmentPreview && (
                        <div className="rounded-[5px] bg-[var(--surface)] border border-[var(--border)] px-3 py-2.5 text-[12px] space-y-1">
                          <div className="flex justify-between">
                            <span className="text-[var(--ink-secondary)]">
                              Month 1 due (incl. upfront)
                            </span>
                            <span className="font-semibold num text-[var(--ink)]">
                              {formatIDR(installmentPreview.month1)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-[var(--ink-secondary)]">
                              Months 2–{tenureMonths} due
                            </span>
                            <span className="font-medium num text-[var(--ink)]">
                              {formatIDR(installmentPreview.otherMonths)} / mo
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-[var(--border)] pt-1 mt-1">
                            <span className="text-[var(--ink-muted)]">
                              Total payable across {tenureMonths} mo
                            </span>
                            <span className="font-medium num text-[var(--amber)]">
                              {formatIDR(installmentPreview.totalPayable)}
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Category Quick-Select Chips (Expense & Income) */}
          {txType !== "transfer" && (
            <div>
              <span className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
                Category
              </span>
              <div className="flex flex-wrap gap-1.5">
                {filteredCategories.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setValue("category_id", cat.id)}
                      className={`inline-flex items-center gap-1.5 rounded-[5px] border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                        selected
                          ? "border-[var(--rail-bg)] bg-[var(--rail-bg)] text-white"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]"
                      }`}
                    >
                      <CategoryIcon name={cat.icon} className="h-3.5 w-3.5" />
                      <span>{cat.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Date & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-3">
            <div>
              <label
                htmlFor="quick-date"
                className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1"
              >
                Date
              </label>
              <input
                id="quick-date"
                type="date"
                {...register("tx_date")}
                className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px] num"
              />
            </div>
            <div>
              <label
                htmlFor="quick-note"
                className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1"
              >
                Merchant / Note
              </label>
              <input
                id="quick-note"
                type="text"
                {...register("note")}
                placeholder={
                  txType === "transfer"
                    ? "e.g., Monthly DCA to Bibit"
                    : "e.g., Specialty coffee & lunch"
                }
                className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60"
              />
            </div>
          </div>

          {/* Future Date Notice (Posted vs Scheduled Guard) */}
          {isFutureDate && (
            <div className="flex items-start justify-between gap-3 rounded-[6px] border border-[var(--slate-blue)]/30 bg-[var(--slate-blue-tint)]/65 px-3.5 py-2.5 text-[12px] text-[var(--slate-blue)]">
              <div className="flex items-start gap-2">
                <CalendarClock className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Scheduled for <strong className="num">{txDate}</strong>. It
                  will stay out of today&apos;s liquid balance until that date
                  arrives.
                </span>
              </div>
              {editingTransaction && (
                <button
                  type="button"
                  onClick={() => {
                    postFutureTransactionNow(editingTransaction.id);
                    closeDrawer();
                  }}
                  className="shrink-0 rounded-[4px] bg-[var(--slate-blue)] px-2.5 py-1 text-[11.5px] font-medium text-white hover:opacity-90 cursor-pointer"
                >
                  Post Now
                </button>
              )}
            </div>
          )}

          {/* Optional Recurring Monthly Rule Toggle (New Income / Expense) */}
          {!editingTransaction && txType !== "transfer" && (
            <div className="rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] overflow-hidden">
              <label className="flex items-center justify-between px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-[var(--emerald)]" />
                  <div>
                    <span className="text-[13px] font-medium text-[var(--ink)]">
                      Repeat monthly (Recurring rule)
                    </span>
                    <span className="block text-[11.5px] text-[var(--ink-muted)]">
                      Creates a monthly rule instead of posting immediately.
                    </span>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={makeRecurring}
                  onChange={(e) => setMakeRecurring(e.target.checked)}
                  className="h-4 w-4 accent-[var(--emerald)] cursor-pointer"
                />
              </label>

              {makeRecurring && (
                <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 space-y-3 text-[12.5px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={recUseLastDay}
                        onChange={(e) => setRecUseLastDay(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[var(--emerald)]"
                      />
                      <span className="text-[var(--ink)]">
                        Always use last day of month (handles Feb 28/29)
                      </span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                        Posting Mode
                      </span>
                      <select
                        value={recAutoPost ? "auto" : "confirm"}
                        onChange={(e) =>
                          setRecAutoPost(e.target.value === "auto")
                        }
                        className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-[12px]"
                      >
                        <option value="auto">Auto-post on payday</option>
                        <option value="confirm">Ask to confirm</option>
                      </select>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                        Auto-Stop Month (Optional)
                      </span>
                      <input
                        type="month"
                        value={recEndMonth}
                        onChange={(e) => setRecEndMonth(e.target.value)}
                        className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-[12px] num"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Direct Stop/Pause Control when editing an auto-posted Recurring entry */}
          {linkedRecurringRule && (
            <div className="rounded-[6px] border border-[var(--border-strong)] bg-[#FAF9F5] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-[var(--emerald)]" />
                  <span className="text-[13px] font-semibold text-[var(--ink)]">
                    Linked to &ldquo;{linkedRecurringRule.name}&rdquo;
                  </span>
                </div>
                <span className="rounded-[3px] bg-[var(--surface-subtle)] px-2 py-0.5 text-[11px] font-medium capitalize text-[var(--ink-secondary)]">
                  {linkedRecurringRule.status}
                </span>
              </div>
              <p className="text-[12px] text-[var(--ink-muted)]">
                Pausing or stopping only affects future months—this posted
                entry stays intact.
              </p>
              {linkedRecurringRule.status === "active" && (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRecurringRuleStatus(linkedRecurringRule.id, "paused")
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <PauseCircle className="h-3.5 w-3.5" />
                    Pause Future
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRecurringRuleStatus(linkedRecurringRule.id, "ended")
                    }
                    className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[var(--crimson)]/35 bg-[var(--crimson-tint)] px-3 text-[12px] font-medium text-[var(--crimson)] cursor-pointer"
                  >
                    <StopCircle className="h-3.5 w-3.5" />
                    Stop Permanently
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Reimbursable Switch (Expenses only) */}
          {txType === "expense" && (
            <label className="flex items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] px-3.5 py-2.5 cursor-pointer">
              <div>
                <span className="text-[13px] font-medium text-[var(--ink)]">
                  Mark as reimbursable
                </span>
                <span className="block text-[11.5px] text-[var(--ink-muted)]">
                  Flag work or split expenses for easy filtering in Ledger.
                </span>
              </div>
              <input
                type="checkbox"
                checked={isReimbursable}
                onChange={(e) => setValue("is_reimbursable", e.target.checked)}
                className="h-4 w-4 accent-[var(--emerald)] cursor-pointer"
              />
            </label>
          )}

          {/* Early Payoff Tool when editing an active CC Installment */}
          {editingTransaction &&
            editingTransaction.tenure_months > 1 &&
            editingTransaction.installment_status !== "early_payoff" && (
              <div className="rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-subtle)]/60 p-3.5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-[var(--ink-secondary)]" />
                    <span className="text-[13px] font-semibold text-[var(--ink)]">
                      Early Payoff Settlement
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEarlyPayoffOpen(!earlyPayoffOpen)}
                    className="text-[12px] font-medium text-[var(--emerald)] hover:underline cursor-pointer"
                  >
                    {earlyPayoffOpen ? "Hide" : "Settle early"}
                  </button>
                </div>

                {earlyPayoffOpen && (
                  <div className="space-y-3 pt-1">
                    <p className="text-[12px] text-[var(--ink-secondary)]">
                      Accelerates all remaining future principal into the payoff
                      month and cancels subsequent monthly slices.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Payoff Month
                        </label>
                        <input
                          type="month"
                          value={payoffMonth}
                          onChange={(e) => setPayoffMonth(e.target.value)}
                          className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2 text-[12px] num"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-[var(--ink-secondary)] mb-1">
                          Penalty Fee (IDR)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={payoffPenalty}
                          onChange={(e) => setPayoffPenalty(e.target.value)}
                          className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] num"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleConfirmEarlyPayoff}
                      className="w-full h-9 rounded-[5px] bg-[var(--amber)] hover:bg-[#9E560E] text-white text-[12.5px] font-medium cursor-pointer transition-colors"
                    >
                      Confirm Early Payoff in {payoffMonth}
                    </button>
                  </div>
                )}
              </div>
            )}

          {formError && (
            <div className="flex items-center gap-2 rounded-[6px] border border-[var(--crimson)]/30 bg-[var(--crimson-tint)] px-3 py-2.5 text-[12.5px] text-[var(--crimson)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Submit Bar */}
          <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-5 py-4">
            {editingTransaction ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex h-10 items-center gap-1.5 rounded-[6px] border border-[var(--crimson)]/30 px-3 text-[13px] font-medium text-[var(--crimson)] hover:bg-[var(--crimson-tint)] transition-colors cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Delete
              </button>
            ) : (
              <button
                type="button"
                onClick={closeDrawer}
                className="h-10 rounded-[6px] border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                Cancel
              </button>
            )}

            <button
              type="submit"
              className="flex-1 h-10 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] text-white text-[13.5px] font-medium transition-colors cursor-pointer"
            >
              {editingTransaction
                ? "Save Changes"
                : makeRecurring && txType !== "transfer"
                ? "Create Recurring Rule"
                : isFutureDate
                ? "Schedule Entry"
                : "Log Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
