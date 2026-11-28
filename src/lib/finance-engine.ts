import {
  Account,
  Category,
  ExternalLoan,
  FinanceState,
  InstallmentSchedule,
  MonthlySnapshot,
  Transaction,
} from "@/types/finance";
import { addMonths, compareMonths, getMonthFromDate, getTodayISO } from "./format";
import { newUUID } from "./id";

export function isFutureScheduledTx(tx: Transaction, todayISO = getTodayISO()): boolean {
  return tx.tx_date > todayISO;
}

/**
 * Generates N installment schedule rows for a credit card transaction with tenure_months > 1.
 * Enforces Section 3.3:
 * - Base principal = round(amount / N, 2) with rounding remainder absorbed on final slice so sum(P_i) === amount
 * - Month 1 fee = upfront_fee + monthly_fee
 * - Months 2..N fee = monthly_fee
 */
export function buildInstallmentSchedules(
  tx: Transaction
): InstallmentSchedule[] {
  if (tx.tx_type !== "expense" || tx.tenure_months <= 1 || !tx.from_account_id) {
    return [];
  }

  const N = tx.tenure_months;
  const firstMonth = tx.first_billing_month || getMonthFromDate(tx.tx_date);
  const basePrincipal = Math.round((tx.amount / N) * 100) / 100;
  const schedules: InstallmentSchedule[] = [];

  let allocatedPrincipal = 0;

  for (let i = 1; i <= N; i++) {
    const isLast = i === N;
    const principal = isLast
      ? Math.round((tx.amount - allocatedPrincipal) * 100) / 100
      : basePrincipal;
    allocatedPrincipal = Math.round((allocatedPrincipal + principal) * 100) / 100;

    const fee = (i === 1 ? tx.upfront_fee : 0) + tx.monthly_fee;
    const billingMonth = addMonths(firstMonth, i - 1);

    schedules.push({
      id: newUUID(),
      transaction_id: tx.id,
      account_id: tx.from_account_id,
      installment_number: i,
      billing_month: billingMonth,
      principal_amount: principal,
      fee_amount: fee,
      total_due: Math.round((principal + fee) * 100) / 100,
      is_cancelled: false,
    });
  }

  return schedules;
}

/**
 * Triggers Early Payoff in `payoffMonth`:
 * - Sums all remaining unpaid principal for billing_month > payoffMonth
 * - Cancels all future rows (billing_month > payoffMonth)
 * - Adds a single settlement schedule row in payoffMonth for remaining principal + penaltyFee
 */
export function applyEarlyPayoffToSchedules(
  allSchedules: InstallmentSchedule[],
  transactionId: string,
  payoffMonth: string,
  penaltyFee: number
): InstallmentSchedule[] {
  const txRows = allSchedules.filter((s) => s.transaction_id === transactionId);
  if (txRows.length === 0) return allSchedules;

  const futureRows = txRows.filter(
    (s) => !s.is_cancelled && compareMonths(s.billing_month, payoffMonth) > 0
  );
  const remainingPrincipal = futureRows.reduce(
    (sum, r) => sum + r.principal_amount,
    0
  );

  if (remainingPrincipal <= 0 && penaltyFee <= 0) return allSchedules;

  const updated = allSchedules.map((row) => {
    if (
      row.transaction_id === transactionId &&
      !row.is_cancelled &&
      compareMonths(row.billing_month, payoffMonth) > 0
    ) {
      return { ...row, is_cancelled: true };
    }
    return row;
  });

  const accountId = txRows[0].account_id;
  const maxNum = txRows.reduce((m, r) => Math.max(m, r.installment_number), 0);

  updated.push({
    id: newUUID(),
    transaction_id: transactionId,
    account_id: accountId,
    installment_number: maxNum + 1,
    billing_month: payoffMonth,
    principal_amount: Math.round(remainingPrincipal * 100) / 100,
    fee_amount: Math.round(penaltyFee * 100) / 100,
    total_due: Math.round((remainingPrincipal + penaltyFee) * 100) / 100,
    is_cancelled: false,
    is_early_payoff_entry: true,
  });

  return updated;
}

