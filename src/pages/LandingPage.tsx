import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Lock,
  PieChart,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user } = useAuth();
  const [heroImageError, setHeroImageError] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones — Wordmark | 4 nav links | 1 primary CTA */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            SpendSense-AI
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#capabilities"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#workflow"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Workflow
            </a>
            <a
              href="#security"
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              Security
            </a>
            <Link
              to={user ? '/dashboard' : '/login'}
              className="hover:text-slate-950 transition-colors whitespace-nowrap shrink-0"
            >
              {user ? 'Dashboard' : 'Sign In'}
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
            >
              <span>{user ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-emerald-700 mb-4">
                Personal Finance &amp; Cloud Ledger
              </p>

              <h1
                className="font-display font-bold tracking-tight text-slate-950 leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Track every transaction, budget, and savings trend in real time.
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-slate-600">
                SpendSense-AI gives you a private, cloud-backed personal finance
                workspace. Record income and expenses, enforce category spending
                limits, and inspect live analytics synced across every device.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={user ? '/dashboard' : '/register'}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <span>{user ? 'Go to Workspace' : 'Create Free Account'}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                {!user && (
                  <Link
                    to="/login"
                    className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign in to existing account
                  </Link>
                )}
              </div>

              <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-3 gap-6 max-w-lg">
                <div>
                  <p className="font-display text-lg font-bold text-slate-950">
                    PostgreSQL
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Persistent cloud storage
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-slate-950">
                    Realtime
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Instant multi-tab sync
                  </p>
                </div>
                <div>
                  <p className="font-display text-lg font-bold text-slate-950">
                    Row-Level
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Isolated user records
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 flex">
              <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 min-h-[300px] lg:min-h-[460px]">
                {!heroImageError ? (
                  <img
                    src="/src/assets/images/hero_finance_workspace_1796314981787.jpg"
                    alt="Minimalist financial ledger notebook and aluminum pen on a dark navy desk mat"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImageError(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 p-10 text-center text-white">
                    <BarChart3 className="h-12 w-12 text-emerald-400 mb-4" />
                    <p className="font-display text-xl font-semibold">
                      SpendSense-AI Workspace
                    </p>
                    <p className="mt-2 text-sm text-slate-300 max-w-sm">
                      Real-time personal ledger, monthly budgets, and category analytics.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section
          id="capabilities"
          className="border-t border-slate-200 bg-white py-16 lg:py-24"
        >
          <div className="mx-auto max-w-7xl px-6">
            <div className="max-w-2xl mb-12">
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950"
                style={{ textWrap: 'balance' }}
              >
                Built for accurate personal bookkeeping and daily budget control.
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Every figure on your dashboard is calculated directly from your
                authenticated database transactions and category limits.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="md:col-span-7 rounded-2xl border border-slate-200 bg-slate-50/70 p-8">
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono text-xs font-medium text-slate-500">
                    01. Transaction Ledger
                  </span>
                  <RefreshCw className="h-5 w-5 text-blue-700" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Structured Income &amp; Expense Tracking
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600 max-w-xl">
                  Record income streams and daily expenses with validated amounts,
                  categorized tags, dates, and optional notes. Search, filter by date
                  range or category, sort columns, and export CSV ledgers anytime.
                </p>
              </div>

              <div className="md:col-span-5 rounded-2xl border border-slate-200 bg-white p-8">
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono text-xs font-medium text-slate-500">
                    02. Budget Guardrails
                  </span>
                  <PieChart className="h-5 w-5 text-emerald-700" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Monthly Category Limits
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Set monthly limits per category and track live utilisation bars with
                  clear Normal, Warning, and Exceeded threshold indicators.
                </p>
              </div>

              <div className="md:col-span-5 rounded-2xl border border-slate-200 bg-white p-8">
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono text-xs font-medium text-slate-500">
                    03. Live Analytics
                  </span>
                  <BarChart3 className="h-5 w-5 text-slate-900" />
                </div>
                <h3 className="font-display text-xl font-bold text-slate-950">
                  Cashflow &amp; Savings Comparisons
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Compare month-over-month income vs. expenses, identify your highest
                  and lowest spending categories, and filter across custom date windows.
                </p>
              </div>

              <div
                id="security"
                className="md:col-span-7 rounded-2xl border border-slate-200 bg-slate-950 p-8 text-white"
              >
                <div className="flex items-center justify-between mb-6">
                  <span className="font-mono text-xs font-medium text-slate-400">
                    04. Private Workspace Isolation
                  </span>
                  <ShieldCheck className="h-5 w-5 text-emerald-400" />
                </div>
                <h3 className="font-display text-xl font-bold text-white">
                  PostgreSQL Row-Level Security by Account
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 max-w-xl">
                  Authentication sessions and database queries are strictly scoped to
                  your verified user ID. Every read, insert, update, and delete policy
                  enforces ownership at the database layer.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="mx-auto max-w-7xl px-6 py-16 lg:py-20">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            <div className="max-w-xl">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-500 mb-3">
                <Lock className="h-4 w-4 text-emerald-700" />
                <span>Authenticated Cloud Persistence</span>
              </div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950"
                style={{ textWrap: 'balance' }}
              >
                Start with a clean ledger and watch your financial picture take shape.
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                New accounts begin with zero fabricated records. Log your first income
                or expense entry and your charts, balances, and monthly budget bars
                update immediately.
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{user ? 'Open Dashboard' : 'Create Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
          <p className="font-display font-semibold text-slate-800">
            SpendSense-AI
          </p>
          <div className="flex items-center gap-6">
            <Link to="/login" className="hover:text-slate-900 transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900 transition-colors">
              Register
            </Link>
            <Link
              to="/forgot-password"
              className="hover:text-slate-900 transition-colors"
            >
              Reset Password
            </Link>
          </div>
          <p>&copy; {new Date().getFullYear()} SpendSense-AI</p>
        </div>
      </footer>
    </div>
  );
}
