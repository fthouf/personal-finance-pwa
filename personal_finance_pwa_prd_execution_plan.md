# Product Requirements Document (PRD) & Technical Execution Plan

## Personal Finance Monitoring PWA (Liquid & Digital Assets)

---

## 1. Product Overview & Non-Negotiable Accounting Rules

### 1.1 Purpose

Build a mobile-first **Personal Finance Progressive Web App (PWA)** for an individual user to log real-life payments from a phone in under 15 seconds, separate immediate cash outflows from unpaid credit card bills, automatically manage multi-month credit card installments and ongoing external loans, monitor savings goals, and track liquid net worth—while learning the standard modern web development workflow (**GitHub + Supabase + Vercel**).

### 1.2 Asset Scope

* **In Scope (Monthly Tracking):** Liquid cash (bank accounts, e-wallets, physical cash), digital/financial investments (stocks, mutual funds, crypto, bonds), unpaid credit card balances, and remaining loan/installment obligations.
* **Out of Scope (Monthly Tracking):** Depreciating physical assets (e.g., personal vehicles). Paid loan installments are **never** converted into asset equity. Real assets may only appear in an optional, separate annual box valued at conservative estimated resale price.

### 1.3 Core System Invariants (Do Not Violate)

1. **Calendar-Month Alignment:** All monthly cashflow, budgets, and snapshots run from the 1st to the last day of each calendar month, independent of credit card statement cut-off dates.
2. **Zero Double-Counting:** Internal transfers (e-wallet top-ups, credit card bill payments, bank-to-investment deposits, and investment-to-bank withdrawals) **must** be logged as `transfer` and excluded from `Income` and `Expense` totals.
3. **Accrual on Purchase Date:** Credit card expenses are recognized on the purchase date (not the bill payment date). If converted to installments, they are recognized proportionally across the active billing months.
4. **No Principal/Interest Split on External Loans:** Ongoing fixed-tenure loans (e.g., a 24-month car loan starting at month 9/24) are logged as a single monthly `expense` under `Needs -> Debt & Installments`.
5. **Valuation Isolation:** Investment market gains and losses are recorded once per month via a **Monthly Market-Value Sync** (`valuation_adjustment`) exclusively in Net Worth—never inside Monthly Cashflow.

---

## 2. Locked Tech Stack & Cloud Architecture

| Layer | Technology | Role in Your Workflow | Cost |
| :--- | :--- | :--- | :--- |
| **Frontend & Backend** | Next.js 15 (App Router, TypeScript, Server Actions) | Single codebase for mobile-first UI and secure server logic. | $0 |
| **UI & Charts** | Tailwind CSS + `shadcn/ui` + `lucide-react` + `recharts` | Clean mobile-first components and cashflow/net-worth charts. | $0 |
| **Forms & Validation** | `react-hook-form` + `zod` | Fast 15-second entry forms with strict input validation. | $0 |
| **PWA Layer** | `app/manifest.ts` + `@serwist/next` | Enables "Add to Home Screen" full-screen app experience on iOS/Android. | $0 |
| **Database & Auth** | **Supabase** (PostgreSQL + Row Level Security + Auth) | Cloud database & single-user login so phone and laptop stay synced in real time. | $0 (Free Tier) |
| **Version Control** | **GitHub** (Private Repository) | Stores your code history and triggers automatic deployments on every push. | $0 |
| **Hosting & CI/CD** | **Vercel** | Builds your GitHub repo into a live HTTPS URL (`your-app.vercel.app`) automatically. | $0 (Hobby Tier) |

---

## 3. Functional Requirements & Calculation Logic

### 3.1 Accounts & Categories

* **Account Types (`account_type`):**
  * `liquid`: Bank checking/savings, e-wallets, physical cash.
  * `credit`: Credit cards, pay-later facilities (includes optional `credit_limit` and `statement_day`).
  * `investment`: Stock brokerage, mutual funds, crypto wallets, bonds.
* **Default Category Groups (`category_group`):**
  * `income`: Salary, Freelance/Side Income, Bonus, Passive Income (Dividends/Interest), Refunds.
  * `need`: Housing/Rent, Groceries, Utilities & Internet, Transport, Health/Insurance, **Debt & Installments**.
  * `want`: Dining & Coffee, Entertainment, Shopping, Travel, Subscriptions, Admin/Bank Fees.

