"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  CreditCard,
  Plus,
  Receipt,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useFinance } from "@/store/finance-context";
import { MonthSwitcher } from "@/components/month-switcher";
import {
  formatDateGroupHeader,
  formatIDR,
  formatMonthLabel,
  getMonthFromDate,
} from "@/lib/format";
import { CategoryIcon } from "@/lib/icons";
import { Transaction, TxType } from "@/types/finance";

export default function TransactionsPage() {
  const {
    state,
    activeMonth,
    todayISO,
    setQuickAddOpen,
    setEditingTransaction,
  } = useFinance();

  const [scope, setScope] = useState<"month" | "all">("month");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | TxType>("all");
  const [accountFilter, setAccountFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [reimbursableOnly, setReimbursableOnly] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("reimbursable") === "1") {
      setReimbursableOnly(true);
    }
  }, []);

  const accountMap = useMemo(
    () => new Map(state.accounts.map((a) => [a.id, a])),
    [state.accounts]
  );
  const categoryMap = useMemo(
    () => new Map(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();

    return state.transactions
      .filter((tx) => {
        if (scope === "month" && getMonthFromDate(tx.tx_date) !== activeMonth) {
          return false;
        }
        if (typeFilter !== "all" && tx.tx_type !== typeFilter) return false;
        if (
          accountFilter !== "all" &&
          tx.from_account_id !== accountFilter &&
          tx.to_account_id !== accountFilter
        ) {
          return false;
        }
        if (categoryFilter !== "all" && tx.category_id !== categoryFilter) {
          return false;
        }
        if (reimbursableOnly && !tx.is_reimbursable) return false;

        if (q) {
          const catName = tx.category_id
            ? categoryMap.get(tx.category_id)?.name.toLowerCase() || ""
            : "";
          const fromName = tx.from_account_id
            ? accountMap.get(tx.from_account_id)?.name.toLowerCase() || ""
            : "";
          const toName = tx.to_account_id
            ? accountMap.get(tx.to_account_id)?.name.toLowerCase() || ""
            : "";
          const note = (tx.note || "").toLowerCase();

          if (
            !note.includes(q) &&
            !catName.includes(q) &&
            !fromName.includes(q) &&
            !toName.includes(q)
          ) {
            return false;
          }
        }

        return true;
      })
      .sort((a, b) => {
        const dateCmp = b.tx_date.localeCompare(a.tx_date);
        if (dateCmp !== 0) return dateCmp;
        return b.created_at.localeCompare(a.created_at);
      });
  }, [
    state.transactions,
    scope,
    activeMonth,
    typeFilter,
    accountFilter,
    categoryFilter,
    reimbursableOnly,
    search,
    accountMap,
    categoryMap,
  ]);

  const groupedByDate = useMemo(() => {
    const groups: { date: string; items: Transaction[] }[] = [];
    for (const tx of filteredTransactions) {
      const last = groups[groups.length - 1];
      if (last && last.date === tx.tx_date) {
        last.items.push(tx);
      } else {
        groups.push({ date: tx.tx_date, items: [tx] });
      }
    }
    return groups;
  }, [filteredTransactions]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let transfer = 0;
    for (const tx of filteredTransactions) {
      if (tx.tx_type === "income") income += tx.amount;
      else if (tx.tx_type === "expense") expense += tx.amount;
      else transfer += tx.amount;
    }
    return { income, expense, transfer };
  }, [filteredTransactions]);

  const hasActiveFilters =
    search !== "" ||
    typeFilter !== "all" ||
    accountFilter !== "all" ||
    categoryFilter !== "all" ||
    reimbursableOnly;

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setAccountFilter("all");
    setCategoryFilter("all");
    setReimbursableOnly(false);
  };

  const openEdit = (tx: Transaction) => {
    setEditingTransaction(tx);
    setQuickAddOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.025em] text-[var(--ink)]">
            Transaction Ledger
          </h1>
          <p className="text-[13px] text-[var(--ink-secondary)] mt-0.5">
            Click any entry to edit, convert a 1x credit card charge into
            installments, or settle early.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex rounded-[6px] border border-[var(--border)] bg-[var(--surface)] p-0.5">
            <button
              type="button"
              onClick={() => setScope("month")}
              className={`h-8 px-3 rounded-[4px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                scope === "month"
                  ? "bg-[var(--rail-bg)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`h-8 px-3 rounded-[4px] text-[12.5px] font-medium cursor-pointer transition-colors ${
                scope === "all"
                  ? "bg-[var(--rail-bg)] text-white"
                  : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              All Time
            </button>
          </div>
          {scope === "month" && <MonthSwitcher />}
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

      {/* Filter Bar + Filtered Summary Strip */}
      <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="p-4 space-y-3 border-b border-[var(--border)]">
          <div className="flex flex-col lg:flex-row gap-2.5">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant, note, account, or category..."
                className="w-full h-9 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] pl-9 pr-3 text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)]/70"
              />
            </div>

            {/* Type Pills */}
            <div className="inline-flex rounded-[6px] border border-[var(--border)] bg-[var(--canvas)] p-0.5 shrink-0">
              {(["all", "expense", "income", "transfer"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`h-8 px-2.5 rounded-[4px] text-[12px] font-medium capitalize cursor-pointer transition-colors ${
                    typeFilter === t
                      ? "bg-[var(--surface)] text-[var(--ink)] shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-[var(--border)]"
                      : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--ink-muted)] mr-0.5" />

            <select
              aria-label="Filter by account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="h-8 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink)]"
            >
              <option value="all">All Accounts</option>
              {state.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-8 rounded-[5px] border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12.5px] text-[var(--ink)]"
            >
              <option value="all">All Categories</option>
              {state.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setReimbursableOnly(!reimbursableOnly)}
              className={`inline-flex h-8 items-center gap-1.5 rounded-[5px] border px-2.5 text-[12.5px] font-medium cursor-pointer transition-colors ${
                reimbursableOnly
                  ? "border-[var(--bullion)] bg-[var(--bullion-tint)] text-[#8A6112]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              Reimbursable
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex h-8 items-center gap-1 px-2 text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--crimson)] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border)] bg-[#FAF9F5] text-[12.5px]">
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">Entries</span>
            <span className="font-semibold num text-[var(--ink)]">
              {filteredTransactions.length}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">Income</span>
            <span className="font-semibold num text-[var(--emerald)]">
              +{formatIDR(summary.income)}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">Logged Expenses</span>
            <span className="font-semibold num text-[var(--ink)]">
              −{formatIDR(summary.expense)}
            </span>
          </div>
          <div className="px-4 py-2.5 flex items-center justify-between">
            <span className="text-[var(--ink-muted)]">Transfers (Excluded)</span>
            <span className="font-semibold num text-[var(--slate-blue)]">
              {formatIDR(summary.transfer)}
            </span>
          </div>
        </div>
      </section>

      {/* Date-Grouped Ledger Feed */}
      {groupedByDate.length === 0 ? (
        <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
          <p className="text-[15px] font-semibold text-[var(--ink)]">
            No matching ledger entries
          </p>
          <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
            {hasActiveFilters
              ? "Adjust your search or clear filters to see all activity."
              : `No transactions recorded in ${formatMonthLabel(activeMonth)} yet.`}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 h-9 rounded-[6px] border border-[var(--border-strong)] px-4 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
            >
              Reset filters
            </button>
          )}
        </section>
      ) : (
        <section className="rounded-[8px] border border-[var(--border)] bg-[var(--surface)] overflow-hidden divide-y divide-[var(--border)]">
          {groupedByDate.map((group) => (
            <div key={group.date}>
              <div className="bg-[var(--canvas)]/85 px-5 py-2 text-[12px] font-semibold text-[var(--ink-secondary)] border-b border-[var(--border)]/70">
                {formatDateGroupHeader(group.date)}
              </div>

              <div className="divide-y divide-[var(--border)]/70">
                {group.items.map((tx) => {
                  const fromAcc = tx.from_account_id
                    ? accountMap.get(tx.from_account_id)
                    : undefined;
                  const toAcc = tx.to_account_id
                    ? accountMap.get(tx.to_account_id)
                    : undefined;
                  const cat = tx.category_id
                    ? categoryMap.get(tx.category_id)
                    : undefined;
                  const isCreditExpense =
                    tx.tx_type === "expense" &&
                    fromAcc?.account_type === "credit";

                  return (
                    <div
                      key={tx.id}
                      onClick={() => openEdit(tx)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openEdit(tx);
                        }
                      }}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-[var(--surface-hover)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start sm:items-center gap-3 min-w-0">
                        <div
                          className={`mt-0.5 sm:mt-0 flex h-9 w-9 shrink-0 items-center justify-center rounded-[6px] border ${
                            tx.tx_type === "income"
                              ? "border-[var(--emerald)]/25 bg-[var(--emerald-tint)] text-[var(--emerald)]"
                              : tx.tx_type === "transfer"
                              ? "border-[var(--slate-blue)]/25 bg-[var(--slate-blue-tint)] text-[var(--slate-blue)]"
                              : isCreditExpense
                              ? "border-[var(--amber)]/25 bg-[var(--amber-tint)] text-[var(--amber)]"
                              : "border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-secondary)]"
                          }`}
                        >
                          {tx.tx_type === "income" ? (
                            <ArrowDownLeft className="h-4 w-4" />
                          ) : tx.tx_type === "transfer" ? (
                            <ArrowLeftRight className="h-4 w-4" />
                          ) : isCreditExpense ? (
                            <CreditCard className="h-4 w-4" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-medium text-[var(--ink)] truncate">
                              {tx.note || cat?.name || "Internal Transfer"}
                            </span>
                            {tx.tx_date > todayISO && (
                              <span className="rounded-[3px] bg-[var(--slate-blue-tint)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--slate-blue)]">
                                Scheduled
                              </span>
                            )}
                            {tx.recurring_rule_id && (
                              <span className="rounded-[3px] bg-[var(--emerald-tint)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--emerald)]">
                                Recurring
                              </span>
                            )}
                            {tx.is_reimbursable && (
                              <span className="rounded-[3px] bg-[var(--bullion-tint)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#8A6112]">
                                Reimbursable
                              </span>
                            )}
                            {tx.installment_status === "early_payoff" && (
                              <span className="rounded-[3px] bg-[var(--emerald-tint)] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--emerald)]">
                                Settled Early
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-[var(--ink-muted)]">
                            {cat && (
                              <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                                <CategoryIcon
                                  name={cat.icon}
                                  className="h-3.5 w-3.5"
                                />
                                {cat.name}
                              </span>
                            )}
                            <span>
                              {tx.tx_type === "transfer"
                                ? `${fromAcc?.name ?? ""} → ${toAcc?.name ?? ""}`
                                : tx.tx_type === "income"
                                ? `Into ${toAcc?.name ?? ""}`
                                : `From ${fromAcc?.name ?? ""}`}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1.5 pl-12 sm:pl-0 shrink-0">
                        <span
                          className={`text-[14.5px] font-semibold num ${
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
                        </span>

                        {isCreditExpense && tx.tenure_months === 1 && (
                          <span className="rounded-[4px] border border-[var(--amber)]/35 bg-[var(--amber-tint)] px-2 py-0.5 text-[11px] font-medium text-[var(--amber)]">
                            1x · Convert to installments
                          </span>
                        )}
                        {isCreditExpense && tx.tenure_months > 1 && (
                          <span className="rounded-[4px] bg-[var(--surface-subtle)] border border-[var(--border)] px-2 py-0.5 text-[11px] font-mono font-medium text-[var(--ink-secondary)]">
                            {tx.tenure_months}x Installment
                            {tx.upfront_fee > 0
                              ? ` · +${formatIDR(tx.upfront_fee, true)} fee`
                              : ""}
                          </span>
                        )}
                        {tx.tx_type === "transfer" && (
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            Excluded from cashflow
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