export interface AccountComputedBalance {
  account: Account;
  /** For liquid/investment: current book balance. For credit: current unpaid bill due up to activeMonth */
  balance: number;
  /** For credit accounts: unpaid bill due now (through activeMonth minus CC bill transfers paid) */
  unpaidBillDueNow: number;
  /** For credit accounts: remaining future installment principal (billing_month > activeMonth) */
  remainingInstallmentPrincipal: number;
  /** For credit accounts: available credit limit = limit - (unpaidBillDueNow + remainingInstallmentPrincipal) */
  availableCreditLimit: number | null;
  /** For investment accounts: market value and unrealized valuation adjustment */
  marketValue: number;
  valuationAdjustment: number;
}

/**
 * Computes account balances as of the end of `activeMonth` (YYYY-MM).
 * Strictly enforces:
 * - Liquid: opening + income inflows + transfer inflows - expense outflows - transfer outflows
 * - Investment book balance: opening + income inflows + transfer inflows - expense outflows - transfer outflows
 * - Credit:
 *   - Unpaid CC Bill (Due Now) = opening_balance (unpaid carried) + 1x credit expenses up to activeMonth
 *     + active installment schedule slices with billing_month <= activeMonth - CC bill payments (transfers into credit account up to activeMonth)
 *   - Remaining CC Installment Principal = sum of active schedule principal_amount where billing_month > activeMonth
 *   - Available Credit Limit = credit_limit - max(0, unpaidBillDueNow) - remainingInstallmentPrincipal
 */
export function computeAccountBalances(
  state: FinanceState,
  activeMonth: string,
  todayISO = getTodayISO()
): Record<string, AccountComputedBalance> {
  const result: Record<string, AccountComputedBalance> = {};
  // Exclude future-dated (scheduled) transactions so balances reflect actual posted cash today
  const txUpToMonth = state.transactions.filter(
    (t) =>
      t.tx_date <= todayISO &&
      compareMonths(getMonthFromDate(t.tx_date), activeMonth) <= 0
  );

  for (const account of state.accounts) {
    if (account.account_type === "liquid" || account.account_type === "investment") {
      let balance = account.opening_balance;

      for (const tx of txUpToMonth) {
        if (tx.tx_type === "income" && tx.to_account_id === account.id) {
          balance += tx.amount;
        } else if (tx.tx_type === "expense" && tx.from_account_id === account.id) {
          balance -= tx.amount;
        } else if (tx.tx_type === "transfer") {
          if (tx.from_account_id === account.id) balance -= tx.amount;
          if (tx.to_account_id === account.id) balance += tx.amount;
        }
      }

      const marketVal =
        account.account_type === "investment"
          ? account.market_value != null
            ? account.market_value
            : balance
          : balance;

      result[account.id] = {
        account,
        balance,
        unpaidBillDueNow: 0,
        remainingInstallmentPrincipal: 0,
        availableCreditLimit: null,
        marketValue: marketVal,
        valuationAdjustment:
          account.account_type === "investment" ? marketVal - balance : 0,
      };
    } else {
      // Credit Account
      let dueCharges = account.opening_balance;

      // 1x credit expenses up to activeMonth
      for (const tx of txUpToMonth) {
        if (
          tx.tx_type === "expense" &&
          tx.from_account_id === account.id &&
          tx.tenure_months === 1
        ) {
          dueCharges += tx.amount;
        }
        // CC bill payments (transfers TO this credit account)
        if (tx.tx_type === "transfer" && tx.to_account_id === account.id) {
          dueCharges -= tx.amount;
        }
        // Cash advance / transfer FROM credit account (if ever used)
        if (tx.tx_type === "transfer" && tx.from_account_id === account.id) {
          dueCharges += tx.amount;
        }
      }

      // Installment slices due up to activeMonth
      let remainingPrincipal = 0;
      for (const sched of state.installmentSchedules) {
        if (sched.account_id !== account.id || sched.is_cancelled) continue;
        if (compareMonths(sched.billing_month, activeMonth) <= 0) {
          dueCharges += sched.total_due;
        } else {
          remainingPrincipal += sched.principal_amount;
        }
      }

      const unpaidBillDueNow = Math.max(0, Math.round(dueCharges * 100) / 100);
      const totalExposure = unpaidBillDueNow + remainingPrincipal;
      const availableCreditLimit =
        account.credit_limit != null
          ? Math.max(0, account.credit_limit - totalExposure)
          : null;

      result[account.id] = {
        account,
        balance: unpaidBillDueNow,
        unpaidBillDueNow,
        remainingInstallmentPrincipal: remainingPrincipal,
        availableCreditLimit,
        marketValue: 0,
        valuationAdjustment: 0,
      };
    }
  }

  return result;
}