### 3.2 Ongoing-Month Payment Split & True Available Cash

Every expense is linked to an account. For any selected calendar month $M$:

* **Cash Outflow (Paid Now):** Sum of all `expense` transactions in month $M$ where `account_type = 'liquid'`.
* **Credit Accrued (Unpaid):** Sum of:
  1. All `expense` transactions in month $M$ where `account_type = 'credit'` and `tenure_months = 1`.
  2. All `installment_schedules` rows due in month $M$ (including any upfront conversion fee in Month 1 and monthly flat interest).
* **Total Monthly Expenses:**
  $$\text{Total Monthly Expenses} = \text{Cash Outflow (Paid Now)} + \text{Credit Accrued (Unpaid)}$$
* **True Available Cash:**
  $$\text{True Available Cash} = \text{Total Liquid Cash} - \text{Unpaid Credit Card Bill (Due Now)}$$

### 3.3 Credit Card Installment Conversion Engine

When logging or editing an `expense` on a `credit` account, the form exposes:

* `tenure_months` (Dropdown): `1` (`Full 1x`, default), `3`, `6`, `12`, `18`, `24`.
* `upfront_fee` (Number, default `0`): Added only to Installment Month 1.
* `monthly_fee` (Number, default `0`): Flat monthly interest/admin fee added to every installment slice.
* `first_billing_month` (YYYY-MM, defaults to transaction month; editable for post-cutoff conversions).
* `installment_status`: `active`, `completed`, `early_payoff`.

**Auto-Adjustment Workflow (Server Action):**

1. **When `tenure_months` changes from `1` to $N$ (where $N > 1$):**
   * Delete any existing unpaid `installment_schedules` for that `transaction_id`.
   * Compute base monthly principal: $P = \text{round}(\text{amount} / N, 2)$ (adjust final month by rounding remainder so $\sum P_i = \text{amount}$).
   * Generate $N$ rows in `installment_schedules` starting from `first_billing_month`:
     * Month 1 total due: $P_1 + \text{upfront\_fee} + \text{monthly\_fee}$.
     * Months $2 \dots N$ total due: $P_i + \text{monthly\_fee}$.
   * **Immediate Dashboard Impact:** Current month expense and Unpaid CC Bill drop from full `amount` to Month 1 due; remaining $(N - 1)$ principal moves to **Remaining CC Installment Liabilities**; future $(N - 1)$ months populate the Cashflow Forecast.
   * **Available Credit Limit:** Deducts the full unpaid principal across all active schedules until bills are paid.
2. **When `tenure_months` reverts from $N$ back to `1`:**
   * Delete all `installment_schedules` for that `transaction_id`; full `amount` returns to the transaction's month.
3. **When `installment_status` is set to `early_payoff` in month $M$:**
   * Sum all remaining unpaid principal for billing months $> M$, add it to month $M$'s CC bill (plus any early payoff penalty fee if entered), and zero out/cancel all future schedule rows.

### 3.4 External Ongoing Loan Tracker (e.g., 9/24 Car Loan)

* Tracks fixed external loans separately from credit card bills.
* Fields: `name`, `monthly_payment`, `total_months` (e.g., `24`), `starting_paid_months` (e.g., `9`), `billing_day`, `linked_category_id` (`Debt & Installments`).
* **Dynamic Calculations:**
  * $\text{Paid Months} = \text{starting\_paid\_months} + \text{count(linked expense transactions)}$
  * $\text{Remaining Months} = \max(0, \text{total\_months} - \text{Paid Months})$
  * $\text{Remaining Obligation} = \text{Remaining Months} \times \text{monthly\_payment}$
* One-click **"Log Monthly Payment"** button creates the `liquid` expense transaction, links it to the loan, increments `Paid Months` (e.g., `9/24` to `10/24`), and reduces `Remaining Obligation`.

### 3.5 Investments & Capital Allocation

* **Bank $\to$ Investment Deposit:** Logged as `transfer` (`from_account: liquid`, `to_account: investment`).
* **Investment $\to$ Bank Withdrawal:** Logged as `transfer` (`from_account: investment`, `to_account: liquid`).
* **Transfer/Admin Fees:** Logged as a separate `expense` under `Admin/Bank Fees`.
* **Dividends/Interest:** Logged as `income` under `Passive Income`.
* **Capital Allocation Strip (Monthly Dashboard):**
  * $$\text{Monthly Net Cashflow} = \text{Total Income} - \text{Total Monthly Expenses}$$
  * $$\text{Savings Rate} = \frac{\text{Monthly Net Cashflow}}{\text{Total Income}} \times 100\%$$
  * $$\text{Net Invested} = \sum \text{Transfers}(\text{Liquid} \to \text{Investment}) - \sum \text{Transfers}(\text{Investment} \to \text{Liquid})$$
  * $$\text{Unallocated Cash Change} = \text{Monthly Net Cashflow} - \text{Net Invested}$$

