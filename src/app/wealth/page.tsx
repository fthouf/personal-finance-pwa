"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  CreditCard,
  Plus,
  RefreshCw,
  Target,
  Trash2,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { MonthSwitcher } from "@/components/month-switcher";
import { PayCreditCardModal } from "@/components/pay-cc-modal";
import { AccountComputedBalance } from "@/lib/finance-engine";
import {
  formatIDR,
  formatMonthLabel,
  formatSignedIDR,
  monthsBetween,
} from "@/lib/format";

export default function WealthPage() {
  const {
    state,
    activeMonth,
    metrics,
    accountBalances,
    addSavingsGoal,
    contributeSavingsGoal,
    deleteSavingsGoal,
    syncMonthEndMarketValues,
  } = useFinance();

  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [payCardTarget, setPayCardTarget] =
    useState<AccountComputedBalance | null>(null);
  const [marketInputs, setMarketInputs] = useState<Record<string, string>>({});

  // New Savings Goal form
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalCurrent, setGoalCurrent] = useState("");
  const [goalDate, setGoalDate] = useState("2027-08-01");

  const groupedAccounts = useMemo(() => {
    const active = Object.values(accountBalances).filter(
      (b) => b.account.is_active
    );
    return {
      liquid: active.filter((b) => b.account.account_type === "liquid"),
      credit: active.filter((b) => b.account.account_type === "credit"),
      investment: active.filter((b) => b.account.account_type === "investment"),
    };
  }, [accountBalances]);

  const currentMonthSnapshot = state.monthlySnapshots.find(
    (s) => s.snapshot_month === activeMonth
  );

  // Build 6-month trend combining closed snapshots + live current month if not closed yet
  const trendData = useMemo(() => {
    const map = new Map(
      state.monthlySnapshots.map((s) => [
        s.snapshot_month,
        {
          month: s.snapshot_month,
          label: formatMonthLabel(s.snapshot_month, true),
          netWorth: s.net_liquid_worth,
          assets: s.total_liquid_cash + s.invest_market_value,
          liabilities:
            s.unpaid_cc_bill +
            s.remaining_cc_installments +
            s.remaining_external_loans,
          closed: s.is_closed,
        },
      ])
    );

    if (!map.has(activeMonth)) {
      map.set(activeMonth, {
        month: activeMonth,
        label: `${formatMonthLabel(activeMonth, true)}*`,
        netWorth: metrics.netLiquidWorth,
        assets: metrics.totalLiquidAndDigitalAssets,
        liabilities: metrics.totalLiabilities,
        closed: false,
      });
    }

    return Array.from(map.values())
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-6);
  }, [state.monthlySnapshots, activeMonth, metrics]);

  const openSyncModal = () => {
    const init: Record<string, string> = {};
    for (const inv of groupedAccounts.investment) {
      init[inv.account.id] = String(Math.round(inv.marketValue));
    }
    setMarketInputs(init);
    setSyncModalOpen(true);
  };

  const previewValuation = useMemo(() => {
    let totalBook = 0;
    let totalMarket = 0;
    for (const inv of groupedAccounts.investment) {
      totalBook += inv.balance;
      const entered = parseInt(
        (marketInputs[inv.account.id] || "0").replace(/[^\d]/g, ""),
        10
      );
      totalMarket += isNaN(entered) ? inv.marketValue : entered;
    }
    return {
      totalBook,
      totalMarket,
      delta: totalMarket - totalBook,
    };
  }, [groupedAccounts.investment, marketInputs]);

  const handleConfirmSync = (e: React.FormEvent) => {
    e.preventDefault();
    const numericMap: Record<string, number> = {};
    for (const inv of groupedAccounts.investment) {
      const val = parseInt(
        (marketInputs[inv.account.id] || "0").replace(/[^\d]/g, ""),
        10
      );
      numericMap[inv.account.id] = isNaN(val) ? inv.balance : val;
    }
    syncMonthEndMarketValues(numericMap);
    setSyncModalOpen(false);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseInt(goalTarget.replace(/[^\d]/g, ""), 10);
    const current = parseInt(goalCurrent.replace(/[^\d]/g, ""), 10) || 0;
    if (!goalName.trim() || !target) return;

    addSavingsGoal({
      name: goalName.trim(),
      target_amount: target,
      current_amount: current,
      target_date: goalDate || null,
      linked_account_id: groupedAccounts.liquid[0]?.account.id || null,
    });
    setGoalName("");
    setGoalTarget("");
    setGoalCurrent("");
    setGoalModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)]">
            Savings & Net Worth
          </h1>
          <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
            Two-layer liquid & digital net worth. Market gains are synced once
            monthly without distorting cashflow.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <MonthSwitcher />
          <button
            type="button"
            onClick={openSyncModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--rail-bg)] hover:bg-[#173A31] px-3.5 text-[13px] font-medium text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Month-End Sync
          </button>
        </div>
      </div>

      {/* Two-Layer Net Worth Command Band */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 p-6 bg-[#FAF9F5] border-b lg:border-b-0 lg:border-r border-[var(--border)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  Net Liquid Position
                </span>
                {currentMonthSnapshot ? (
                  <span className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--emerald-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--emerald)]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Month Closed
                  </span>
                ) : (
                  <span className="rounded-[4px] bg-[var(--surface-subtle)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                    Live Estimate
                  </span>
                )}
              </div>
              <div className="mt-3 text-[32px] font-semibold tracking-[-0.03em] text-[var(--ink)] num leading-none">
                {formatIDR(metrics.netLiquidWorth)}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[var(--border)] flex items-center justify-between text-[12.5px]">
              <span className="text-[var(--ink-muted)]">
                Unrealized Valuation Adj.
              </span>
              <span
                className={`font-semibold num ${
                  metrics.valuationAdjustment >= 0
                    ? "text-[var(--emerald)]"
                    : "text-[var(--crimson)]"
                }`}
              >
                {formatSignedIDR(metrics.valuationAdjustment)}
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)]">
            <div className="p-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  Total Liquid & Digital Assets
                </span>
                <span className="text-[15px] font-semibold num text-[var(--emerald)]">
                  {formatIDR(metrics.totalLiquidAndDigitalAssets)}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)]/70 space-y-1.5 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">Liquid Cash</span>
                  <span className="font-medium num text-[var(--ink)]">
                    {formatIDR(metrics.totalLiquidCash)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">
                    Investment Market Value
                  </span>
                  <span className="font-medium num text-[var(--slate-blue)]">
                    {formatIDR(metrics.investMarketValue)}
                  </span>
                </div>
                <div className="flex justify-between text-[11.5px]">
                  <span className="text-[var(--ink-muted)]">
                    Investment Book Cost
                  </span>
                  <span className="num text-[var(--ink-muted)]">
                    {formatIDR(metrics.investBookValue)}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                  Total Liabilities
                </span>
                <span className="text-[15px] font-semibold num text-[var(--crimson)]">
                  −{formatIDR(metrics.totalLiabilities)}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)]/70 space-y-1.5 text-[12.5px]">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">
                    Unpaid CC Bill (Due Now)
                  </span>
                  <span className="font-medium num text-[var(--amber)]">
                    {formatIDR(metrics.unpaidCcBillDueNow)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">
                    Remaining CC Installments
                  </span>
                  <span className="font-medium num text-[var(--ink)]">
                    {formatIDR(metrics.remainingCcInstallments)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-muted)]">
                    Remaining External Loans
                  </span>
                  <span className="font-medium num text-[var(--ink)]">
                    {formatIDR(metrics.remainingExternalLoans)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Month Net Liquid Worth Trend Chart */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
              6-Month Net Liquid Worth Trend
            </h2>
            <p className="text-[12.5px] text-[var(--ink-muted)] mt-0.5">
              Progression from locked monthly snapshots (* indicates current live
              month).
            </p>
          </div>
          <span className="text-[12px] text-[var(--ink-muted)]">
            Depreciating physical assets excluded
          </span>
        </div>

        <div className="h-[240px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={trendData}
              margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0F6B4E" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#0F6B4E" stopOpacity={0.01} />
                </linearGradient>
              </defs>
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
                contentStyle={{
                  backgroundColor: "#FFFFFF",
                  border: "1px solid #D8D5CA",
                  borderRadius: "6px",
                  fontSize: "12.5px",
                  boxShadow: "0 10px 24px -8px rgba(16,43,36,0.16)",
                }}
                formatter={(value, name) => [
                  formatIDR(Number(value)),
                  name === "netWorth" ? "Net Liquid Worth" : String(name),
                ]}
              />
              <Area
                type="monotone"
                dataKey="netWorth"
                stroke="#0F6B4E"
                strokeWidth={2.25}
                fill="url(#netWorthFill)"
                dot={{ r: 3.5, fill: "#0F6B4E", stroke: "#FFFFFF", strokeWidth: 1.5 }}
                activeDot={{ r: 5, fill: "#102B24" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Account Balances Grid — Grouped by Liquid, Credit, Investment */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Liquid Accounts */}
        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[#FAF9F5] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[var(--emerald)]" />
              <h2 className="text-[14px] font-semibold text-[var(--ink)]">
                Liquid Cash
              </h2>
            </div>
            <span className="text-[13.5px] font-semibold num text-[var(--ink)]">
              {formatIDR(metrics.totalLiquidCash)}
            </span>
          </div>
          <div className="divide-y divide-[var(--border)]/70 flex-1">
            {groupedAccounts.liquid.map((item) => (
              <div
                key={item.account.id}
                className="px-5 py-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                    {item.account.name}
                  </div>
                  <div className="text-[11.5px] text-[var(--ink-muted)]">
                    {item.account.institution || "Liquid account"}
                  </div>
                </div>
                <div className="text-[14px] font-semibold num text-[var(--ink)] shrink-0">
                  {formatIDR(item.balance)}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Credit Accounts */}
        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[#FAF9F5] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[var(--amber)]" />
              <h2 className="text-[14px] font-semibold text-[var(--ink)]">
                Credit Lines
              </h2>
            </div>
            <span className="text-[13.5px] font-semibold num text-[var(--amber)]">
              {formatIDR(metrics.unpaidCcBillDueNow)} due
            </span>
          </div>
          <div className="divide-y divide-[var(--border)]/70 flex-1">
            {groupedAccounts.credit.map((item) => {
              const limit = item.account.credit_limit || 0;
              const used =
                item.unpaidBillDueNow + item.remainingInstallmentPrincipal;
              const utilPct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;

              return (
                <div key={item.account.id} className="px-5 py-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                        {item.account.name}
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-muted)]">
                        Due day {item.account.statement_day || "—"} each month
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[13.5px] font-semibold num text-[var(--amber)]">
                        {formatIDR(item.unpaidBillDueNow)}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)]">
                        Due now
                      </div>
                    </div>
                  </div>

                  {limit > 0 && (
                    <div>
                      <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--surface-subtle)]">
                        <div
                          style={{ width: `${utilPct}%` }}
                          className={`h-full ${
                            utilPct >= 75
                              ? "bg-[var(--crimson)]"
                              : "bg-[var(--amber)]"
                          }`}
                        />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[var(--ink-muted)] num">
                        <span>
                          Inst. {formatIDR(item.remainingInstallmentPrincipal, true)}
                        </span>
                        <span className="text-[var(--ink-secondary)] font-medium">
                          Avail {formatIDR(item.availableCreditLimit ?? 0, true)}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex items-center justify-end">
                    {item.unpaidBillDueNow > 0 ? (
                      <button
                        type="button"
                        onClick={() => setPayCardTarget(item)}
                        className="inline-flex h-8 items-center rounded-[5px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-3 text-[12px] font-medium text-white transition-colors cursor-pointer"
                      >
                        Pay Bill
                      </button>
                    ) : (
                      <span className="text-[11.5px] font-medium text-[var(--emerald)]">
                        No bill due
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Investment Accounts */}
        <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[var(--border)] bg-[#FAF9F5] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-[var(--slate-blue)]" />
              <h2 className="text-[14px] font-semibold text-[var(--ink)]">
                Investments
              </h2>
            </div>
            <span className="text-[13.5px] font-semibold num text-[var(--slate-blue)]">
              {formatIDR(metrics.investMarketValue)}
            </span>
          </div>
          <div className="divide-y divide-[var(--border)]/70 flex-1">
            {groupedAccounts.investment.map((item) => {
              const pct =
                item.balance > 0
                  ? (item.valuationAdjustment / item.balance) * 100
                  : 0;
              return (
                <div key={item.account.id} className="px-5 py-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[var(--ink)] truncate">
                        {item.account.name}
                      </div>
                      <div className="text-[11.5px] text-[var(--ink-muted)] num">
                        Book {formatIDR(item.balance)}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[14px] font-semibold num text-[var(--ink)]">
                        {formatIDR(item.marketValue)}
                      </div>
                      <div
                        className={`text-[11.5px] font-medium num ${
                          item.valuationAdjustment >= 0
                            ? "text-[var(--emerald)]"
                            : "text-[var(--crimson)]"
                        }`}
                      >
                        {formatSignedIDR(item.valuationAdjustment)} (
                        {pct >= 0 ? "+" : ""}
                        {pct.toFixed(1)}%)
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Savings Goals (Sinking Funds) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-[var(--ink-secondary)]" />
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[var(--ink)]">
              Savings Goals (Sinking Funds)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setGoalModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[12.5px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            New Goal
          </button>
        </div>

        {state.savingsGoals.length === 0 ? (
          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[14px] font-medium text-[var(--ink)]">
                No savings goals set yet
              </p>
              <p className="mt-1 text-[12.5px] text-[var(--ink-muted)]">
                Add sinking funds whenever you are ready to track target dates
                and monthly savings pace.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGoalModalOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white transition-colors cursor-pointer self-start sm:self-center shrink-0"
            >
              <Plus className="h-4 w-4" />
              Set First Goal
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {state.savingsGoals.map((goal) => {
            const pct = Math.min(
              100,
              goal.target_amount > 0
                ? (goal.current_amount / goal.target_amount) * 100
                : 0
            );
            const remaining = Math.max(0, goal.target_amount - goal.current_amount);
            const monthsLeft = goal.target_date
              ? monthsBetween(`${activeMonth}-01`, goal.target_date)
              : null;
            const requiredPerMonth =
              monthsLeft && remaining > 0 ? remaining / monthsLeft : 0;

            return (
              <div
                key={goal.id}
                className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14.5px] font-semibold text-[var(--ink)]">
                      {goal.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => deleteSavingsGoal(goal.id)}
                      aria-label={`Delete ${goal.name}`}
                      className="text-[var(--ink-muted)] hover:text-[var(--crimson)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-baseline justify-between num">
                    <span className="text-[18px] font-semibold text-[var(--ink)]">
                      {formatIDR(goal.current_amount)}
                    </span>
                    <span className="text-[12px] text-[var(--ink-muted)]">
                      / {formatIDR(goal.target_amount, true)}
                    </span>
                  </div>

                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[2px] bg-[var(--surface-subtle)]">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[var(--emerald)] transition-all duration-300"
                    />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-[12px] text-[var(--ink-muted)]">
                    <span className="num font-medium text-[var(--ink-secondary)]">
                      {Math.round(pct)}% funded
                    </span>
                    {goal.target_date && (
                      <span className="num">Target {goal.target_date.slice(0, 7)}</span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                  <div className="text-[11.5px] text-[var(--ink-muted)]">
                    {remaining === 0 ? (
                      <span className="font-semibold text-[var(--emerald)]">
                        Goal achieved
                      </span>
                    ) : requiredPerMonth > 0 ? (
                      <span>
                        Need{" "}
                        <strong className="num text-[var(--ink)]">
                          {formatIDR(requiredPerMonth, true)}/mo
                        </strong>
                      </span>
                    ) : (
                      <span>{formatIDR(remaining, true)} to go</span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => contributeSavingsGoal(goal.id, 1_000_000)}
                    className="h-7 rounded-[4px] border border-[var(--emerald)]/35 bg-[var(--emerald-tint)] px-2.5 text-[11.5px] font-semibold text-[var(--emerald)] hover:bg-[var(--emerald)] hover:text-white transition-colors cursor-pointer num"
                  >
                    +1jt
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}
      </section>

      {/* Month-End Market-Value Sync & Close Modal */}
      {syncModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSyncModalOpen(false);
          }}
        >
          <div className="w-full max-w-lg rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_18px_48px_-12px_rgba(16,43,36,0.28)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--ink)]">
                  Month-End Market Sync — {formatMonthLabel(activeMonth)}
                </h2>
                <p className="text-[12px] text-[var(--ink-muted)] mt-0.5">
                  Updates Net Liquid Worth via valuation adjustment without
                  altering Monthly Cashflow.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmSync} className="p-5 space-y-4">
              <div className="space-y-3">
                {groupedAccounts.investment.map((inv) => (
                  <div
                    key={inv.account.id}
                    className="rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] p-3.5"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[13.5px] font-semibold text-[var(--ink)]">
                        {inv.account.name}
                      </span>
                      <span className="text-[12px] text-[var(--ink-muted)] num">
                        Book cost: {formatIDR(inv.balance)}
                      </span>
                    </div>
                    <label className="block text-[11.5px] text-[var(--ink-secondary)] mb-1">
                      Current Market Value (IDR)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={marketInputs[inv.account.id] || ""}
                      onChange={(e) =>
                        setMarketInputs((prev) => ({
                          ...prev,
                          [inv.account.id]: e.target.value,
                        }))
                      }
                      className="w-full h-10 rounded-[5px] border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-[14px] font-semibold num"
                    />
                  </div>
                ))}
              </div>

              <div className="rounded-[6px] border border-[var(--border)] bg-[#FAF9F5] p-3.5 space-y-1.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">
                    Total Investment Book Balance
                  </span>
                  <span className="num font-medium">
                    {formatIDR(previewValuation.totalBook)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--ink-secondary)]">
                    Total Synced Market Value
                  </span>
                  <span className="num font-semibold text-[var(--slate-blue)]">
                    {formatIDR(previewValuation.totalMarket)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[var(--border)] pt-2 mt-2">
                  <span className="font-semibold text-[var(--ink)]">
                    Valuation Adjustment
                  </span>
                  <span
                    className={`num font-semibold ${
                      previewValuation.delta >= 0
                        ? "text-[var(--emerald)]"
                        : "text-[var(--crimson)]"
                    }`}
                  >
                    {formatSignedIDR(previewValuation.delta)}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(false)}
                  className="h-9 rounded-[6px] border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white cursor-pointer"
                >
                  Lock {formatMonthLabel(activeMonth, true)} Snapshot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Savings Goal Modal */}
      {goalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0E1F1A]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGoalModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-[8px] border border-[var(--border)] bg-[var(--surface)] shadow-[0_18px_48px_-12px_rgba(16,43,36,0.28)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-[15.5px] font-semibold text-[var(--ink)]">
                New Savings Goal
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[5px] text-[var(--ink-secondary)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddGoal} className="p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Goal Name
                </label>
                <input
                  type="text"
                  required
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g., Home Down Payment"
                  className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Target Amount (IDR)
                  </label>
                  <input
                    type="number"
                    required
                    min={100000}
                    value={goalTarget}
                    onChange={(e) => setGoalTarget(e.target.value)}
                    placeholder="50000000"
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                    Current Saved (IDR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={goalCurrent}
                    onChange={(e) => setGoalCurrent(e.target.value)}
                    placeholder="5000000"
                    className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[var(--ink-secondary)] mb-1">
                  Target Date
                </label>
                <input
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full h-10 rounded-[6px] border border-[var(--border-strong)] px-3 text-[13px] num"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGoalModalOpen(false)}
                  className="h-9 rounded-[6px] border border-[var(--border)] px-4 text-[13px] font-medium text-[var(--ink-secondary)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-[6px] bg-[var(--emerald)] hover:bg-[var(--emerald-hover)] px-4 text-[13px] font-medium text-white cursor-pointer"
                >
                  Create Goal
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