export interface ExternalLoanComputed {
  loan: ExternalLoan;
  paidMonths: number;
  remainingMonths: number;
  remainingObligation: number;
  progressPercent: number;
  paidInActiveMonth: boolean;
  linkedTransactions: Transaction[];
}

export function computeExternalLoans(
  state: FinanceState,
  activeMonth: string
): ExternalLoanComputed[] {
  return state.externalLoans
    .filter((l) => l.is_active)
    .map((loan) => {
      const linkedTransactions = state.transactions.filter(
        (t) =>
          t.external_loan_id === loan.id &&
          compareMonths(getMonthFromDate(t.tx_date), activeMonth) <= 0
      );
      const paidMonths = Math.min(
        loan.total_months,
        loan.starting_paid_months + linkedTransactions.length
      );
      const remainingMonths = Math.max(0, loan.total_months - paidMonths);
      const remainingObligation = remainingMonths * loan.monthly_payment;
      const paidInActiveMonth = linkedTransactions.some(
        (t) => getMonthFromDate(t.tx_date) === activeMonth
      );

      return {
        loan,
        paidMonths,
        remainingMonths,
        remainingObligation,
        progressPercent: Math.min(100, (paidMonths / loan.total_months) * 100),
        paidInActiveMonth,
        linkedTransactions,
      };
    });
}

export interface CategoryBudgetStatus {
  category: Category;
  spent: number;
  cap: number;
  remaining: number;
  percent: number;
  status: "healthy" | "warning" | "exceeded" | "uncapped";
}

export interface MonthlyDashboardMetrics {
  activeMonth: string;
  totalIncome: number;
  cashOutflowPaidNow: number;
  creditAccruedOneTime: number;
  creditAccruedInstallments: number;
  creditAccruedTotal: number;
  totalMonthlyExpenses: number;
  monthlyNetCashflow: number;
  savingsRate: number;
  netInvested: number;
  unallocatedCashChange: number;
  totalLiquidCash: number;
  unpaidCcBillDueNow: number;
  trueAvailableCash: number;
  remainingCcInstallments: number;
  remainingExternalLoans: number;
  investBookValue: number;
  investMarketValue: number;
  valuationAdjustment: number;
  totalLiquidAndDigitalAssets: number;
  totalLiabilities: number;
  netLiquidWorth: number;
  categoryBudgets: CategoryBudgetStatus[];
  reimbursableInMonth: number;
  scheduledIncomeInMonth: number;
  scheduledExpenseInMonth: number;
  scheduledCountInMonth: number;
}