### 3.6 Monthly Market-Value Sync & Two-Layer Net Worth

* Once per month (Month-End Review), the user enters the current market value of each `investment` account.
* The system calculates:
  $$\text{Valuation Adjustment} = \text{Current Market Value} - \text{Investment Book Balance}$$
* **Monthly Net Worth Formula:**
  * $\text{Total Liquid \& Digital Assets} = \text{Total Liquid Cash} + \text{Current Investment Market Value}$
  * $\text{Total Liabilities} = \text{Unpaid CC Bill (Due Now)} + \text{Remaining CC Installments} + \text{Remaining External Loan Obligations}$
  * $$\text{Net Liquid Position} = \text{Total Liquid \& Digital Assets} - \text{Total Liabilities}$$

---

## 4. Database Schema (PostgreSQL / Supabase DDL)

Run this script inside **Supabase Dashboard -> SQL Editor -> New Query**:

```sql
-- Enums
CREATE TYPE account_type_enum AS ENUM ('liquid', 'credit', 'investment');
CREATE TYPE category_group_enum AS ENUM ('income', 'need', 'want');
CREATE TYPE tx_type_enum AS ENUM ('income', 'expense', 'transfer');
CREATE TYPE installment_status_enum AS ENUM ('active', 'completed', 'early_payoff');

-- 1. Accounts
CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  account_type account_type_enum NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  opening_balance NUMERIC(15, 2) NOT NULL DEFAULT 0,
  credit_limit NUMERIC(15, 2), -- Nullable, used for 'credit' accounts
  statement_day INT CHECK (statement_day BETWEEN 1 AND 31),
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

-- 3. External Ongoing Loans (e.g., 9/24 Car Loan)
CREATE TABLE external_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  monthly_payment NUMERIC(15, 2) NOT NULL,
  total_months INT NOT NULL CHECK (total_months > 0),
  starting_paid_months INT NOT NULL DEFAULT 0 CHECK (starting_paid_months >= 0),
  billing_day INT CHECK (billing_day BETWEEN 1 AND 31),
  linked_category_id UUID REFERENCES categories(id),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Transactions (Core Ledger)
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tx_date DATE NOT NULL DEFAULT CURRENT_DATE,
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  tx_type tx_type_enum NOT NULL,
  from_account_id UUID REFERENCES accounts(id), -- Required for expense & transfer
  to_account_id UUID REFERENCES accounts(id),   -- Required for income & transfer
  category_id UUID REFERENCES categories(id),   -- Required for income & expense
  external_loan_id UUID REFERENCES external_loans(id), -- Optional link for loan payments
  
  -- Credit Card Installment Fields (only when from_account is 'credit')
  tenure_months INT NOT NULL DEFAULT 1 CHECK (tenure_months IN (1, 3, 6, 12, 18, 24)),
  upfront_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
  monthly_fee NUMERIC(15, 2) NOT NULL DEFAULT 0,
  first_billing_month TEXT, -- Format 'YYYY-MM'
  installment_status installment_status_enum DEFAULT 'active',
  
  -- Metadata
  is_reimbursable BOOLEAN NOT NULL DEFAULT FALSE,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Auto-Generated Credit Card Installment Schedules
CREATE TABLE installment_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  account_id UUID NOT NULL REFERENCES accounts(id),
  installment_number INT NOT NULL,
  billing_month TEXT NOT NULL, -- Format 'YYYY-MM'
  principal_amount NUMERIC(15, 2) NOT NULL,
  fee_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  total_due NUMERIC(15, 2) GENERATED ALWAYS AS (principal_amount + fee_amount) STORED,
  is_cancelled BOOLEAN NOT NULL DEFAULT FALSE
);

-- 6. Savings Goals (Sinking Funds)
CREATE TABLE savings_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount NUMERIC(15, 2) NOT NULL,
  current_amount NUMERIC(15, 2) NOT NULL DEFAULT 0,
  target_date DATE,
  linked_account_id UUID REFERENCES accounts(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Monthly Snapshots & Investment Market-Value Sync
CREATE TABLE monthly_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_month TEXT NOT NULL, -- Format 'YYYY-MM'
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
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE installment_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_snapshots ENABLE ROW LEVEL SECURITY;

-- Single-User Owner Policies (Only your logged-in account can read/write your rows)
CREATE POLICY "Owner full access" ON accounts FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON categories FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON external_loans FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON transactions FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON installment_schedules FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON savings_goals FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner full access" ON monthly_snapshots FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
```

