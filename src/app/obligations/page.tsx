"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Landmark,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { MonthSwitcher } from "@/components/month-switcher";
import { PayCreditCardModal } from "@/components/pay-cc-modal";
import { AccountComputedBalance } from "@/lib/finance-engine";
import { formatIDR, formatMonthLabel } from "@/lib/format";

export default function ObligationsPage() {
  const {
    state,
    activeMonth,
    metrics,
    accountBalances,
    externalLoansComputed,
    activeInstallments,
    forecast,
    payExternalLoanMonth,
    addExternalLoan,
    deleteExternalLoan,
    setEditingTransaction,
    setQuickAddOpen,
  } = useFinance();

  const liquidAccounts = useMemo(
    () => state.accounts.filter((a) => a.is_active && a.account_type === "liquid"),
    [state.accounts]
  );

  const creditAccountBalances = useMemo(
    () =>
      Object.values(accountBalances).filter(
        (b) => b.account.is_active && b.account.account_type === "credit"
      ),
    [accountBalances]
  );

  const [selectedPayAccount, setSelectedPayAccount] = useState<string>(
    liquidAccounts[0]?.id || ""
  );
  const [expandedInstallmentId, setExpandedInstallmentId] = useState<
    string | null
  >(null);
  const [showAddLoan, setShowAddLoan] = useState(false);
  const [payCardTarget, setPayCardTarget] =
    useState<AccountComputedBalance | null>(null);

  // Add External Loan form state
  const [loanName, setLoanName] = useState("");
  const [loanLender, setLoanLender] = useState("");
  const [loanMonthly, setLoanMonthly] = useState("");
  const [loanTotalMonths, setLoanTotalMonths] = useState("24");
  const [loanStartingPaid, setLoanStartingPaid] = useState("0");
  const [loanBillingDay, setLoanBillingDay] = useState("10");

  const thisMonthCommitments = forecast[0]?.total ?? 0;

  const handleCreateLoan = (e: React.FormEvent) => {
    e.preventDefault();
    const monthly = parseInt(loanMonthly.replace(/[^\d]/g, ""), 10);
    const total = parseInt(loanTotalMonths, 10);
    const starting = parseInt(loanStartingPaid, 10) || 0;
    const billingDay = Math.min(31, Math.max(1, parseInt(loanBillingDay, 10) || 10));

    if (!loanName.trim() || !monthly || !total) return;

    addExternalLoan({
      name: loanName.trim(),
      lender: loanLender.trim() || undefined,
      monthly_payment: monthly,
      total_months: total,
      starting_paid_months: Math.min(total, Math.max(0, starting)),
      billing_day: billingDay,
      linked_category_id:
        state.categories.find((c) => c.name.includes("Debt"))?.id ||
        "11111111-1111-4111-8111-000000000011",
    });

    setLoanName("");
    setLoanLender("");
    setLoanMonthly("");
    setLoanTotalMonths("24");
    setLoanStartingPaid("0");
    setShowAddLoan(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)]">
            Installments & Loans
          </h1>
          <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
            Track fixed ongoing loans, converted credit card plans, and 6-month
            cashflow commitments.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <MonthSwitcher />
          <button
            type="button"
            onClick={() => setShowAddLoan(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--rail-bg)] hover:bg-[#173A31] px-3.5 text-[13px] font-medium text-white transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Loan
          </button>
        </div>
      </div>

      {/* Unified Obligations Summary Band */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
        <div className="p-5">
          <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
            Due in {formatMonthLabel(activeMonth, true)}
          </span>
          <div className="mt-2 text-[24px] font-semibold num text-[var(--ink)]">
            {formatIDR(thisMonthCommitments)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--ink-muted)] num">
            Loans {formatIDR(forecast[0]?.externalLoans ?? 0, true)} + CC slices{" "}
            {formatIDR(forecast[0]?.ccInstallments ?? 0, true)}
          </div>
        </div>

        <div className="p-5">
          <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
            Remaining External Loans
          </span>
          <div className="mt-2 text-[24px] font-semibold num text-[var(--ink)]">
            {formatIDR(metrics.remainingExternalLoans)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--ink-muted)]">
            {externalLoansComputed.length} active fixed-tenure{" "}
            {externalLoansComputed.length === 1 ? "loan" : "loans"}
          </div>
        </div>

        <div className="p-5">
          <span className="text-[12.5px] font-medium text-[var(--ink-secondary)]">
            Remaining CC Installments
          </span>
          <div className="mt-2 text-[24px] font-semibold num text-[var(--amber)]">
            {formatIDR(metrics.remainingCcInstallments)}
          </div>
          <div className="mt-1 text-[12px] text-[var(--ink-muted)]">
            Future unpaid principal across {activeInstallments.length} plans
          </div>
        </div>
      </section>

      {/* 6-Month Cashflow Forecast Stacked Bar Chart */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              6-Month Obligations Forecast
            </h2>
            <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
              Projected monthly fixed loan installments plus active credit card
              slices.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#102B24]" />
              External Loans
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#C9932B]" />
              CC Installments
            </span>
          </div>
        </div>

        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={forecast}
              margin={{ top: 8, right: 8, left: 4, bottom: 0 }}
              barSize={36}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#E5E3DA"
              />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#525D57", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#76807A", fontSize: 11.5 }}
                tickFormatter={(v) => formatIDR(Number(v), true)}
                width={76}
              />
              <Tooltip
                cursor={{ fill: "rgba(16, 43, 36, 0.04)" }}
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D8D5CA",
                  borderRadius: "6px",
                  fontSize: "12.5px",
                  boxShadow: "0 10px 24px -8px rgba(16,43,36,0.16)",
                }}
                formatter={(value, name) => [
                  formatIDR(Number(value)),
                  name === "externalLoans" ? "External Loans" : "CC Installments",
                ]}
              />
              <Bar
                dataKey="externalLoans"
                stackId="obligations"
                fill="#102B24"
                radius={[0, 0, 0, 0]}
              />
              <Bar
                dataKey="ccInstallments"
                stackId="obligations"
                fill="#C9932B"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* External Ongoing Loans Section */}
      <section className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-[var(--ink-secondary)]" />
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
              External Ongoing Loans
            </h2>
          </div>

          {liquidAccounts.length > 0 && (
            <div className="flex items-center gap-2 text-[12.5px]">
              <label
                htmlFor="loan-pay-account"
                className="text-[var(--ink-muted)]"
              >
                Pay from:
              </label>
              <select
                id="loan-pay-account"
                value={selectedPayAccount || liquidAccounts[0]?.id}
                onChange={(e) => setSelectedPayAccount(e.target.value)}
                className="h-8 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink)]"
              >
                {liquidAccounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4">
          {externalLoansComputed.map((item) => (
            <div
              key={item.loan.id}
              className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-[15.5px] font-semibold text-[var(--ink)]">
                      {item.loan.name}
                    </h3>
                    {item.loan.lender && (
                      <span className="text-[12px] text-[var(--ink-muted)]">
                        {item.loan.lender}
                      </span>
                    )}
                    <span className="rounded-[4px] bg-[var(--surface-subtle)] border border-[var(--border)] px-2 py-0.5 text-[11.5px] font-mono font-semibold text-[var(--ink)]">
                      {item.paidMonths} / {item.loan.total_months} Months
                    </span>
                  </div>
                  <p className="text-[12.5px] text-[var(--ink-secondary)]">
                    Billed on day {item.loan.billing_day} · Logged as single
                    expense under Needs → Debt & Installments (no equity
                    conversion).
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {item.paidInActiveMonth ? (
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald-tint)] border border-[var(--emerald)]/25 px-3.5 text-[12.5px] font-semibold text-[var(--emerald)]">
                      <CheckCircle2 className="h-4 w-4" />
                      Paid for {formatMonthLabel(activeMonth, true)}
                    </span>
                  ) : item.remainingMonths > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        payExternalLoanMonth(
                          item.loan.id,
                          selectedPayAccount || liquidAccounts[0]?.id
                        )
                      }
                      className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white transition-colors cursor-pointer"
                    >
                      Pay This Month ({formatIDR(item.loan.monthly_payment, true)})
                    </button>
                  ) : (
                    <span className="inline-flex h-9 items-center rounded-[6px] bg-[var(--emerald-tint)] px-3 text-[12.5px] font-semibold text-[var(--emerald)]">
                      Fully Paid
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => deleteExternalLoan(item.loan.id)}
                    aria-label={`Remove ${item.loan.name}`}
                    className="flex h-9 w-9 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--ink-muted)] hover:border-[var(--crimson)]/40 hover:text-[var(--crimson)] cursor-pointer transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Progress Bar & Metrics */}
              <div className="mt-4 pt-4 border-t border-[var(--border)] grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                <div className="md:col-span-6">
                  <div className="flex justify-between text-[12px] mb-1.5">
                    <span className="text-[var(--ink-secondary)]">
                      Tenure Progress
                    </span>
                    <span className="font-medium num text-[var(--ink)]">
                      {item.remainingMonths} months remaining
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-[2px] bg-[var(--surface-subtle)]">
                    <div
                      style={{ width: `${item.progressPercent}%` }}
                      className="h-full bg-[var(--rail-bg)] transition-all duration-300"
                    />
                  </div>
                </div>

                <div className="md:col-span-6 grid grid-cols-2 gap-4 md:text-right">
                  <div>
                    <div className="text-[11.5px] text-[var(--ink-muted)]">
                      Monthly Payment
                    </div>
                    <div className="text-[14.5px] font-semibold num text-[var(--ink)] mt-0.5">
                      {formatIDR(item.loan.monthly_payment)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11.5px] text-[var(--ink-muted)]">
                      Remaining Obligation
                    </div>
                    <div className="text-[14.5px] font-semibold num text-[var(--crimson)] mt-0.5">
                      {formatIDR(item.remainingObligation)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Credit Card Bills Due Section (Seamless Pay Bill) */}
      {creditAccountBalances.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[var(--amber)]" />
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
                Credit Card Bills
              </h2>
            </div>
            <span className="text-[12.5px] text-[var(--ink-muted)]">
              Paying logs a transfer from your debit account (zero double-count)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creditAccountBalances.map((card) => (
              <div
                key={card.account.id}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-[15px] font-semibold text-[var(--ink)] truncate">
                    {card.account.name}
                  </div>
                  <div className="mt-0.5 text-[12px] text-[var(--ink-muted)] num">
                    {card.account.statement_day
                      ? `Due day ${card.account.statement_day} · `
                      : ""}
                    Avail limit {formatIDR(card.availableCreditLimit ?? 0, true)}
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-[12px] text-[var(--ink-secondary)]">
                      Unpaid Bill:
                    </span>
                    <span
                      className={`text-[16px] font-semibold num ${
                        card.unpaidBillDueNow > 0
                          ? "text-[var(--amber)]"
                          : "text-[var(--emerald)]"
                      }`}
                    >
                      {formatIDR(card.unpaidBillDueNow)}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {card.unpaidBillDueNow > 0 ? (
                    <button
                      type="button"
                      onClick={() => setPayCardTarget(card)}
                      className="inline-flex h-9 items-center rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white transition-colors cursor-pointer"
                    >
                      Pay Bill
                    </button>
                  ) : (
                    <span className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald-tint)] border border-[var(--emerald)]/25 px-3 text-[12.5px] font-semibold text-[var(--emerald)]">
                      <CheckCircle2 className="h-4 w-4" />
                      Paid
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Active Credit Card Installments Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[var(--ink-secondary)]" />
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
              Active Credit Card Installments
            </h2>
          </div>
          <span className="text-[12.5px] text-[var(--ink-muted)]">
            Click Manage to edit tenure or trigger Early Payoff
          </span>
        </div>

        {activeInstallments.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <p className="text-[14px] font-medium text-[var(--ink)]">
              No active credit card installments
            </p>
            <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
              Log a Credit Card expense with 3–24 months tenure or convert any
              existing 1x card charge in the Ledger.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeInstallments.map((plan) => {
              const expanded = expandedInstallmentId === plan.transaction.id;
              return (
                <div
                  key={plan.transaction.id}
                  className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                >
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[15px] font-semibold text-[var(--ink)] truncate">
                          {plan.transaction.note || plan.category?.name}
                        </h3>
                        <span className="rounded-[4px] bg-[var(--amber-tint)] border border-[var(--amber)]/30 px-2 py-0.5 text-[11.5px] font-mono font-semibold text-[var(--amber)]">
                          {plan.paidOrDueCount}/{plan.totalSlices}
                        </span>
                        {plan.isEarlyPayoff && (
                          <span className="rounded-[4px] bg-[var(--emerald-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald)]">
                            Settled Early
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 text-[12.5px] text-[var(--ink-muted)]">
                        <span>{plan.account?.name}</span>
                        <span>Principal {formatIDR(plan.transaction.amount)}</span>
                        {plan.totalInterestAndFees > 0 && (
                          <span>
                            Fees {formatIDR(plan.totalInterestAndFees)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      <div className="text-left md:text-right">
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          Due {formatMonthLabel(activeMonth, true)}
                        </div>
                        <div className="text-[14px] font-semibold num text-[var(--ink)]">
                          {formatIDR(plan.currentMonthDue)}
                        </div>
                      </div>
                      <div className="text-left md:text-right">
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          Future Principal
                        </div>
                        <div className="text-[14px] font-semibold num text-[var(--amber)]">
                          {formatIDR(plan.remainingPrincipal)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTransaction(plan.transaction);
                            setQuickAddOpen(true);
                          }}
                          className="h-8 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
                        >
                          Manage / Payoff
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedInstallmentId(
                              expanded ? null : plan.transaction.id
                            )
                          }
                          aria-label="Toggle schedule table"
                          className="flex h-8 w-8 items-center justify-center rounded-[5px] border border-[var(--border)] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                        >
                          <ChevronDown
                            className={`h-4 w-4 transition-transform duration-150 ${
                              expanded ? "rotate-180" : ""
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>

                  {expanded && (
                    <div className="border-t border-[var(--border)] bg-[#FAF9F5] px-5 py-3 overflow-x-auto">
                      <table className="w-full text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-[var(--border)] text-[var(--ink-muted)]">
                            <th className="py-2 font-medium">Slice</th>
                            <th className="py-2 font-medium">Billing Month</th>
                            <th className="py-2 font-medium text-right">
                              Principal
                            </th>
                            <th className="py-2 font-medium text-right">
                              Fees
                            </th>
                            <th className="py-2 font-medium text-right">
                              Total Due
                            </th>
                            <th className="py-2 font-medium text-right">
                              Status
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]/60">
                          {plan.schedules.map((s) => (
                            <tr
                              key={s.id}
                              className={
                                s.is_cancelled
                                  ? "opacity-45 line-through"
                                  : s.billing_month === activeMonth
                                  ? "bg-[var(--amber-tint)]/55 font-medium"
                                  : ""
                              }
                            >
                              <td className="py-2 num">
                                {s.is_early_payoff_entry
                                  ? "Payoff"
                                  : `#${s.installment_number}`}
                              </td>
                              <td className="py-2 num">{s.billing_month}</td>
                              <td className="py-2 text-right num">
                                {formatIDR(s.principal_amount)}
                              </td>
                              <td className="py-2 text-right num">
                                {formatIDR(s.fee_amount)}
                              </td>
                              <td className="py-2 text-right font-semibold num">
                                {formatIDR(s.total_due)}
                              </td>
                              <td className="py-2 text-right text-[11.5px]">
                                {s.is_cancelled
                                  ? "Cancelled"
                                  : s.billing_month < activeMonth
                                  ? "Billed"
                                  : s.billing_month === activeMonth
                                  ? "Current Month"
                                  : "Scheduled"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Add External Loan Modal */}
      {showAddLoan && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddLoan(false);
          }}
        >
          <div className="w-full max-w-md rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_18px_48px_-12px_rgba(16,43,36,0.28)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-[var(--emerald)]" />
                <h2 className="text-[15.5px] font-semibold text-[var(--ink)]">
                  Add External Ongoing Loan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddLoan(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLoan} className="p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Loan Name
                </label>
                <input
                  type="text"
                  required
                  value={loanName}
                  onChange={(e) => setLoanName(e.target.value)}
                  placeholder="e.g., Motorcycle Installment"
                  className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Lender (Optional)
                  </label>
                  <input
                    type="text"
                    value={loanLender}
                    onChange={(e) => setLoanLender(e.target.value)}
                    placeholder="e.g., BCA Finance"
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Monthly Payment (IDR)
                  </label>
                  <input
                    type="number"
                    required
                    min={1000}
                    value={loanMonthly}
                    onChange={(e) => setLoanMonthly(e.target.value)}
                    placeholder="2500000"
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Total Months
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={loanTotalMonths}
                    onChange={(e) => setLoanTotalMonths(e.target.value)}
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Already Paid
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={loanStartingPaid}
                    onChange={(e) => setLoanStartingPaid(e.target.value)}
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Billing Day
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={loanBillingDay}
                    onChange={(e) => setLoanBillingDay(e.target.value)}
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddLoan(false)}
                  className="h-9 rounded-[6px] border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white cursor-pointer"
                >
                  Create Loan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Pay Credit Card Bill Modal */}
      <PayCreditCardModal
        target={payCardTarget}
        onClose={() => setPayCardTarget(null)}
      />
    </div>
  );
}