export function computeMonthlyMetrics(
  state: FinanceState,
  activeMonth: string,
  todayISO = getTodayISO()
): MonthlyDashboardMetrics {
  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));
  const balances = computeAccountBalances(state, activeMonth, todayISO);
  const loans = computeExternalLoans(state, activeMonth);

  const allMonthTxs = state.transactions.filter(
    (t) => getMonthFromDate(t.tx_date) === activeMonth
  );
  const monthTxs = allMonthTxs.filter((t) => t.tx_date <= todayISO);
  const scheduledMonthTxs = allMonthTxs.filter((t) => t.tx_date > todayISO);

  let scheduledIncomeInMonth = 0;
  let scheduledExpenseInMonth = 0;
  for (const stx of scheduledMonthTxs) {
    if (stx.tx_type === "income") scheduledIncomeInMonth += stx.amount;
    else if (stx.tx_type === "expense") scheduledExpenseInMonth += stx.amount;
  }

  let totalIncome = 0;
  let cashOutflowPaidNow = 0;
  let creditAccruedOneTime = 0;
  let netInvested = 0;
  let reimbursableInMonth = 0;

  const categorySpend = new Map<string, number>();

  const addCatSpend = (catId: string | null | undefined, amt: number) => {
    if (!catId) return;
    categorySpend.set(catId, (categorySpend.get(catId) || 0) + amt);
  };

  for (const tx of monthTxs) {
    if (tx.tx_type === "income") {
      totalIncome += tx.amount;
    } else if (tx.tx_type === "expense") {
      const fromAcc = tx.from_account_id
        ? accountMap.get(tx.from_account_id)
        : undefined;

      if (tx.is_reimbursable) {
        reimbursableInMonth += tx.amount;
      }

      if (fromAcc?.account_type === "credit") {
        if (tx.tenure_months === 1) {
          creditAccruedOneTime += tx.amount;
          addCatSpend(tx.category_id, tx.amount);
        }
        // If tenure_months > 1, its monthly expense recognition comes from installment_schedules below!
      } else {
        cashOutflowPaidNow += tx.amount;
        addCatSpend(tx.category_id, tx.amount);
      }
    } else if (tx.tx_type === "transfer") {
      // Strictly excluded from Income & Expense! Tracked in Net Invested if liquid <-> investment
      const fromAcc = tx.from_account_id
        ? accountMap.get(tx.from_account_id)
        : undefined;
      const toAcc = tx.to_account_id
        ? accountMap.get(tx.to_account_id)
        : undefined;

      if (
        fromAcc?.account_type === "liquid" &&
        toAcc?.account_type === "investment"
      ) {
        netInvested += tx.amount;
      } else if (
        fromAcc?.account_type === "investment" &&
        toAcc?.account_type === "liquid"
      ) {
        netInvested -= tx.amount;
      }
    }
  }

  // Add installment schedule slices due in activeMonth
  const txMap = new Map(state.transactions.map((t) => [t.id, t]));
  let creditAccruedInstallments = 0;
  for (const sched of state.installmentSchedules) {
    if (sched.is_cancelled || sched.billing_month !== activeMonth) continue;
    creditAccruedInstallments += sched.total_due;
    const parentTx = txMap.get(sched.transaction_id);
    if (parentTx?.category_id) {
      addCatSpend(parentTx.category_id, sched.total_due);
    }
  }

  const creditAccruedTotal = creditAccruedOneTime + creditAccruedInstallments;
  const totalMonthlyExpenses = cashOutflowPaidNow + creditAccruedTotal;
  const monthlyNetCashflow = totalIncome - totalMonthlyExpenses;
  const savingsRate =
    totalIncome > 0 ? (monthlyNetCashflow / totalIncome) * 100 : 0;
  const unallocatedCashChange = monthlyNetCashflow - netInvested;

  // Balance Sheet / Net Worth
  let totalLiquidCash = 0;
  let unpaidCcBillDueNow = 0;
  let remainingCcInstallments = 0;
  let investBookValue = 0;
  let investMarketValue = 0;

  for (const b of Object.values(balances)) {
    if (!b.account.is_active) continue;
    if (b.account.account_type === "liquid") {
      totalLiquidCash += b.balance;
    } else if (b.account.account_type === "credit") {
      unpaidCcBillDueNow += b.unpaidBillDueNow;
      remainingCcInstallments += b.remainingInstallmentPrincipal;
    } else if (b.account.account_type === "investment") {
      investBookValue += b.balance;
      investMarketValue += b.marketValue;
    }
  }

  const remainingExternalLoans = loans.reduce(
    (sum, l) => sum + l.remainingObligation,
    0
  );

  const trueAvailableCash = totalLiquidCash - unpaidCcBillDueNow;
  const valuationAdjustment = investMarketValue - investBookValue;
  const totalLiquidAndDigitalAssets = totalLiquidCash + investMarketValue;
  const totalLiabilities =
    unpaidCcBillDueNow + remainingCcInstallments + remainingExternalLoans;
  const netLiquidWorth = totalLiquidAndDigitalAssets - totalLiabilities;

  // Budget vs Actual for need & want categories
  const categoryBudgets: CategoryBudgetStatus[] = state.categories
    .filter((c) => c.is_active && c.category_group !== "income")
    .map((category) => {
      const spent = categorySpend.get(category.id) || 0;
      const cap = category.monthly_budget_cap || 0;
      const percent = cap > 0 ? (spent / cap) * 100 : 0;
      let status: CategoryBudgetStatus["status"] = "healthy";
      if (cap <= 0) status = "uncapped";
      else if (percent >= 100) status = "exceeded";
      else if (percent >= 80) status = "warning";

      return {
        category,
        spent,
        cap,
        remaining: cap - spent,
        percent,
        status,
      };
    })
    .sort((a, b) => {
      // Surface exceeded & warning first, then by spend desc
      if (b.percent !== a.percent) return b.percent - a.percent;
      return b.spent - a.spent;
    });

  return {
    activeMonth,
    totalIncome,
    cashOutflowPaidNow,
    creditAccruedOneTime,
    creditAccruedInstallments,
    creditAccruedTotal,
    totalMonthlyExpenses,
    monthlyNetCashflow,
    savingsRate,
    netInvested,
    unallocatedCashChange,
    totalLiquidCash,
    unpaidCcBillDueNow,
    trueAvailableCash,
    remainingCcInstallments,
    remainingExternalLoans,
    investBookValue,
    investMarketValue,
    valuationAdjustment,
    totalLiquidAndDigitalAssets,
    totalLiabilities,
    netLiquidWorth,
    categoryBudgets,
    reimbursableInMonth,
    scheduledIncomeInMonth,
    scheduledExpenseInMonth,
    scheduledCountInMonth: scheduledMonthTxs.length,
  };
}