---

## 5. UI/UX Architecture & PWA Experience

### 5.1 Navigation & Layout

* **Mobile-First PWA Shell:** Sticky bottom navigation bar on mobile (`Home`, `Ledger`, `+ Add`, `Installments`, `Wealth`), collapsing to a clean left sidebar on desktop.
* **15-Second Quick-Add Drawer (`+` FAB):**
  * Accessible from every screen.
  * Segmented tabs: `Expense` (default) | `Income` | `Transfer`.
  * Numeric keypad-friendly `Amount` input at top.
  * Quick-select `Account` and `Category` chips.
  * **Conditional UI:** When a `Credit` account is selected, smoothly reveal the **Installment Plan** accordion (`Full 1x` default, dropdown for `3/6/12/18/24 Mo`, `Upfront Fee`, `Monthly Fee`, `First Billing Month`).

### 5.2 Core Pages

1. **Login (`/login`):** Clean single-user email + password form powered by Supabase Auth. Disable public self-signup in Supabase dashboard once your personal account is created.
2. **Dashboard (`/`):**
   * Month switcher (`< Nov 2026 >`).
   * Hero KPI Strip: **True Available Cash**, **Monthly Net Cashflow**, **Savings Rate (%)**, and **Net Liquid Worth**.
   * **Ongoing Month Expense Split Card:** Visual bar comparing *Paid Now (Liquid)* vs. *Unpaid Credit Card Accrued*.
   * **Capital Allocation Strip:** `Net Invested This Month` & `Unallocated Cash Change`.
   * **Budget vs. Actual List:** Category progress bars with amber warning at 80% and red alert at 100%.
3. **Ledger (`/transactions`):**
   * Searchable, filterable transaction feed (by Account, Category, Type, Reimbursable tag).
   * Inline edit drawer allowing instant post-purchase conversion of any Credit Card charge from `1x` to `N Months` or triggering `Early Payoff`.
4. **Installments & Loans (`/obligations`):**
   * **External Loans Section:** Progress cards (e.g., `Car Loan: 9 / 24 Months`, `15 Months Left`, `Remaining Obligation`) with a 1-click **"Pay This Month"** button.
   * **Active Credit Card Installments Section:** List of active converted CC purchases with progress badges (`2/6`) and early payoff controls.
   * **6-Month Cashflow Forecast Chart:** Stacked bar chart projecting upcoming fixed loan payments + CC installment slices.
5. **Savings & Net Worth (`/wealth`):**
   * **Account Balances Grid:** Grouped by `Liquid`, `Credit` (showing Unpaid Bill & Available Credit Limit), and `Investment`.
   * **Savings Goals (Sinking Funds):** Progress cards with target dates and required monthly savings.
   * **Month-End Sync & Close Modal:** Single-screen form to input current Investment Market Values, auto-calculate `Valuation Adjustment`, and lock the `monthly_snapshots` record.
   * **6-Month Net Worth Trend Line Chart.**
6. **Settings (`/settings`):**
   * Manage Accounts, Categories, Monthly Budget Caps, and CSV Data Export.

---

## 6. Beginner Web Dev & Deployment Workflow (GitHub + Supabase + Vercel)

### 6.1 Your Daily Build-to-Phone Loop

Every time you finish a milestone (or tweak a feature) in Antigravity, follow this exact 4-step loop:

1. **Build & Test Locally:** Ask Antigravity to build the milestone and run `npm run dev`. Verify it works at `http://localhost:3000`.
2. **Save & Push to GitHub:** Commit your changes and push to your private GitHub repository:
   ```bash
   git add .
   git commit -m "feat: complete milestone X"
   git push origin main
   ```
