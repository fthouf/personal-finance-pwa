-- Run this entire script inside Supabase Dashboard -> SQL Editor -> New Query

-- Enums
CREATE TYPE account_type_enum AS ENUM ('liquid', 'credit', 'investment');
CREATE TYPE category_group_enum AS ENUM ('income', 'need', 'want');
CREATE TYPE tx_type_enum AS ENUM ('income', 'expense', 'transfer');
CREATE TYPE installment_status_enum AS ENUM ('active', 'completed', 'early_payoff');
CREATE TYPE recurring_status_enum AS ENUM ('active', 'paused', 'ended');

-- 1. Accounts
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  institution TEXT,
  account_type account_type_enum NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  opening_balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
  credit_limit NUMERIC(15, 2),
  statement_day INT CHECK (statement_day BETWEEN 1 AND 31),
  market_value NUMERIC(15, 2),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categories
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category_group category_group_enum NOT NULL,
  monthly_budget_cap NUMERIC(15, 2) DEFAULT 0,
  icon TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. External Ongoing Loans
CREATE TABLE external_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  lender TEXT,
  monthly_payment NUMERIC(15, 2) NOT NULL,
  total_months INT NOT NULL CHECK (total_months > 0),
  starting_paid_months INT NOT NULL DEFAULT 0 CHECK (starting_paid_months >= 0),
  billing_day INT CHECK (billing_day BETWEEN 1 AND 31),
  linked_category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Recurring Rules (Fixed Salary & Monthly Automation)
CREATE TABLE recurring_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tx_type tx_type_enum NOT NULL CHECK (tx_type IN ('income', 'expense')),
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  day_of_month INT NOT NULL DEFAULT 1 CHECK (day_of_month BETWEEN 1 AND 31),
  use_last_day_of_month BOOLEAN NOT NULL DEFAULT FALSE,
  auto_post BOOLEAN NOT NULL DEFAULT TRUE,
  status recurring_status_enum NOT NULL DEFAULT 'active',
  start_month TEXT NOT NULL,
  end_month TEXT,
  skipped_months TEXT[] NOT NULL DEFAULT '{}',
  posted_months TEXT[] NOT NULL DEFAULT '{}',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Transactions (Core Ledger)
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  tx_type tx_type_enum NOT NULL,
  from_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  to_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  external_loan_id UUID REFERENCES external_loans(id) ON DELETE SET NULL,
  recurring_rule_id UUID REFERENCES recurring_rules(id) ON DELETE SET NULL,

  -- Credit Card Installment Fields
  tenure_months INT NOT NULL DEFAULT 1 CHECK (tenure_months IN (1, 3, 6, 12, 18, 24)),
  upfront_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
  monthly_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
  first_billing_month TEXT,
  installment_status installment_status_enum DEFAULT 'active',

  -- Metadata
  is_reimbursable BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Auto-Generated Credit Card Installment Schedules
CREATE TABLE installment_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  installment_number INT NOT NULL,
  billing_month TEXT NOT NULL,
  principal_amount NUMERIC(15, 2) NOT NULL,
  fee_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  total_due NUMERIC(15, 2) GENERATED ALWAYS AS (principal_amount + fee_amount) STORED,
  is_cancelled BOOLEAN NOT NULL DEFAULT FALSE,
  is_early_payoff_entry BOOLEAN NOT NULL DEFAULT FALSE
);

-- 7. Savings Goals (Sinking Funds)
CREATE TABLE savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount NUMERIC(15, 2) NOT NULL,
  current_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  target_date DATE,
  linked_account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Monthly Snapshots & Investment Market-Value Sync
CREATE TABLE monthly_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_month TEXT NOT NULL,
  total_liquid_cash NUMERIC(15, 2) NOT NULL,
  invest_book_value NUMERIC(15, 2) NOT NULL,
  invest_market_value NUMERIC(15, 2) NOT NULL,
  valuation_adjustment NUMERIC(15, 2) GENERATED ALWAYS AS (invest_market_value - invest_book_value) STORED,
  unpaid_cc_bill NUMERIC(15, 2) NOT NULL,
  remaining_cc_installments NUMERIC(15, 2) NOT NULL,
  remaining_external_loans NUMERIC(15, 2) NOT NULL,
  net_liquid_worth NUMERIC(15, 2) NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, snapshot_month)
);

-- Indexes
CREATE INDEX idx_tx_user_date ON transactions(user_id, tx_date DESC);
CREATE INDEX idx_inst_user_month ON installment_schedules(user_id, billing_month);

-- Enable Row Level Security (RLS) on All Tables
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE external_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE recurring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE installment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_snapshots ENABLE ROW LEVEL SECURITY;

-- Single-User Owner Policies
CREATE POLICY "Owner full access" ON accounts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON external_loans FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON recurring_rules FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON transactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON installment_schedules FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON savings_goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON monthly_snapshots FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Grant table privileges to authenticated role (RLS policies enforce owner-only row access)
GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
