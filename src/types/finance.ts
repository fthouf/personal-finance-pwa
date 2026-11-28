export type AccountType = "liquid" | "credit" | "investment";
export type CategoryGroup = "income" | "need" | "want";
export type TxType = "income" | "expense" | "transfer";
export type InstallmentStatus = "active" | "completed" | "early_payoff";
export type TenureMonths = 1 | 3 | 6 | 12 | 18 | 24;
export type RecurringStatus = "active" | "paused" | "ended";

export interface RecurringRule {
  id: string;
  name: string;
  tx_type: "income" | "expense";
  amount: number;
  account_id: string;
  category_id: string;
  day_of_month: number; // 1..31
  use_last_day_of_month: boolean;
  auto_post: boolean; // true = auto-post on due date, false = ask to confirm
  status: RecurringStatus;
  start_month: string; // YYYY-MM
  end_month?: string | null; // YYYY-MM optional auto-stop
  skipped_months: string[]; // YYYY-MM[]
  posted_months: string[]; // YYYY-MM[]
  note?: string;
  created_at: string;
}

export interface Account {
  id: string;
  name: string;
  institution?: string;
  account_type: AccountType;
  currency: string;
  opening_balance: number;
  credit_limit?: number | null;
  statement_day?: number | null;
  /** Latest synced market value for investment accounts (stored separately from book balance) */
  market_value?: number | null;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  category_group: CategoryGroup;
  monthly_budget_cap: number;
  icon: string;
  is_active: boolean;
}

export interface ExternalLoan {
  id: string;
  name: string;
  lender?: string;
  monthly_payment: number;
  total_months: number;
  starting_paid_months: number;
  billing_day: number;
  linked_category_id: string;
  is_active: boolean;
  created_at: string;
}

export interface Transaction {
  id: string;
  tx_date: string; // YYYY-MM-DD
  amount: number;
  tx_type: TxType;
  from_account_id?: string | null;
  to_account_id?: string | null;
  category_id?: string | null;
  external_loan_id?: string | null;

  // Credit Card Installment Fields
  tenure_months: TenureMonths;
  upfront_fee: number;
  monthly_fee: number;
  first_billing_month?: string | null; // YYYY-MM
  installment_status?: InstallmentStatus;

  // Metadata
  is_reimbursable: boolean;
  recurring_rule_id?: string | null;
  note?: string;
  created_at: string;
}

export interface InstallmentSchedule {
  id: string;
  transaction_id: string;
  account_id: string;
  installment_number: number;
  billing_month: string; // YYYY-MM
  principal_amount: number;
  fee_amount: number;
  total_due: number;
  is_cancelled: boolean;
  is_early_payoff_entry?: boolean;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date?: string | null; // YYYY-MM-DD
  linked_account_id?: string | null;
  created_at: string;
}

export interface MonthlySnapshot {
  id: string;
  snapshot_month: string; // YYYY-MM
  total_liquid_cash: number;
  invest_book_value: number;
  invest_market_value: number;
  valuation_adjustment: number;
  unpaid_cc_bill: number;
  remaining_cc_installments: number;
  remaining_external_loans: number;
  net_liquid_worth: number;
  is_closed: boolean;
  created_at: string;
}

export interface FinanceState {
  accounts: Account[];
  categories: Category[];
  externalLoans: ExternalLoan[];
  transactions: Transaction[];
  installmentSchedules: InstallmentSchedule[];
  savingsGoals: SavingsGoal[];
  monthlySnapshots: MonthlySnapshot[];
  recurringRules: RecurringRule[];
}