3. **Auto-Deploy via Vercel:** Vercel watches your `main` branch automatically. Within ~60 seconds of `git push`, your live HTTPS link updates with zero manual clicks.
4. **Verify on Your Phone:** Open the PWA icon on your phone's home screen and test the new feature live.

### 6.2 Security & Free-Tier Guardrails

* **Environment Variables (`.env.local`):** Store `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local` (never hardcode them in `.ts`/`.tsx` files). Confirm `.env.local` is listed in `.gitignore`.
* **Mirror Keys in Vercel:** Whenever you add a new key to `.env.local`, add the exact same key in **Vercel Dashboard -> Project -> Settings -> Environment Variables**.
* **Lock Down Auth:** After creating your own login user in Supabase (**Authentication -> Users -> Add User**), turn off public signups (**Authentication -> Providers -> Email -> Disable "Enable Sign Ups"**) so nobody else can register on your live URL.
* **Supabase 7-Day Inactivity Pause:** Free-tier Supabase projects pause after 7 consecutive days with zero queries. Logging expenses on your phone every few days keeps it awake automatically; if it ever pauses, click **Restore** in the Supabase dashboard (no data is lost).

---

## 7. Step-by-Step Execution Plan (For Antigravity)

Execute these milestones sequentially. **Ship to Vercel right after Milestone 1** so your phone PWA pipeline is live early, then push each subsequent milestone to your phone as you complete it.

### Milestone 0: Cloud Accounts & Pre-Flight Setup (Human — 15 Minutes)

* [ ] Create a free **GitHub** account (`github.com`) and create a new **Private** repository named `personal-finance-pwa` (leave it empty—no README/gitignore).
* [ ] Create a free **Supabase** account (`supabase.com`) via **Continue with GitHub**:
  * [ ] Click **New Project** -> Name: `personal-finance` -> Region: **Southeast Asia (Singapore)** -> Save database password.
  * [ ] Open **SQL Editor**, paste the entire Section 4 DDL script, and click **Run**.
  * [ ] Open **Authentication -> Users -> Add User** and create your personal email + password.
  * [ ] Open **Project Settings -> API** and copy your **Project URL** and **`anon` / `publishable` key**.
* [ ] Create a free **Vercel** account (`vercel.com`) via **Continue with GitHub**.

### Milestone 1: Project Bootstrap, Auth & First Live Deployment

* [ ] Initialize Next.js 15 (App Router, TypeScript, Tailwind CSS) and install `shadcn/ui`, `lucide-react`, `recharts`, `zod`, `react-hook-form`, `@supabase/supabase-js`, `@supabase/ssr`.
* [ ] Create `.env.local` with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
* [ ] Configure PWA manifest (`app/manifest.ts`) with app icons, `display: "standalone"`, and theme colors.
* [ ] Build Supabase browser/server clients, auth middleware (redirect unauthenticated users to `/login`), and the `/login` page.
* [ ] Build a 1-click **"Seed Default Categories"** Server Action that populates the default `Income`, `Need` (including `Debt & Installments`), and `Want` (including `Admin/Bank Fees`) categories for the logged-in user if their `categories` table is empty.
* [ ] **Git & Vercel Checkpoint #1 (Go Live Early):**
  * [ ] Connect local folder to your private GitHub repo and push (`git push -u origin main`).
  * [ ] In Vercel, click **Add New -> Project**, import `personal-finance-pwa`, paste your 2 Supabase Environment Variables, and click **Deploy**.
  * [ ] Open your live `https://*.vercel.app` URL on your phone -> Log in -> Tap **Share -> Add to Home Screen** (iOS) or **Menu -> Install App** (Android).

### Milestone 2: Accounts, 15-Second Quick-Add & Core Ledger

* [ ] Build `/settings` CRUD for `accounts` (`liquid`, `credit`, `investment`) and `categories` (with monthly budget caps).
* [ ] Build the responsive PWA Shell (Mobile sticky bottom nav + Desktop sidebar + Floating `+` Quick-Add Drawer).
* [ ] Implement Server Actions for creating, editing, and deleting `transactions` (`income`, `expense`, `transfer`).
* [ ] Implement live account balance calculation helper (`opening_balance + inflows - outflows - transfers`).
* [ ] Build `/transactions` feed with filters (Account, Category, Type, Reimbursable) and edit drawer.
* [ ] **Verification:** Log a `liquid` expense, a `credit` expense (`1x`), a CC bill `transfer`, and a Bank-to-Investment `transfer`. Confirm zero double-counting in Income/Expense totals.
* [ ] **Git & Vercel Checkpoint #2:** Push to GitHub -> Test logging a real coffee/meal expense from your phone PWA.

