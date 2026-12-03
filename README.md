# SpendSense-AI — Smart Personal Finance Management Platform

SpendSense-AI is a full-stack personal finance management web application powered by **React**, **TypeScript**, **Tailwind CSS**, **Recharts**, and **Supabase** (Authentication, PostgreSQL with Row Level Security, and Realtime subscriptions).

## Features

- **Supabase Authentication**: User registration, email/password sign-in, password reset via email recovery, persistent refresh-token sessions, and protected routes.
- **Financial Dashboard**: Live totals calculated directly from PostgreSQL records (Total Income, Total Expenses, Available Balance, Total Savings, Monthly Spending, Remaining Budget) alongside 4 interactive Recharts visualizations.
- **Transaction Management**: Add, edit, and delete income/expense transactions with search, category/type/date-range filters, sorting, and CSV export.
- **Monthly Budget Management**: Category spending caps per `YYYY-MM` month with duplicate prevention, live progress bars, and explicit `Normal` (<80%), `Warning` (80%–100%), and `Exceeded` (>100%) indicators.
- **Financial Analytics**: Date presets (`This week`, `This month`, `Last month`, `Last 3 months`, `Last 6 months`, `Custom`), highest/lowest spending categories, month-over-month comparisons, cashflow trends, and budget performance.
- **Real-Time Sync**: Supabase Realtime `postgres_changes` subscriptions keep dashboards, budgets, and analytics synchronized across tabs and devices without full page reloads.

---

## Connecting to Your Existing Supabase Project

### 1. Obtain Your Supabase Credentials
1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Navigate to **Project Settings → API**.
3. Copy:
   - **Project URL** (e.g., `https://xxxxxxxxxxxx.supabase.co`)
   - **Publishable / Anon Public Key** (never use the `service_role` secret key in frontend code).

### 2. Configure Environment Variables
Copy `.env.example` to `.env` for local development (or set them in your hosting environment / Secrets panel):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

> **Note:** `vite.config.ts` enables both `VITE_` and `NEXT_PUBLIC_` prefixes, so `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` also work automatically.

### 3. Verify Database Schema, RLS, and Realtime (Non-Destructive)
SpendSense-AI uses your existing `public.transactions` and `public.budgets` tables and preserves all existing data:

- `public.transactions`: `id`, `user_id`, `title`, `amount`, `kind`, `category`, `date`, `note`, `created_at`
- `public.budgets`: `id`, `user_id`, `category`, `monthly_limit`, `month` (`YYYY-MM`), `created_at`

To ensure Row Level Security (`auth.uid() = user_id`), the duplicate-budget unique index, the optional `public.profiles` table, and Realtime publication are active without modifying existing records, run `supabase/schema.sql` in **Supabase Dashboard → SQL Editor**.

### 4. Configure Auth Redirect URLs
In **Supabase Dashboard → Authentication → URL Configuration**, add your local and production URLs to **Redirect URLs**:
- `http://localhost:3000/**`
- `https://your-vercel-domain.vercel.app/**`

---

## Local Development

```bash
npm install
npm run dev
```

The app runs on `http://localhost:3000`.

---

## Deploying to Vercel

1. Push this repository to GitHub (`.env` is gitignored; never commit real keys).
2. Import the repository in **Vercel → Add New Project**.
3. Framework Preset: **Vite** (`npm run build`, output directory: `dist`).
4. Add Environment Variables in Vercel **Project Settings → Environment Variables**:
   - `VITE_SUPABASE_URL` (or `NEXT_PUBLIC_SUPABASE_URL`)
   - `VITE_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
5. `vercel.json` is included so client-side routes (`/dashboard`, `/transactions`, `/budgets`, `/analytics`, `/settings`) resolve cleanly on refresh.
