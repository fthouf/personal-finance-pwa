"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Download,
  LogIn,
  PauseCircle,
  PlayCircle,
  Plus,
  Repeat,
  RotateCcw,
  SkipForward,
  Sparkles,
  StopCircle,
  Trash2,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { AccountType, CategoryGroup } from "@/types/finance";
import { addMonths, formatIDR, formatMonthLabel } from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";

function downloadCSV(filename: string, rows: string[][]) {
  const csv = rows
    .map((r) =>
      r.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(",")
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SettingsPage() {
  const {
    state,
    activeMonth,
    addAccount,
    toggleAccountActive,
    addCategory,
    updateCategory,
    seedDefaultCategories,
    addRecurringRule,
    setRecurringRuleStatus,
    skipRecurringRuleMonth,
    deleteRecurringRule,
    resetDemoData,
    clearAllUserData,
    pushToast,
  } = useFinance();

  const [confirmClear, setConfirmClear] = useState(false);

  // Add Recurring Rule state
  const [recName, setRecName] = useState("Monthly Fixed Salary");
  const [recType, setRecType] = useState<"income" | "expense">("income");
  const [recAmount, setRecAmount] = useState("");
  const [recAccountId, setRecAccountId] = useState("");
  const [recCategoryId, setRecCategoryId] = useState("");
  const [recDay, setRecDay] = useState("30");
  const [recLastDay, setRecLastDay] = useState(true);
  const [recAutoPost, setRecAutoPost] = useState(true);
  const [recEndMonth, setRecEndMonth] = useState("");

  const eligibleRecAccounts = state.accounts.filter(
    (a) => a.is_active && a.account_type !== "investment"
  );
  const eligibleRecCategories = state.categories.filter((c) =>
    recType === "income"
      ? c.category_group === "income"
      : c.category_group !== "income"
  );
  const effectiveRecAccountId =
    eligibleRecAccounts.some((a) => a.id === recAccountId)
      ? recAccountId
      : eligibleRecAccounts[0]?.id || "";
  const effectiveRecCategoryId =
    eligibleRecCategories.some((c) => c.id === recCategoryId)
      ? recCategoryId
      : eligibleRecCategories[0]?.id || "";
  const endMonthOptions = Array.from({ length: 24 }, (_, idx) => {
    const ym = addMonths(activeMonth, idx);
    return { value: ym, label: formatMonthLabel(ym) };
  });

  // Add Account state
  const [accName, setAccName] = useState("");
  const [accInstitution, setAccInstitution] = useState("");
  const [accType, setAccType] = useState<AccountType>("liquid");
  const [accOpening, setAccOpening] = useState("0");
  const [accCreditLimit, setAccCreditLimit] = useState("20000000");
  const [accStatementDay, setAccStatementDay] = useState("20");

  // Add Category state
  const [catName, setCatName] = useState("");
  const [catGroup, setCatGroup] = useState<CategoryGroup>("need");
  const [catCap, setCatCap] = useState("1000000");

  // Inline budget editing map
  const [capEdits, setCapEdits] = useState<Record<string, string>>({});

  const handleAddRecurringRule = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseInt(recAmount.replace(/[^\d]/g, ""), 10);
    if (!recName.trim() || !amt) {
      pushToast("Enter a rule name and fixed amount", "warning");
      return;
    }
    if (!effectiveRecAccountId) {
      pushToast("Add a liquid or credit account first", "warning");
      return;
    }
    if (!effectiveRecCategoryId) {
      pushToast("Select a category first", "warning");
      return;
    }

    addRecurringRule({
      name: recName.trim(),
      tx_type: recType,
      amount: amt,
      account_id: effectiveRecAccountId,
      category_id: effectiveRecCategoryId,
      day_of_month: Math.min(31, Math.max(1, parseInt(recDay, 10) || 30)),
      use_last_day_of_month: recLastDay,
      auto_post: recAutoPost,
      start_month: activeMonth,
      end_month: recEndMonth || null,
      note: recName.trim(),
    });
    setRecAmount("");
    setRecEndMonth("");
  };

  const handleAddAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;

    const opening = parseInt(accOpening.replace(/[^\d-]/g, ""), 10) || 0;
    const creditLimit =
      accType === "credit"
        ? parseInt(accCreditLimit.replace(/[^\d]/g, ""), 10) || 0
        : null;
    const statementDay =
      accType === "credit"
        ? Math.min(31, Math.max(1, parseInt(accStatementDay, 10) || 20))
        : null;

    addAccount({
      name: accName.trim(),
      institution: accInstitution.trim() || undefined,
      account_type: accType,
      currency: "IDR",
      opening_balance: opening,
      credit_limit: creditLimit,
      statement_day: statementDay,
      market_value: accType === "investment" ? opening : null,
    });

    setAccName("");
    setAccInstitution("");
    setAccOpening("0");
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    addCategory({
      name: catName.trim(),
      category_group: catGroup,
      monthly_budget_cap:
        catGroup === "income"
          ? 0
          : parseInt(catCap.replace(/[^\d]/g, ""), 10) || 0,
      icon: catGroup === "income" ? "TrendingUp" : "Tag",
    });
    setCatName("");
    setCatCap("1000000");
  };

  const handleExportTransactions = () => {
    const accMap = new Map(state.accounts.map((a) => [a.id, a.name]));
    const catMap = new Map(state.categories.map((c) => [c.id, c.name]));

    const rows: string[][] = [
      [
        "Date",
        "Type",
        "Amount",
        "From Account",
        "To Account",
        "Category",
        "Tenure Months",
        "Upfront Fee",
        "Monthly Fee",
        "Reimbursable",
        "Note",
      ],
      ...state.transactions.map((t) => [
        t.tx_date,
        t.tx_type,
        String(t.amount),
        t.from_account_id ? accMap.get(t.from_account_id) || "" : "",
        t.to_account_id ? accMap.get(t.to_account_id) || "" : "",
        t.category_id ? catMap.get(t.category_id) || "" : "",
        String(t.tenure_months),
        String(t.upfront_fee),
        String(t.monthly_fee),
        t.is_reimbursable ? "true" : "false",
        t.note || "",
      ]),
    ];

    downloadCSV("kasa-transactions.csv", rows);
    pushToast("Exported kasa-transactions.csv", "success");
  };

  const handleExportSnapshots = () => {
    const rows: string[][] = [
      [
        "Month",
        "Liquid Cash",
        "Investment Book Value",
        "Investment Market Value",
        "Valuation Adjustment",
        "Unpaid CC Bill",
        "Remaining CC Installments",
        "Remaining External Loans",
        "Net Liquid Worth",
      ],
      ...state.monthlySnapshots.map((s) => [
        s.snapshot_month,
        String(s.total_liquid_cash),
        String(s.invest_book_value),
        String(s.invest_market_value),
        String(s.valuation_adjustment),
        String(s.unpaid_cc_bill),
        String(s.remaining_cc_installments),
        String(s.remaining_external_loans),
        String(s.net_liquid_worth),
      ]),
    ];

    downloadCSV("kasa-monthly-snapshots.csv", rows);
    pushToast("Exported kasa-monthly-snapshots.csv", "success");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)]">
            Settings & Configuration
          </h1>
          <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
            Manage accounts, monthly category budget caps, CSV exports, and
            local sandbox controls.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleExportTransactions}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Transactions CSV
          </button>
          <button
            type="button"
            onClick={handleExportSnapshots}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Snapshots CSV
          </button>
        </div>
      </div>

      {/* Recurring Rules (Fixed Salary & Monthly Automation) */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[#FAF9F5]">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4 text-[var(--emerald)]" />
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Recurring Rules (Fixed Salary & Monthly Automation)
            </h2>
          </div>
          <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
            Pausing, skipping, or stopping a rule only affects future months and
            never modifies already-posted ledger entries.
          </p>
        </div>

        {state.recurringRules.length === 0 ? (
          <div className="px-6 py-5 text-[13px] text-[var(--ink-muted)]">
            No recurring rules configured yet. Add your fixed monthly salary
            below to automate posting on payday.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]/70">
            {state.recurringRules.map((rule) => {
              const acc = state.accounts.find((a) => a.id === rule.account_id);
              const isSkippedActive = rule.skipped_months.includes(activeMonth);
              return (
                <div
                  key={rule.id}
                  className={`px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    rule.status !== "active" ? "opacity-65" : ""
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[var(--ink)]">
                        {rule.name}
                      </span>
                      <span
                        className={`rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-semibold capitalize ${
                          rule.status === "active"
                            ? "bg-[var(--emerald-tint)] text-[var(--emerald)]"
                            : rule.status === "paused"
                            ? "bg-[var(--amber-tint)] text-[var(--amber)]"
                            : "bg-[var(--surface-subtle)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {rule.status}
                      </span>
                      <span className="rounded-[3px] bg-[var(--canvas)] border border-[var(--border)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--ink-secondary)]">
                        {rule.auto_post ? "Auto-post" : "Ask to confirm"}
                      </span>
                      {isSkippedActive && (
                        <span className="rounded-[3px] bg-[var(--amber-tint)] px-1.5 py-0.5 text-[10.5px] font-medium text-[var(--amber)]">
                          Skipped {activeMonth}
                        </span>
                      )}
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)] num">
                      {rule.tx_type === "income" ? "+" : "−"}
                      {formatIDR(rule.amount)} · {acc?.name ?? "Account"} ·{" "}
                      {rule.use_last_day_of_month
                        ? "Last day of month"
                        : `Day ${rule.day_of_month}`}
                      {rule.end_month ? ` · Auto-stops ${rule.end_month}` : ""}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rule.status === "active" && !isSkippedActive && (
                      <button
                        type="button"
                        onClick={() =>
                          skipRecurringRuleMonth(rule.id, activeMonth)
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[var(--border)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <SkipForward className="h-3.5 w-3.5" />
                        Skip {activeMonth}
                      </button>
                    )}

                    {rule.status === "active" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRecurringRuleStatus(rule.id, "paused")
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[var(--border-strong)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    ) : rule.status === "paused" ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRecurringRuleStatus(rule.id, "active")
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[5px] bg-[var(--emerald)] px-2.5 text-[12px] font-medium text-white cursor-pointer"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume
                      </button>
                    ) : null}

                    {rule.status !== "ended" && (
                      <button
                        type="button"
                        onClick={() => setRecurringRuleStatus(rule.id, "ended")}
                        className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[var(--crimson)]/35 bg-[var(--crimson-tint)]/60 px-2.5 text-[12px] font-medium text-[var(--crimson)] hover:bg-[var(--crimson-tint)] cursor-pointer"
                      >
                        <StopCircle className="h-3.5 w-3.5" />
                        Stop
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteRecurringRule(rule.id)}
                      aria-label={`Delete ${rule.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[var(--border)] text-[var(--ink-muted)] hover:text-[var(--crimson)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Recurring Rule Form */}
        <form
          onSubmit={handleAddRecurringRule}
          className="border-t border-[var(--border)] bg-[var(--canvas)]/70 p-5 space-y-3"
        >
          <div className="text-[13px] font-semibold text-[var(--ink)]">
            Add Recurring Rule
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Rule Name
              </label>
              <input
                type="text"
                required
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="e.g., Monthly Salary"
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Type
              </label>
              <select
                value={recType}
                onChange={(e) => {
                  const next = e.target.value as "income" | "expense";
                  setRecType(next);
                  const firstCat = state.categories.find((c) =>
                    next === "income"
                      ? c.category_group === "income"
                      : c.category_group !== "income"
                  );
                  if (firstCat) setRecCategoryId(firstCat.id);
                }}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px]"
              >
                <option value="income">Income (Salary)</option>
                <option value="expense">Fixed Expense</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Fixed Amount (IDR)
              </label>
              <input
                type="number"
                required
                min={1000}
                value={recAmount}
                onChange={(e) => setRecAmount(e.target.value)}
                placeholder="e.g., 25000000"
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Account
              </label>
              <select
                value={effectiveRecAccountId}
                onChange={(e) => setRecAccountId(e.target.value)}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px]"
              >
                {eligibleRecAccounts.length === 0 ? (
                  <option value="">Add an account below first</option>
                ) : (
                  eligibleRecAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Category
              </label>
              <select
                value={effectiveRecCategoryId}
                onChange={(e) => setRecCategoryId(e.target.value)}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px]"
              >
                {eligibleRecCategories.length === 0 ? (
                  <option value="">No categories yet</option>
                ) : (
                  eligibleRecCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
            <label className="inline-flex h-9 items-center gap-2 text-[12.5px] text-[var(--ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={recLastDay}
                onChange={(e) => setRecLastDay(e.target.checked)}
                className="h-4 w-4 accent-[var(--emerald)]"
              />
              Last day of month
            </label>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Payday (1–31)
              </label>
              <input
                type="number"
                min={1}
                max={31}
                disabled={recLastDay}
                value={recDay}
                onChange={(e) => setRecDay(e.target.value)}
                placeholder="Day (1–31)"
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num disabled:opacity-45"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Posting Mode
              </label>
              <select
                value={recAutoPost ? "auto" : "confirm"}
                onChange={(e) => setRecAutoPost(e.target.value === "auto")}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px]"
              >
                <option value="auto">Auto-post on payday</option>
                <option value="confirm">Ask to confirm</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--ink-muted)] mb-1">
                Auto-Stop Month
              </label>
              <select
                value={recEndMonth}
                onChange={(e) => setRecEndMonth(e.target.value)}
                className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px]"
              >
                <option value="">No end date</option>
                {endMonthOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[5px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-3.5 text-[13px] font-medium text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Rule
            </button>
          </div>
        </form>
      </section>

      {/* Accounts Management */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[#FAF9F5]">
          <h2 className="text-[15px] font-semibold text-[var(--ink)]">
            Accounts
          </h2>
          <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
            Liquid banks/wallets, credit cards with limits & cut-off dates, and
            investment portfolios.
          </p>
        </div>

        <div className="divide-y divide-[var(--border)]/70">
          {state.accounts.map((acc) => (
            <div
              key={acc.id}
              className={`px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                !acc.is_active ? "opacity-50" : ""
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-medium text-[var(--ink)]">
                    {acc.name}
                  </span>
                  <span
                    className={`rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-semibold capitalize ${
                      acc.account_type === "liquid"
                        ? "bg-[var(--emerald-tint)] text-[var(--emerald)]"
                        : acc.account_type === "credit"
                        ? "bg-[var(--amber-tint)] text-[var(--amber)]"
                        : "bg-[var(--slate-blue-tint)] text-[var(--slate-blue)]"
                    }`}
                  >
                    {acc.account_type}
                  </span>
                </div>
                <div className="text-[12px] text-[var(--ink-muted)] num mt-0.5">
                  Opening {formatIDR(acc.opening_balance)}
                  {acc.account_type === "credit" && acc.credit_limit
                    ? ` · Limit ${formatIDR(acc.credit_limit)} · Statement Day ${acc.statement_day ?? "—"}`
                    : ""}
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleAccountActive(acc.id)}
                className="self-start sm:self-center h-8 rounded-[5px] border border-[var(--border)] px-3 text-[12px] font-medium text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
              >
                {acc.is_active ? "Archive" : "Restore"}
              </button>
            </div>
          ))}
        </div>

        {/* Add Account Form */}
        <form
          onSubmit={handleAddAccount}
          className="border-t border-[var(--border)] bg-[var(--canvas)]/70 p-5 space-y-3"
        >
          <div className="text-[13px] font-semibold text-[var(--ink)]">
            Add New Account
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            <input
              type="text"
              required
              value={accName}
              onChange={(e) => setAccName(e.target.value)}
              placeholder="Account name"
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px]"
            />
            <input
              type="text"
              value={accInstitution}
              onChange={(e) => setAccInstitution(e.target.value)}
              placeholder="Institution (optional)"
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px]"
            />
            <select
              value={accType}
              onChange={(e) => setAccType(e.target.value as AccountType)}
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px]"
            >
              <option value="liquid">Liquid Cash</option>
              <option value="credit">Credit Card</option>
              <option value="investment">Investment</option>
            </select>
            <input
              type="number"
              value={accOpening}
              onChange={(e) => setAccOpening(e.target.value)}
              placeholder="Opening balance"
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[5px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-3.5 text-[13px] font-medium text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Account
            </button>
          </div>
          {accType === "credit" && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">
                  Credit Limit (IDR)
                </label>
                <input
                  type="number"
                  value={accCreditLimit}
                  onChange={(e) => setAccCreditLimit(e.target.value)}
                  className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[var(--ink-muted)] mb-1">
                  Statement Day (1-31)
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={accStatementDay}
                  onChange={(e) => setAccStatementDay(e.target.value)}
                  className="w-full h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num"
                />
              </div>
            </div>
          )}
        </form>
      </section>

      {/* Categories & Monthly Budget Caps */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] bg-[#FAF9F5] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--ink)]">
              Categories & Monthly Budget Caps
            </h2>
            <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
              Amber alert triggers at 80% of cap; crimson alert at 100%.
            </p>
          </div>
          <button
            type="button"
            onClick={seedDefaultCategories}
            className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer self-start"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--bullion)]" />
            Seed Default Categories
          </button>
        </div>

        <div className="divide-y divide-[var(--border)]/70">
          {(["need", "want", "income"] as CategoryGroup[]).map((group) => {
            const cats = state.categories.filter(
              (c) => c.category_group === group
            );
            return (
              <div key={group}>
                <div className="bg-[var(--canvas)]/80 px-6 py-2 text-[12px] font-semibold text-[var(--ink-secondary)]">
                  {group === "need"
                    ? "Needs"
                    : group === "want"
                    ? "Wants"
                    : "Income"}
                </div>
                <div className="divide-y divide-[var(--border)]/60">
                  {cats.map((cat) => {
                    const draft =
                      capEdits[cat.id] ?? String(cat.monthly_budget_cap);
                    const isDirty =
                      capEdits[cat.id] !== undefined &&
                      Number(capEdits[cat.id]) !== cat.monthly_budget_cap;

                    return (
                      <div
                        key={cat.id}
                        className="px-6 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="text-[var(--ink-muted)]">
                            <CategoryIcon name={cat.icon} className="h-4 w-4" />
                          </span>
                          <span className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                            {cat.name}
                          </span>
                        </div>

                        {group !== "income" ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[12px] text-[var(--ink-muted)] hidden sm:inline">
                              Rp
                            </span>
                            <input
                              type="number"
                              min={0}
                              step={50000}
                              value={draft}
                              onChange={(e) =>
                                setCapEdits((prev) => ({
                                  ...prev,
                                  [cat.id]: e.target.value,
                                }))
                              }
                              className="w-32 h-8 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-right text-[13px] num"
                            />
                            {isDirty && (
                              <button
                                type="button"
                                onClick={() => {
                                  updateCategory(cat.id, {
                                    monthly_budget_cap:
                                      parseInt(draft, 10) || 0,
                                  });
                                  setCapEdits((prev) => {
                                    const copy = { ...prev };
                                    delete copy[cat.id];
                                    return copy;
                                  });
                                }}
                                className="h-8 rounded-[5px] bg-[var(--emerald)] px-2.5 text-[12px] font-medium text-white cursor-pointer"
                              >
                                Save
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[12px] text-[var(--ink-muted)]">
                            Inflow source
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Add Category Form */}
        <form
          onSubmit={handleAddCategory}
          className="border-t border-[var(--border)] bg-[var(--canvas)]/70 p-5 space-y-3"
        >
          <div className="text-[13px] font-semibold text-[var(--ink)]">
            Add Custom Category
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px]"
            />
            <select
              value={catGroup}
              onChange={(e) => setCatGroup(e.target.value as CategoryGroup)}
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[13px]"
            >
              <option value="need">Need</option>
              <option value="want">Want</option>
              <option value="income">Income</option>
            </select>
            <input
              type="number"
              disabled={catGroup === "income"}
              value={catGroup === "income" ? "0" : catCap}
              onChange={(e) => setCatCap(e.target.value)}
              placeholder="Monthly cap (IDR)"
              className="h-9 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[13px] num disabled:opacity-50"
            />
            <button
              type="submit"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[5px] bg-[var(--rail-bg)] hover:bg-[#173A31] px-3.5 text-[13px] font-medium text-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          </div>
        </form>
      </section>

      {/* Data Reset & Account Utilities */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[var(--ink)]">
            Start Fresh / Clear Data
          </h2>
          <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
            Permanently deletes all your accounts, transactions, loans, recurring
            rules, goals, and snapshots (keeps default categories).
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] border border-[var(--crimson)]/35 bg-[var(--crimson-tint)]/60 px-3.5 text-[13px] font-medium text-[var(--crimson)] hover:bg-[var(--crimson-tint)] cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All Data
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={async () => {
                  await clearAllUserData();
                  setConfirmClear(false);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--crimson)] px-3.5 text-[13px] font-medium text-white hover:opacity-90 cursor-pointer"
              >
                Confirm Delete Everything
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="inline-flex h-9 items-center rounded-[6px] border border-[var(--border)] px-3 text-[13px] font-medium text-[var(--ink-secondary)] cursor-pointer"
              >
                Cancel
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
