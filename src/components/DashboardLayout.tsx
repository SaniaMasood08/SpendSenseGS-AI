import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Check,
  Copy,
  Database,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Plus,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import { SUPABASE_SCHEMA_SQL } from '../lib/setupSql';
import { SUPPORTED_CURRENCIES } from '../types/finance';
import { TransactionModal } from './TransactionModal';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
] as const;

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function DashboardLayout({
  title,
  subtitle,
  children,
}: DashboardLayoutProps) {
  const { profile, user, signOut, updateCurrency } = useAuth();
  const { refreshData, error, schemaMissing } = useFinance();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [updatingCurrency, setUpdatingCurrency] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SCHEMA_SQL);
      setCopiedSql(true);
      showToast('SQL script copied', 'success', 'Paste into Supabase SQL Editor and click Run.');
      window.setTimeout(() => setCopiedSql(false), 3000);
    } catch {
      showToast('Copy failed', 'error', 'Select and copy the SQL script manually.');
    }
  };

  const activeCurrency = profile?.currency || 'USD';

  const handleCurrencyChange = async (nextCurrency: string) => {
    if (nextCurrency === activeCurrency) return;
    setUpdatingCurrency(true);
    const { error: curErr } = await updateCurrency(nextCurrency);
    setUpdatingCurrency(false);
    if (curErr) {
      showToast('Currency update failed', 'error', curErr);
      return;
    }
    showToast('Currency updated', 'success', `Display currency set to ${nextCurrency}`);
  };

  const handleSignOut = async () => {
    const { error: signOutErr } = await signOut();
    if (signOutErr) {
      showToast('Sign out failed', 'error', signOutErr);
      return;
    }
    navigate('/login', { replace: true });
  };

  const displayName =
    profile?.display_name || user?.email?.split('@')[0] || 'Account';
  const email = profile?.email || user?.email || '';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-slate-950 text-slate-100 border-r border-slate-800">
        <div className="flex h-16 items-center px-6 border-b border-slate-800/80">
          <NavLink
            to="/dashboard"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap"
          >
            SpendSense-AI
          </NavLink>
        </div>

        <nav
          aria-label="Workspace navigation"
          className="flex-1 px-3 py-5 space-y-1 overflow-y-auto"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3 mb-3 px-1">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600/20 text-xs font-bold text-emerald-300 border border-emerald-500/30">
              {initials || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {displayName}
              </p>
              <p className="truncate text-xs text-slate-400">{email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-900 hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <h1 className="font-display text-base sm:text-lg font-bold text-slate-950 truncate">
                  {title}
                </h1>
                {subtitle && (
                  <p className="hidden sm:block text-xs text-slate-500 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
                <Globe className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="Select international currency"
                  value={activeCurrency}
                  disabled={updatingCurrency}
                  onChange={(e) => void handleCurrencyChange(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer disabled:opacity-60"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => setTxModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                <span>Add Transaction</span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-slate-950 text-slate-100">
              <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
                <span className="font-display text-lg font-bold text-white">
                  SpendSense-AI
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-900 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="flex-1 px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-lg px-3.5 py-3 text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>

              <div className="border-t border-slate-800 p-4">
                <p className="truncate text-sm font-semibold text-white">
                  {displayName}
                </p>
                <p className="truncate text-xs text-slate-400 mb-3">{email}</p>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-900 hover:text-white"
                >
                  <LogOut className="h-4 w-4 shrink-0" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Database Setup / Error Banner */}
        {error && schemaMissing && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8">
            <div className="rounded-xl border border-amber-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-amber-50 p-2 text-amber-700 shrink-0">
                    <Database className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-bold text-slate-950">
                      Backend Database Setup Required
                    </h2>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed max-w-2xl">
                      Supabase reported:{' '}
                      <span className="font-mono text-amber-800">{error}</span>.
                      Run the setup script below in your{' '}
                      <strong>Supabase Dashboard → SQL Editor</strong> to create
                      the <span className="font-mono">public.transactions</span>,{' '}
                      <span className="font-mono">public.budgets</span>, and{' '}
                      <span className="font-mono">public.profiles</span> tables
                      with Row Level Security and Realtime enabled, then click{' '}
                      <strong>Verify &amp; Refresh</strong>.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopySql()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    {copiedSql ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedSql ? 'Copied SQL' : 'Copy SQL'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void refreshData()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Verify &amp; Refresh</span>
                  </button>
                </div>
              </div>

              <pre className="mt-4 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-200">
                {SUPABASE_SCHEMA_SQL}
              </pre>
            </div>
          </div>
        )}

        {error && !schemaMissing && (
          <div className="mx-4 mt-4 sm:mx-6 lg:mx-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => void refreshData()}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-white px-3 py-1.5 font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      <TransactionModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
      />
    </div>
  );
}
