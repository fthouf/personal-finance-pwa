import { Category, FinanceState, Transaction } from "@/types/finance";
import { buildInstallmentSchedules } from "./finance-engine";

export const DEFAULT_CATEGORIES: Category[] = [
  // Income
  {
    id: "11111111-1111-4111-8111-000000000001",
    name: "Salary",
    category_group: "income",
    monthly_budget_cap: 0,
    icon: "Briefcase",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000002",
    name: "Freelance & Side Income",
    category_group: "income",
    monthly_budget_cap: 0,
    icon: "Laptop",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000003",
    name: "Bonus",
    category_group: "income",
    monthly_budget_cap: 0,
    icon: "Award",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000004",
    name: "Passive Income",
    category_group: "income",
    monthly_budget_cap: 0,
    icon: "TrendingUp",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000005",
    name: "Refunds",
    category_group: "income",
    monthly_budget_cap: 0,
    icon: "RotateCcw",
    is_active: true,
  },

  // Needs
  {
    id: "11111111-1111-4111-8111-000000000006",
    name: "Housing & Rent",
    category_group: "need",
    monthly_budget_cap: 0,
    icon: "Home",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000007",
    name: "Groceries",
    category_group: "need",
    monthly_budget_cap: 0,
    icon: "ShoppingBasket",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000008",
    name: "Utilities & Internet",
    category_group: "need",
    monthly_budget_cap: 0,
    icon: "Zap",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000009",
    name: "Transport",
    category_group: "need",
    monthly_budget_cap: 0,
    icon: "Car",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000010",
    name: "Health & Insurance",
    category_group: "need",
    monthly_budget_cap: 0,
    icon: "ShieldCheck",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000011",
    name: "Debt & Installments",
    category_group: "need",
    monthly_budget_cap: 7_321_000,
    icon: "Landmark",
    is_active: true,
  },

  // Wants
  {
    id: "11111111-1111-4111-8111-000000000012",
    name: "Dining & Coffee",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "Coffee",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000013",
    name: "Shopping",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "ShoppingBag",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000014",
    name: "Entertainment",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "Film",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000015",
    name: "Travel",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "Plane",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000016",
    name: "Subscriptions",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "Repeat",
    is_active: true,
  },
  {
    id: "11111111-1111-4111-8111-000000000017",
    name: "Admin & Bank Fees",
    category_group: "want",
    monthly_budget_cap: 0,
    icon: "Receipt",
    is_active: true,
  },
];

export function createInitialSeedState(): FinanceState {
  const accounts = [
    // Liquid
    {
      id: "22222222-2222-4222-8222-000000000001",
      name: "BCA Tahapan",
      institution: "Bank Central Asia",
      account_type: "liquid" as const,
      currency: "IDR",
      opening_balance: 317_612_650,
      is_active: true,
      created_at: "2026-11-28T00:00:00Z",
    },

    // Credit Card
    {
      id: "22222222-2222-4222-8222-000000000002",
      name: "BCA Krisflyer Visa Signature",
      institution: "BCA Card Center",
      account_type: "credit" as const,
      currency: "IDR",
      opening_balance: 0,
      credit_limit: 30_000_000,
      statement_day: 5,
      is_active: true,
      created_at: "2026-11-28T00:00:00Z",
    },

    // Investment
    {
      id: "22222222-2222-4222-8222-000000000003",
      name: "Sinarmas Sekuritas",
      institution: "Sinarmas Sekuritas",
      account_type: "investment" as const,
      currency: "IDR",
      opening_balance: 0,
      market_value: 0,
      is_active: true,
      created_at: "2026-11-28T00:00:00Z",
    },
  ];

  const externalLoans = [
    {
      id: "33333333-3333-4333-8333-000000000001",
      name: "External Loan",
      monthly_payment: 7_321_000,
      total_months: 24,
      starting_paid_months: 8,
      billing_day: 11,
      linked_category_id: "11111111-1111-4111-8111-000000000011",
      is_active: true,
      created_at: "2026-11-28T00:00:00Z",
    },
  ];

  const transactions: Transaction[] = [
    {
      id: "44444444-4444-4444-8444-000000000001",
      tx_date: "2026-11-28",
      amount: 13_200_000,
      tx_type: "expense",
      from_account_id: "22222222-2222-4222-8222-000000000002",
      category_id: "11111111-1111-4111-8111-000000000013",
      tenure_months: 1,
      upfront_fee: 0,
      monthly_fee: 0,
      is_reimbursable: false,
      note: "November Credit Card Usage (BCA Krisflyer)",
      created_at: "2026-11-28T12:00:00Z",
    },
  ];

  const installmentSchedules = transactions.flatMap((tx) =>
    buildInstallmentSchedules(tx)
  );

  return {
    accounts,
    categories: DEFAULT_CATEGORIES,
    externalLoans,
    transactions,
    installmentSchedules,
    savingsGoals: [],
    monthlySnapshots: [],
    recurringRules: [],
  };
}