export interface ForecastPoint {
  month: string;
  label: string;
  externalLoans: number;
  ccInstallments: number;
  total: number;
}

/**
 * Projects fixed obligations (External Loans + Active CC Installment Slices)
 * across the next 6 calendar months starting from `startMonth`.
 */
export function computeObligationsForecast(
  state: FinanceState,
  startMonth: string,
  monthsCount = 6
): ForecastPoint[] {
  const computedLoans = computeExternalLoans(state, startMonth);
  const points: ForecastPoint[] = [];

  for (let i = 0; i < monthsCount; i++) {
    const targetMonth = addMonths(startMonth, i);

    const ccInstallments = state.installmentSchedules
      .filter((s) => !s.is_cancelled && s.billing_month === targetMonth)
      .reduce((sum, s) => sum + s.total_due, 0);

    let externalLoansTotal = 0;
    for (const cl of computedLoans) {
      // If paid in startMonth, remainingMonths already excludes startMonth,
      // so month 0 still shows what was committed this month, and months 1..remainingMonths show future
      if (i === 0) {
        if (cl.paidInActiveMonth || cl.remainingMonths > 0) {
          externalLoansTotal += cl.loan.monthly_payment;
        }
      } else {
        const remainingAfterStart = cl.paidInActiveMonth
          ? cl.remainingMonths
          : Math.max(0, cl.remainingMonths - 1);
        if (i <= remainingAfterStart) {
          externalLoansTotal += cl.loan.monthly_payment;
        }
      }
    }

    const [y, m] = targetMonth.split("-").map(Number);
    const label = new Date(y, m - 1, 1).toLocaleDateString("en-US", {
      month: "short",
      year: "2-digit",
    });

    points.push({
      month: targetMonth,
      label,
      externalLoans: externalLoansTotal,
      ccInstallments,
      total: externalLoansTotal + ccInstallments,
    });
  }

  return points;
}

