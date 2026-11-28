"use client";

import Link from "next/link";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarClock,
  Check,
  CreditCard,
  Plus,
  Receipt,
  Repeat,
  ShieldAlert,
  SkipForward,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { MonthSwitcher } from "@/components/month-switcher";
import {
  formatIDR,
  formatMonthLabel,
  formatPercent,
  formatShortDate,
  formatSignedIDR,
  getMonthFromDate,
} from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";

export default function DashboardPage() {
  const {
    state,
    activeMonth,
    todayISO,
    metrics,
    scheduledRecurringInMonth,
    futureTransactionsInMonth,
    postRecurringRuleNow,
    skipRecurringRuleMonth,
    postFutureTransactionNow,
    setQuickAddOpen,
    setEditingTransaction,
  } = useFinance();

  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(state.categories.map((c) => [c.id, c]));

  const recentTxs = state.transactions
    .filter((t) => getMonthFromDate(t.tx_date) === activeMonth)
    .sort((a, b) => b.tx_date.localeCompare(a.tx_date))
    .slice(0, 6);

  const paidPct =
    metrics.totalMonthlyExpenses > 0
      ? (metrics.cashOutflowPaidNow / metrics.totalMonthlyExpenses) * 100
      : 0;
  const ccOneTimePct =
    metrics.totalMonthlyExpenses > 0
      ? (metrics.creditAccruedOneTime / metrics.totalMonthlyExpenses) * 100
      : 0;
  const ccInstPct =
    metrics.totalMonthlyExpenses > 0
      ? (metrics.creditAccruedInstallments / metrics.totalMonthlyExpenses) * 100
      : 0;

  const warningCount = metrics.categoryBudgets.filter(
    (b) => b.status === "warning" || b.status === "exceeded"
  ).length;

  const needBudgets = metrics.categoryBudgets.filter(
    (b) => b.category.category_group === "need" && (b.cap > 0 || b.spent > 0)
  );
  const wantBudgets = metrics.categoryBudgets.filter(
    (b) => b.category.category_group === "want" && (b.cap > 0 || b.spent > 0)
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)]">
            Financial Overview
          </h1>
          <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
            Calendar-month cashflow and liquid position for{" "}
            {formatMonthLabel(activeMonth)}.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <MonthSwitcher />
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              setQuickAddOpen(true);
            }}
            className="hidden sm:inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-3.5 text-[13px] font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" strokeWidth={2.1} />
            Log Entry
          </button>
        </div>
      </div>

      {/* Primary Financial Position Band — Asymmetric Unified Ledger Architecture */}
      <section
        aria-label="Primary financial position"
        className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Focal Block: True Available Cash */}
          <div className="lg:col-span-5 p-6 bg-[#FAF9F5] border-b lg:border-b-0 lg:border-r border-[var(--border)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  True Available Cash
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[4px] bg-[var(--emerald-tint)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--emerald)]">
                  Spendable today
                </span>
              </div>

              <div className="mt-3 text-[32px] sm:text-[36px] font-semibold tracking-[-0.03em] text-[var(--ink)] num leading-none">
                {formatIDR(metrics.trueAvailableCash)}
              </div>
            </div>

            {/* Explicit Live Formula Reconciliation */}
            <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12.5px]">
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Liquid Cash</span>
                <span className="font-medium text-[var(--ink)] num">
                  {formatIDR(metrics.totalLiquidCash)}
                </span>
              </div>
              <span className="text-[var(--ink-muted)]">−</span>
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--ink-muted)]">Unpaid CC Bill</span>
                <span className="font-medium text-[var(--amber)] num">
                  {formatIDR(metrics.unpaidCcBillDueNow)}
                </span>
              </div>
            </div>
          </div>

          {/* Right 3-Column Structured Metric Strip */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
            <div className="p-6 flex flex-col justify-between">
              <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                Monthly Net Cashflow
              </span>
              <div className="mt-3">
                <div
                  className={`text-[22px] font-semibold num leading-tight ${
                    metrics.monthlyNetCashflow >= 0
                      ? "text-[var(--emerald)]"
                      : "text-[var(--crimson)]"
                  }`}
                >
                  {formatSignedIDR(metrics.monthlyNetCashflow)}
                </div>
                <div className="mt-2 text-[12px] text-[var(--ink-muted)] num">
                  In {formatIDR(metrics.totalIncome, true)} · Out{" "}
                  {formatIDR(metrics.totalMonthlyExpenses, true)}
                </div>
              </div>
            </div>

            <div className="p-6 flex flex-col justify-between">
              <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                Savings Rate
              </span>
              <div className="mt-3">
                <div className="text-[22px] font-semibold num text-[var(--ink)] leading-tight">
                  {formatPercent(metrics.savingsRate)}
                </div>
                <div className="mt-2 text-[12px] text-[var(--ink-muted)]">
                  {metrics.savingsRate >= 30
                    ? "Above 30% target"
                    : metrics.savingsRate >= 15
                    ? "Steady savings pace"
                    : "Tight margin this month"}
                </div>
              </div>
            </div>

            <div className="p-6 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  Net Liquid Worth
                </span>
                <Link
                  href="/wealth"
                  className="text-[11.5px] font-medium text-[var(--emerald)] hover:underline"
                >
                  Detail
                </Link>
              </div>
              <div className="mt-3">
                <div className="text-[22px] font-semibold num text-[var(--ink)] leading-tight">
                  {formatIDR(metrics.netLiquidWorth)}
                </div>
                <div className="mt-2 text-[12px] text-[var(--ink-muted)] num">
                  Assets {formatIDR(metrics.totalLiquidAndDigitalAssets, true)} ·
                  Debt {formatIDR(metrics.totalLiabilities, true)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming / Scheduled Strip (Future-Dated Entries + Active Recurring Rules) */}
      {(scheduledRecurringInMonth.length > 0 ||
        futureTransactionsInMonth.length > 0) && (
        <section
          aria-label="Scheduled and upcoming entries"
          className="rounded-[8px] border border-[var(--slate-blue)]/30 bg-[var(--surface)] overflow-hidden"
        >
          <div className="px-5 py-3 bg-[var(--slate-blue-tint)]/55 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-[var(--slate-blue)]" />
              <h2 className="text-[14px] font-semibold text-[var(--ink)]">
                Scheduled & Pending in {formatMonthLabel(activeMonth)}
              </h2>
              <span className="text-[12px] text-[var(--ink-secondary)]">
                Not yet included in today&apos;s liquid balance
              </span>
            </div>
            <Link
              href="/settings"
              className="text-[12px] font-medium text-[var(--slate-blue)] hover:underline"
            >
              Manage rules →
            </Link>
          </div>

          <div className="divide-y divide-[var(--border)]/80">
            {scheduledRecurringInMonth.map((item) => {
              const acc = accountMap.get(item.rule.account_id);
              return (
                <div
                  key={item.rule.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[var(--emerald-tint)] text-[var(--emerald)]">
                      <Repeat className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                          {item.rule.name}
                        </span>
                        <span
                          className={`rounded-[3px] px-1.5 py-0.5 text-[10.5px] font-semibold ${
                            item.isDueNow
                              ? "bg-[var(--amber-tint)] text-[var(--amber)]"
                              : "bg-[var(--slate-blue-tint)] text-[var(--slate-blue)]"
                          }`}
                        >
                          {item.isDueNow
                            ? "Due — Confirm Receipt"
                            : `Scheduled ${formatShortDate(item.scheduledDate)}`}
                        </span>
                        <span className="text-[11px] text-[var(--ink-muted)]">
                          {item.rule.auto_post ? "Auto-post" : "Manual confirm"}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--ink-muted)]">
                        {item.rule.tx_type === "income" ? "Into" : "From"}{" "}
                        {acc?.name ?? "Account"}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0 pl-11 sm:pl-0">
                    <span
                      className={`text-[14px] font-semibold num mr-1 ${
                        item.rule.tx_type === "income"
                          ? "text-[var(--emerald)]"
                          : "text-[var(--ink)]"
                      }`}
                    >
                      {item.rule.tx_type === "income" ? "+" : "−"}
                      {formatIDR(item.rule.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        postRecurringRuleNow(item.rule.id, item.billingMonth)
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-[5px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-2.5 text-[12px] font-medium text-white cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {item.isDueNow ? "Confirm" : "Post Now"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        skipRecurringRuleMonth(item.rule.id, item.billingMonth)
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[var(--border)] px-2.5 text-[12px] font-medium text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      title="Skip this month only"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip
                    </button>
                  </div>
                </div>
              );
            })}

            {futureTransactionsInMonth.map((ftx) => {
              const targetAcc =
                ftx.tx_type === "income"
                  ? accountMap.get(ftx.to_account_id || "")
                  : accountMap.get(ftx.from_account_id || "");
              return (
                <div
                  key={ftx.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTransaction(ftx);
                      setQuickAddOpen(true);
                    }}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] bg-[var(--slate-blue-tint)] text-[var(--slate-blue)]">
                      <CalendarClock className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                          {ftx.note ||
                            categoryMap.get(ftx.category_id || "")?.name ||
                            "Scheduled Entry"}
                        </span>
                        <span className="rounded-[3px] bg-[var(--slate-blue-tint)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--slate-blue)] num">
                          Scheduled {formatShortDate(ftx.tx_date)}
                        </span>
                      </div>
                      <div className="text-[12px] text-[var(--ink-muted)]">
                        {targetAcc?.name ?? "Account"} · Click to edit or
                        convert to recurring
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2.5 shrink-0 pl-11 sm:pl-0">
                    <span
                      className={`text-[14px] font-semibold num mr-1 ${
                        ftx.tx_type === "income"
                          ? "text-[var(--emerald)]"
                          : "text-[var(--ink)]"
                      }`}
                    >
                      {ftx.tx_type === "income" ? "+" : "−"}
                      {formatIDR(ftx.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => postFutureTransactionNow(ftx.id)}
                      className="inline-flex h-8 items-center gap-1 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      Post Today
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Signature Move: Ongoing-Month Expense Split + Capital Allocation Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Paid Now vs Unpaid Credit Card Accrued */}
        <section className="lg:col-span-7 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Ongoing-Month Expense Split
              </h2>
              <span className="text-[15px] font-semibold num text-[var(--ink)]">
                {formatIDR(metrics.totalMonthlyExpenses)}
              </span>
            </div>
            <p className="text-[12.5px] text-[var(--ink-muted)] mt-1">
              Separates immediate liquid outflows from accrued credit card
              charges recognized this month.
            </p>

            {/* Razor-Sharp Proportional Split Bar */}
            <div
              className="mt-5 h-3.5 w-full overflow-hidden rounded-[4px] bg-[var(--surface-subtle)] flex gap-[2px]"
              role="img"
              aria-label={`Paid now ${formatPercent(paidPct, 0)}, Credit accrued ${formatPercent(ccOneTimePct + ccInstPct, 0)}`}
            >
              {paidPct > 0 && (
                <div
                  style={{ width: `${paidPct}%` }}
                  className="h-full bg-[var(--emerald)] transition-all duration-300"
                  title={`Cash Outflow (Paid Now): ${formatIDR(metrics.cashOutflowPaidNow)}`}
                />
              )}
              {ccOneTimePct > 0 && (
                <div
                  style={{ width: `${ccOneTimePct}%` }}
                  className="h-full bg-[var(--amber)] transition-all duration-300"
                  title={`Credit 1x Accrued: ${formatIDR(metrics.creditAccruedOneTime)}`}
                />
              )}
              {ccInstPct > 0 && (
                <div
                  style={{ width: `${ccInstPct}%` }}
                  className="h-full bg-[var(--bullion)] transition-all duration-300"
                  title={`Active CC Installments Due: ${formatIDR(metrics.creditAccruedInstallments)}`}
                />
              )}
            </div>

            {/* Structured 3-Part Breakdown Ledger */}
            <div className="mt-5 divide-y divide-[var(--border)] border-t border-[var(--border)]">
              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--emerald)] shrink-0" />
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink)]">
                      Cash Outflow (Paid Now)
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      Bank accounts, e-wallets, and physical cash
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[14px] font-semibold num text-[var(--ink)]">
                    {formatIDR(metrics.cashOutflowPaidNow)}
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-muted)] num">
                    {formatPercent(paidPct)}
                  </div>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--amber)] shrink-0" />
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink)]">
                      Credit Card 1x (Unpaid Accrued)
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      Recognized on purchase date · convertible to installments
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[14px] font-semibold num text-[var(--amber)]">
                    {formatIDR(metrics.creditAccruedOneTime)}
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-muted)] num">
                    {formatPercent(ccOneTimePct)}
                  </div>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-[var(--bullion)] shrink-0" />
                  <div>
                    <div className="text-[13.5px] font-medium text-[var(--ink)]">
                      Active CC Installment Slices
                    </div>
                    <div className="text-[12px] text-[var(--ink-muted)]">
                      Proportional principal + fees due in{" "}
                      {formatMonthLabel(activeMonth, true)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[14px] font-semibold num text-[var(--ink)]">
                    {formatIDR(metrics.creditAccruedInstallments)}
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-muted)] num">
                    {formatPercent(ccInstPct)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {metrics.reimbursableInMonth > 0 && (
            <div className="mt-3 flex items-center justify-between rounded-[6px] bg-[var(--canvas)] border border-[var(--border)] px-3.5 py-2 text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)]">
                <Receipt className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                Includes reimbursable claims in this month
              </span>
              <Link
                href="/transactions?reimbursable=1"
                className="font-semibold num text-[var(--ink)] hover:text-[var(--emerald)]"
              >
                {formatIDR(metrics.reimbursableInMonth)} →
              </Link>
            </div>
          )}
        </section>

        {/* Right: Capital Allocation Strip */}
        <section className="lg:col-span-5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              Capital Allocation
            </h2>
            <p className="text-[12.5px] text-[var(--ink-muted)] mt-1">
              Tracks where monthly surplus goes. Investment transfers never
              inflate expenses.
            </p>

            <div className="mt-5 divide-y divide-[var(--border)] border-t border-b border-[var(--border)]">
              <div className="py-3 flex items-center justify-between">
                <span className="text-[13px] text-[var(--ink-secondary)]">
                  Total Income
                </span>
                <span className="text-[14px] font-medium num text-[var(--ink)]">
                  {formatIDR(metrics.totalIncome)}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between">
                <span className="text-[13px] text-[var(--ink-secondary)]">
                  Total Monthly Expenses
                </span>
                <span className="text-[14px] font-medium num text-[var(--ink)]">
                  −{formatIDR(metrics.totalMonthlyExpenses)}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between bg-[#FAF9F5] -mx-6 px-6">
                <span className="text-[13px] font-semibold text-[var(--ink)]">
                  Monthly Net Cashflow
                </span>
                <span
                  className={`text-[14px] font-semibold num ${
                    metrics.monthlyNetCashflow >= 0
                      ? "text-[var(--emerald)]"
                      : "text-[var(--crimson)]"
                  }`}
                >
                  {formatSignedIDR(metrics.monthlyNetCashflow)}
                </span>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div>
                  <span className="text-[13px] font-medium text-[var(--slate-blue)]">
                    Net Invested This Month
                  </span>
                  <span className="block text-[11.5px] text-[var(--ink-muted)]">
                    Liquid ↔ Investment transfers
                  </span>
                </div>
                <span className="text-[14px] font-semibold num text-[var(--slate-blue)]">
                  {formatIDR(metrics.netInvested)}
                </span>
              </div>

              <div className="py-3.5 flex items-center justify-between">
                <div>
                  <span className="text-[13.5px] font-semibold text-[var(--ink)]">
                    Unallocated Cash Change
                  </span>
                  <span className="block text-[11.5px] text-[var(--ink-muted)]">
                    Surplus retained in liquid accounts
                  </span>
                </div>
                <span className="text-[15px] font-semibold num text-[var(--ink)]">
                  {formatSignedIDR(metrics.unallocatedCashChange)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
            <span>Valuation gains stay isolated in Wealth.</span>
            <Link
              href="/wealth"
              className="font-medium text-[var(--emerald)] hover:underline shrink-0"
            >
              Market Sync →
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Split: Budget vs Actual + Recent Ledger Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Budget vs Actual Table */}
        <section className="lg:col-span-7 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
            <div className="flex items-center gap-2.5">
              <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
                Budget vs. Actual
              </h2>
              {warningCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--amber-tint)] px-2 py-0.5 text-[11.5px] font-medium text-[var(--amber)]">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {warningCount} near or over cap
                </span>
              )}
            </div>
            <Link
              href="/settings"
              className="text-[12.5px] font-medium text-[var(--ink-secondary)] hover:text-[var(--emerald)]"
            >
              Edit caps
            </Link>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {[
              { label: "Needs", rows: needBudgets },
              { label: "Wants", rows: wantBudgets },
            ].map((group) => (
              <div key={group.label}>
                <div className="bg-[var(--canvas)]/80 px-6 py-2 text-[11.5px] font-semibold text-[var(--ink-secondary)] border-b border-[var(--border)]/70">
                  {group.label}
                </div>
                <div className="divide-y divide-[var(--border)]/70">
                  {group.rows.map((row) => {
                    const barWidth = Math.min(100, row.percent);
                    const barColor =
                      row.status === "exceeded"
                        ? "bg-[var(--crimson)]"
                        : row.status === "warning"
                        ? "bg-[var(--amber)]"
                        : "bg-[var(--emerald)]";

                    return (
                      <div key={row.category.id} className="px-6 py-3.5">
                        <div className="flex items-center justify-between gap-2 text-[13.5px]">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[var(--ink-muted)] shrink-0">
                              <CategoryIcon
                                name={row.category.icon}
                                className="h-4 w-4"
                              />
                            </span>
                            <span className="font-medium text-[var(--ink)] truncate">
                              {row.category.name}
                            </span>
                            {row.status === "exceeded" && (
                              <span className="rounded-[3px] bg-[var(--crimson-tint)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--crimson)] num">
                                {Math.round(row.percent)}%
                              </span>
                            )}
                            {row.status === "warning" && (
                              <span className="rounded-[3px] bg-[var(--amber-tint)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--amber)] num">
                                {Math.round(row.percent)}%
                              </span>
                            )}
                          </div>

                          <div className="flex items-baseline gap-1.5 shrink-0 num text-[13px]">
                            <span className="font-semibold text-[var(--ink)]">
                              {formatIDR(row.spent)}
                            </span>
                            <span className="text-[var(--ink-muted)] text-[12px]">
                              / {formatIDR(row.cap)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-[2px] bg-[var(--surface-subtle)]">
                            <div
                              style={{ width: `${barWidth}%` }}
                              className={`h-full ${barColor} transition-all duration-300`}
                            />
                          </div>
                          <span
                            className={`text-[11.5px] num shrink-0 min-w-[96px] text-right ${
                              row.remaining < 0
                                ? "text-[var(--crimson)] font-medium"
                                : "text-[var(--ink-muted)]"
                            }`}
                          >
                            {row.remaining < 0
                              ? `Over ${formatIDR(Math.abs(row.remaining), true)}`
                              : `${formatIDR(row.remaining, true)} left`}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="lg:col-span-5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] flex flex-col">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)]">
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              Recent Activity
            </h2>
            <Link
              href="/transactions"
              className="text-[12.5px] font-medium text-[var(--emerald)] hover:underline"
            >
              Open Ledger →
            </Link>
          </div>

          {recentTxs.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <p className="text-[13.5px] font-medium text-[var(--ink)]">
                No transactions in {formatMonthLabel(activeMonth)}
              </p>
              <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                Press <kbd className="font-mono text-[11.5px]">N</kbd> or tap +
                to log your first entry.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]/80">
              {recentTxs.map((tx) => {
                const fromAcc = tx.from_account_id
                  ? accountMap.get(tx.from_account_id)
                  : undefined;
                const toAcc = tx.to_account_id
                  ? accountMap.get(tx.to_account_id)
                  : undefined;
                const cat = tx.category_id
                  ? categoryMap.get(tx.category_id)
                  : undefined;
                const isCredit = fromAcc?.account_type === "credit";

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => {
                      setEditingTransaction(tx);
                      setQuickAddOpen(true);
                    }}
                    className="w-full px-6 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border ${
                          tx.tx_type === "income"
                            ? "border-[var(--emerald)]/25 bg-[var(--emerald-tint)] text-[var(--emerald)]"
                            : tx.tx_type === "transfer"
                            ? "border-[var(--slate-blue)]/25 bg-[var(--slate-blue-tint)] text-[var(--slate-blue)]"
                            : isCredit
                            ? "border-[var(--amber)]/25 bg-[var(--amber-tint)] text-[var(--amber)]"
                            : "border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {tx.tx_type === "income" ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : tx.tx_type === "transfer" ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : isCredit ? (
                          <CreditCard className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                          {tx.note || cat?.name || "Transfer"}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-[var(--ink-muted)]">
                          <span className="num">
                            {formatShortDate(tx.tx_date)}
                          </span>
                          <span>
                            {tx.tx_type === "transfer"
                              ? `${fromAcc?.name ?? ""} → ${toAcc?.name ?? ""}`
                              : tx.tx_type === "income"
                              ? toAcc?.name
                              : fromAcc?.name}
                          </span>
                          {tx.tx_date > todayISO && (
                            <span className="rounded-[3px] bg-[var(--slate-blue-tint)] px-1.5 py-0.2 text-[10.5px] font-semibold text-[var(--slate-blue)]">
                              Scheduled
                            </span>
                          )}
                          {tx.tenure_months > 1 && (
                            <span className="rounded-[3px] bg-[var(--amber-tint)] px-1.5 py-0.2 text-[10.5px] font-mono font-medium text-[var(--amber)]">
                              {tx.tenure_months}x CC
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div
                        className={`text-[13.5px] font-semibold num ${
                          tx.tx_type === "income"
                            ? "text-[var(--emerald)]"
                            : tx.tx_type === "transfer"
                            ? "text-[var(--slate-blue)]"
                            : "text-[var(--ink)]"
                        }`}
                      >
                        {tx.tx_type === "income"
                          ? `+${formatIDR(tx.amount)}`
                          : tx.tx_type === "transfer"
                          ? formatIDR(tx.amount)
                          : `−${formatIDR(tx.amount)}`}
                      </div>
                      {tx.tx_type === "transfer" && (
                        <div className="text-[10.5px] text-[var(--ink-muted)]">
                          Excluded
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
