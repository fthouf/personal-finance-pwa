import { SupabaseClient } from "@supabase/supabase-js";
import {
  Account,
  Category,
  ExternalLoan,
  FinanceState,
  InstallmentSchedule,
  MonthlySnapshot,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from "@/types/finance";

export async function fetchFinanceStateFromSupabase(
  supabase: SupabaseClient
): Promise<FinanceState | null> {
  const [
    accountsRes,
    categoriesRes,
    loansRes,
    rulesRes,
    txRes,
    schedRes,
    goalsRes,
    snapRes,
  ] = await Promise.all([
    supabase.from("accounts").select("*").order("created_at", { ascending: true }),
    supabase.from("categories").select("*").order("created_at", { ascending: true }),
    supabase.from("external_loans").select("*").order("created_at", { ascending: true }),
    supabase.from("recurring_rules").select("*").order("created_at", { ascending: true }),
    supabase.from("transactions").select("*").order("tx_date", { ascending: false }),
    supabase.from("installment_schedules").select("*").order("installment_number", { ascending: true }),
    supabase.from("savings_goals").select("*").order("created_at", { ascending: true }),
    supabase.from("monthly_snapshots").select("*").order("snapshot_month", { ascending: true }),
  ]);

  if (
    accountsRes.error ||
    categoriesRes.error ||
    loansRes.error ||
    rulesRes.error ||
    txRes.error ||
    schedRes.error ||
    goalsRes.error ||
    snapRes.error
  ) {
    console.error("Supabase fetch error", {
      accounts: accountsRes.error,
      categories: categoriesRes.error,
      loans: loansRes.error,
      rules: rulesRes.error,
      tx: txRes.error,
      sched: schedRes.error,
      goals: goalsRes.error,
      snap: snapRes.error,
    });
    return null;
  }

  return {
    accounts: (accountsRes.data || []).map((a) => ({
      ...a,
      opening_balance: Number(a.opening_balance),
      credit_limit: a.credit_limit != null ? Number(a.credit_limit) : null,
      market_value: a.market_value != null ? Number(a.market_value) : null,
    })) as Account[],
    categories: (categoriesRes.data || []).map((c) => ({
      ...c,
      monthly_budget_cap: Number(c.monthly_budget_cap || 0),
    })) as Category[],
    externalLoans: (loansRes.data || []).map((l) => ({
      ...l,
      monthly_payment: Number(l.monthly_payment),
    })) as ExternalLoan[],
    recurringRules: (rulesRes.data || []).map((r) => ({
      ...r,
      amount: Number(r.amount),
      skipped_months: r.skipped_months || [],
      posted_months: r.posted_months || [],
    })) as RecurringRule[],
    transactions: (txRes.data || []).map((t) => ({
      ...t,
      amount: Number(t.amount),
      upfront_fee: Number(t.upfront_fee || 0),
      monthly_fee: Number(t.monthly_fee || 0),
    })) as Transaction[],
    installmentSchedules: (schedRes.data || []).map((s) => ({
      ...s,
      principal_amount: Number(s.principal_amount),
      fee_amount: Number(s.fee_amount || 0),
      total_due: Number(s.total_due),
    })) as InstallmentSchedule[],
    savingsGoals: (goalsRes.data || []).map((g) => ({
      ...g,
      target_amount: Number(g.target_amount),
      current_amount: Number(g.current_amount),
    })) as SavingsGoal[],
    monthlySnapshots: (snapRes.data || []).map((m) => ({
      ...m,
      total_liquid_cash: Number(m.total_liquid_cash),
      invest_book_value: Number(m.invest_book_value),
      invest_market_value: Number(m.invest_market_value),
      valuation_adjustment: Number(m.valuation_adjustment),
      unpaid_cc_bill: Number(m.unpaid_cc_bill),
      remaining_cc_installments: Number(m.remaining_cc_installments),
      remaining_external_loans: Number(m.remaining_external_loans),
      net_liquid_worth: Number(m.net_liquid_worth),
    })) as MonthlySnapshot[],
  };
}

export async function seedInitialStateToSupabase(
  supabase: SupabaseClient,
  userId: string,
  seed: FinanceState
): Promise<boolean> {
  if (seed.categories.length > 0) {
    const { error } = await supabase
      .from("categories")
      .upsert(seed.categories.map((c) => ({ ...c, user_id: userId })));
    if (error) console.error("Seed categories error:", error);
  }
  if (seed.accounts.length > 0) {
    const { error } = await supabase
      .from("accounts")
      .upsert(seed.accounts.map((a) => ({ ...a, user_id: userId })));
    if (error) console.error("Seed accounts error:", error);
  }
  if (seed.externalLoans.length > 0) {
    const { error } = await supabase
      .from("external_loans")
      .upsert(seed.externalLoans.map((l) => ({ ...l, user_id: userId })));
    if (error) console.error("Seed loans error:", error);
  }
  if (seed.transactions.length > 0) {
    const { error } = await supabase
      .from("transactions")
      .upsert(seed.transactions.map((t) => ({ ...t, user_id: userId })));
    if (error) console.error("Seed tx error:", error);
  }
  if (seed.installmentSchedules.length > 0) {
    const { error } = await supabase.from("installment_schedules").upsert(
      seed.installmentSchedules.map(({ total_due: _td, ...rest }) => ({
        ...rest,
        user_id: userId,
      }))
    );
    if (error) console.error("Seed schedules error:", error);
  }
  return true;
}