### Milestone 3: Credit Card Installment Engine & External Loans

* [ ] Build `syncInstallmentSchedules(transactionId)` Server Action triggered whenever a `credit` expense is created or updated with `tenure_months > 1` (handles rounding remainder on the final slice, upfront fee on Month 1, and monthly fee on all slices).
* [ ] Build `triggerEarlyPayoff(transactionId, payoffMonth, penaltyFee)` Server Action.
* [ ] Build the `/obligations` page with External Loan CRUD (supporting mid-tenure start like `9/24`) and the 1-click **"Log Monthly Payment"** button.
* [ ] Build the 6-Month Obligations Forecast stacked bar chart combining `external_loans` and `installment_schedules`.
* [ ] **Verification:** Create a `6,000` CC expense as `1x`, then edit it to `6 Months` with a `50` upfront fee. Verify Month 1 shows `1,050`, Months 2–6 show `1,000`, and Remaining CC Installments shows `5,000`.
* [ ] **Git & Vercel Checkpoint #3:** Push to GitHub -> Verify your real 9/24 loan card on your phone.

### Milestone 4: Monthly Cashflow Dashboard & Capital Allocation

* [ ] Build the `/` Dashboard page with month switcher (`YYYY-MM`).
* [ ] Implement dashboard queries for:
  * Cash Outflow (Paid Now) vs. Credit Accrued (Unpaid).
  * **True Available Cash** (`Total Liquid - Unpaid CC Bill Due Now`).
  * Monthly Net Cashflow & Savings Rate (%).
  * Capital Allocation Strip (`Net Invested` & `Unallocated Cash Change`).
  * Budget vs. Actual category progress bars (80% amber, 100% red).
* [ ] **Verification:** Confirm that transferring cash from Bank to Investment updates `Net Invested` and reduces `Liquid Cash` without changing `Monthly Expenses` or `Savings Rate`.
* [ ] **Git & Vercel Checkpoint #4:** Push to GitHub -> Verify live Dashboard KPIs on mobile screen width.

### Milestone 5: Savings Goals, Market-Value Sync & Net Worth

* [ ] Build `/wealth` page with Account Balances Grid (grouped by `Liquid`, `Credit` with remaining credit limit, and `Investment`) and Savings Goals CRUD.
* [ ] Build the **Month-End Market-Value Sync** modal that computes `valuation_adjustment` (`Market Value - Book Value`) and saves a record into `monthly_snapshots`.
* [ ] Add the 6-month Net Liquid Worth trend chart (`recharts`) and CSV export utility for transactions and snapshots.
* [ ] **Verification:** Run a full month-end sync with an investment gain and confirm `Net Liquid Worth` updates while `Monthly Cashflow` remains unchanged.
* [ ] **Git & Vercel Checkpoint #5 (v1.0 Launch):** Push to GitHub -> Run your first real month-end snapshot on your phone.

---

## 8. Appendix: Ready-to-Use Antigravity Prompts

Once you finish **Milestone 0** (creating your GitHub, Supabase, and Vercel accounts), upload this file (`personal_finance_pwa_prd.md`) into Antigravity and paste these prompts one milestone at a time:

**Starter Prompt (Milestone 1):**
> "Read `personal_finance_pwa_prd.md` carefully. I have already created my Supabase project, run the Section 4 SQL schema, and created my login user. Let's execute **Milestone 1 only**: bootstrap the Next.js 15 TypeScript app with Tailwind, shadcn/ui, Supabase Auth (`@supabase/ssr`), RLS-compatible server/browser clients, `/login` page, PWA manifest (`app/manifest.ts`), and the default category seeder. Create a `.env.local.example` file and tell me where to paste my Supabase URL and Anon Key. Do not start Milestone 2 until I confirm login works locally."

**Follow-Up Prompt (Milestones 2 to 5):**
> "Milestone [X-1] is verified and deployed to Vercel. Now execute **Milestone [X]** from `personal_finance_pwa_prd.md`, strictly following the Core System Invariants in Section 1.3 and the database schema in Section 4. When finished, walk me through how to run the Verification check locally and give me the exact `git` commands to push to GitHub."