export interface ActiveInstallmentSummary {
  transaction: Transaction;
  account: Account | undefined;
  category: Category | undefined;
  schedules: InstallmentSchedule[];
  paidOrDueCount: number;
  totalSlices: number;
  currentMonthDue: number;
  remainingPrincipal: number;
  totalInterestAndFees: number;
  isEarlyPayoff: boolean;
}

export function computeActiveInstallments(
  state: FinanceState,
  activeMonth: string
): ActiveInstallmentSummary[] {
  const accountMap = new Map(state.accounts.map((a) => [a.id, a]));
  const categoryMap = new Map(state.categories.map((c) => [c.id, c]));

  return state.transactions
    .filter((t) => t.tx_type === "expense" && t.tenure_months > 1)
    .map((tx) => {
      const schedules = state.installmentSchedules
        .filter((s) => s.transaction_id === tx.id)
        .sort((a, b) => a.installment_number - b.installment_number);

      const activeSchedules = schedules.filter((s) => !s.is_cancelled);
      const dueThroughMonth = activeSchedules.filter(
        (s) => compareMonths(s.billing_month, activeMonth) <= 0
      );
      const currentMonthDue = activeSchedules
        .filter((s) => s.billing_month === activeMonth)
        .reduce((sum, s) => sum + s.total_due, 0);
      const remainingPrincipal = activeSchedules
        .filter((s) => compareMonths(s.billing_month, activeMonth) > 0)
        .reduce((sum, s) => sum + s.principal_amount, 0);
      const totalInterestAndFees = activeSchedules.reduce(
        (sum, s) => sum + s.fee_amount,
        0
      );

      return {
        transaction: tx,
        account: tx.from_account_id
          ? accountMap.get(tx.from_account_id)
          : undefined,
        category: tx.category_id ? categoryMap.get(tx.category_id) : undefined,
        schedules,
        paidOrDueCount: dueThroughMonth.length,
        totalSlices: tx.tenure_months,
        currentMonthDue,
        remainingPrincipal,
        totalInterestAndFees,
        isEarlyPayoff: tx.installment_status === "early_payoff",
      };
    })
    .sort((a, b) => b.remainingPrincipal - a.remainingPrincipal);
}

export function buildMonthlySnapshotRecord(
  state: FinanceState,
  activeMonth: string,
  marketValuesByAccountId: Record<string, number>
): MonthlySnapshot {
  const updatedAccounts = state.accounts.map((acc) => {
    if (
      acc.account_type === "investment" &&
      marketValuesByAccountId[acc.id] != null
    ) {
      return { ...acc, market_value: marketValuesByAccountId[acc.id] };
    }
    return acc;
  });

  const nextState: FinanceState = { ...state, accounts: updatedAccounts };
  const metrics = computeMonthlyMetrics(nextState, activeMonth);

  return {
    id: newUUID(),
    snapshot_month: activeMonth,
    total_liquid_cash: metrics.totalLiquidCash,
    invest_book_value: metrics.investBookValue,
    invest_market_value: metrics.investMarketValue,
    valuation_adjustment: metrics.valuationAdjustment,
    unpaid_cc_bill: metrics.unpaidCcBillDueNow,
    remaining_cc_installments: metrics.remainingCcInstallments,
    remaining_external_loans: metrics.remainingExternalLoans,
    net_liquid_worth: metrics.netLiquidWorth,
    is_closed: true,
    created_at: new Date().toISOString(),
  };
}
