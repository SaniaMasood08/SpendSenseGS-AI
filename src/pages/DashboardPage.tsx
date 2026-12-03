import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Plus,
  Wallet,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { TransactionModal } from '../components/TransactionModal';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import {
  buildCategoryExpenseBreakdown,
  buildMonthlySeries,
  calculateBudgetUtilisation,
  calculateMonthTotals,
  calculateOverallTotals,
  formatCompactCurrency,
  formatCurrency,
  formatDateLabel,
  formatMonthLabel,
  getCurrentMonthISO,
} from '../lib/finance';
import type { TransactionRecord } from '../types/finance';

export function DashboardPage() {
  const { profile } = useAuth();
  const { transactions, budgets, loading } = useFinance();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);

  const currency = profile?.currency || 'USD';

  const overall = useMemo(
    () => calculateOverallTotals(transactions),
    [transactions]
  );

  const monthTotals = useMemo(
    () => calculateMonthTotals(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const budgetSummary = useMemo(
    () => calculateBudgetUtilisation(budgets, transactions, selectedMonth),
    [budgets, transactions, selectedMonth]
  );

  const monthlySeries = useMemo(
    () => buildMonthlySeries(transactions, selectedMonth, 6),
    [transactions, selectedMonth]
  );

  const categoryBreakdown = useMemo(
    () => buildCategoryExpenseBreakdown(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const budgetChartData = useMemo(
    () =>
      budgetSummary.items.map((item) => ({
        category: item.budget.category,
        spent: Number(item.spent.toFixed(2)),
        limit: Number(item.budget.monthly_limit.toFixed(2)),
        utilisation: Number(item.utilisationPercent.toFixed(1)),
      })),
    [budgetSummary.items]
  );

  const recentTransactions = useMemo(
    () => transactions.slice(0, 6),
    [transactions]
  );

  const openAddModal = () => {
    setEditingTx(null);
    setModalOpen(true);
  };

  const openEditModal = (tx: TransactionRecord) => {
    setEditingTx(tx);
    setModalOpen(true);
  };

  return (
    <DashboardLayout
      title="Financial Dashboard"
      subtitle={`Overview for ${formatMonthLabel(selectedMonth)}`}
    >
      {/* Toolbar: Month Selector */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <p className="text-sm text-slate-600">
          All figures reflect your saved cloud transactions and monthly category
          limits.
        </p>
        <div className="flex items-center gap-2.5">
          <label
            htmlFor="dashboard-month"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            Focus month
          </label>
          <input
            id="dashboard-month"
            type="month"
            value={selectedMonth}
            onChange={(e) =>
              setSelectedMonth(e.target.value || getCurrentMonthISO())
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
              >
                <div className="h-3 w-24 rounded bg-slate-200 mb-4" />
                <div className="h-7 w-36 rounded bg-slate-200 mb-2" />
                <div className="h-3 w-28 rounded bg-slate-100" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
            <div className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse" />
          </div>
        </div>
      ) : (
        <>
          {/* 6 Financial Overview Cards */}
          <section
            aria-label="Financial overview"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 mb-6"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Total Income</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-emerald-700">
                {formatCurrency(overall.totalIncome, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {formatCurrency(monthTotals.monthlyIncome, currency)} in{' '}
                {formatMonthLabel(selectedMonth)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Total Expenses</p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
                {formatCurrency(overall.totalExpenses, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                All recorded expense transactions
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Available Balance
              </p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  overall.availableBalance >= 0
                    ? 'text-slate-950'
                    : 'text-red-600'
                }`}
              >
                {formatCurrency(overall.availableBalance, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Total Income minus Total Expenses
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">Total Savings</p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  overall.totalSavings >= 0
                    ? 'text-emerald-700'
                    : 'text-red-600'
                }`}
              >
                {formatCurrency(overall.totalSavings, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {overall.totalIncome > 0
                  ? `${overall.savingsRate.toFixed(1)}% cumulative savings rate`
                  : 'Log income to calculate savings rate'}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Monthly Spending
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
                {formatCurrency(monthTotals.monthlySpending, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Expenses recorded in {formatMonthLabel(selectedMonth)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Remaining Budget
              </p>
              <p
                className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
                  budgetSummary.items.length === 0
                    ? 'text-slate-950'
                    : budgetSummary.totalRemaining >= 0
                    ? 'text-blue-700'
                    : 'text-red-600'
                }`}
              >
                {budgetSummary.items.length > 0
                  ? formatCurrency(budgetSummary.totalRemaining, currency)
                  : formatCurrency(0, currency)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {budgetSummary.items.length > 0
                  ? `${budgetSummary.overallUtilisationPercent.toFixed(0)}% of ${formatCurrency(
                      budgetSummary.totalBudgeted,
                      currency
                    )} budgeted`
                  : `No budgets set for ${formatMonthLabel(selectedMonth)}`}
              </p>
            </div>
          </section>

          {/* Empty State for New Users */}
          {transactions.length === 0 ? (
            <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 mb-4">
                <Wallet className="h-6 w-6" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-950">
                Your financial ledger is empty
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-600 leading-relaxed">
                Start by recording your first income or expense transaction. Charts,
                category breakdowns, and budget progress will populate automatically
                from your database records.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={openAddModal}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Your First Transaction</span>
                </button>
                <Link
                  to="/budgets"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  <span>Create a Monthly Budget</span>
                </Link>
              </div>
            </section>
          ) : (
            <div className="space-y-6">
              {/* Row 1: Income vs Expenses Bar Chart & Monthly Spending Line Chart */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-950">
                        Income vs. Expenses
                      </h2>
                      <p className="text-xs text-slate-500">
                        6-month comparison ending {formatMonthLabel(selectedMonth)}
                      </p>
                    </div>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={monthlySeries}
                        margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12, fill: '#64748B' }}
                          axisLine={{ stroke: '#E2E8F0' }}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v: number) => formatCompactCurrency(v, currency)}
                          tick={{ fontSize: 12, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                          width={64}
                        />
                        <Tooltip
                          formatter={(value) =>
                            formatCurrency(Number(value ?? 0), currency)
                          }
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="income"
                          name="Income"
                          fill="#16A34A"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="expenses"
                          name="Expenses"
                          fill="#0F172A"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-4">
                    <h2 className="font-display text-base font-bold text-slate-950">
                      Monthly Spending Trend
                    </h2>
                    <p className="text-xs text-slate-500">
                      Total monthly expenses over the past 6 months
                    </p>
                  </div>
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={monthlySeries}
                        margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12, fill: '#64748B' }}
                          axisLine={{ stroke: '#E2E8F0' }}
                          tickLine={false}
                        />
                        <YAxis
                          tickFormatter={(v: number) => formatCompactCurrency(v, currency)}
                          tick={{ fontSize: 12, fill: '#64748B' }}
                          axisLine={false}
                          tickLine={false}
                          width={64}
                        />
                        <Tooltip
                          formatter={(value) =>
                            formatCurrency(Number(value ?? 0), currency)
                          }
                          contentStyle={{
                            borderRadius: '10px',
                            border: '1px solid #E2E8F0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Line
                          type="monotone"
                          dataKey="expenses"
                          name="Monthly Expenses"
                          stroke="#2563EB"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#2563EB' }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Row 2: Category-wise Expense Pie Chart & Budget Utilisation Chart */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-950">
                        Category-wise Expenses
                      </h2>
                      <p className="text-xs text-slate-500">
                        Spending distribution for {formatMonthLabel(selectedMonth)}
                      </p>
                    </div>
                  </div>

                  {categoryBreakdown.length === 0 ? (
                    <div className="flex h-64 flex-col items-center justify-center text-center">
                      <p className="text-sm font-medium text-slate-700">
                        No expenses recorded for {formatMonthLabel(selectedMonth)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Add an expense transaction in this month to view category
                        distribution.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                      <div className="sm:col-span-6 h-60">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={categoryBreakdown}
                              dataKey="amount"
                              nameKey="category"
                              cx="50%"
                              cy="50%"
                              innerRadius={52}
                              outerRadius={82}
                              paddingAngle={2}
                            >
                              {categoryBreakdown.map((entry) => (
                                <Cell key={entry.category} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(value) =>
                                formatCurrency(Number(value ?? 0), currency)
                              }
                              contentStyle={{
                                borderRadius: '10px',
                                border: '1px solid #E2E8F0',
                                fontSize: '12px',
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="sm:col-span-6 space-y-2.5 max-h-60 overflow-y-auto pr-1">
                        {categoryBreakdown.map((item) => (
                          <div
                            key={item.category}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="h-2.5 w-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="truncate font-medium text-slate-800">
                                {item.category}
                              </span>
                            </div>
                            <div className="text-right font-mono tabular-nums text-slate-700 shrink-0">
                              <span>{formatCurrency(item.amount, currency)}</span>
                              <span className="ml-1.5 text-slate-400">
                                ({item.sharePercent.toFixed(0)}%)
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-slate-950">
                        Budget Utilisation
                      </h2>
                      <p className="text-xs text-slate-500">
                        Actual expenses vs. monthly limit for{' '}
                        {formatMonthLabel(selectedMonth)}
                      </p>
                    </div>
                    <Link
                      to="/budgets"
                      className="text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                    >
                      Manage budgets
                    </Link>
                  </div>

                  {budgetChartData.length === 0 ? (
                    <div className="flex h-64 flex-col items-center justify-center text-center">
                      <p className="text-sm font-medium text-slate-700">
                        No budgets configured for {formatMonthLabel(selectedMonth)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 max-w-xs">
                        Set category spending limits to monitor utilisation and
                        overrun alerts.
                      </p>
                      <Link
                        to="/budgets"
                        className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <span>Set Monthly Budget</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={budgetChartData}
                          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                          <XAxis
                            dataKey="category"
                            tick={{ fontSize: 11, fill: '#64748B' }}
                            axisLine={{ stroke: '#E2E8F0' }}
                            tickLine={false}
                          />
                          <YAxis
                            tickFormatter={(v: number) => formatCompactCurrency(v, currency)}
                            tick={{ fontSize: 12, fill: '#64748B' }}
                            axisLine={false}
                            tickLine={false}
                            width={64}
                          />
                          <Tooltip
                            formatter={(value) =>
                              formatCurrency(Number(value ?? 0), currency)
                            }
                            contentStyle={{
                              borderRadius: '10px',
                              border: '1px solid #E2E8F0',
                              fontSize: '12px',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar
                            dataKey="limit"
                            name="Monthly Limit"
                            fill="#CBD5E1"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="spent"
                            name="Actual Spent"
                            fill="#1E40AF"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: Recent Transactions */}
              <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-slate-950">
                      Recent Transactions
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest recorded activity across your account
                    </p>
                  </div>
                  <Link
                    to="/transactions"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
                  >
                    <span>View all ({transactions.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-slate-100">
                  {recentTransactions.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-4 px-6 py-3.5 hover:bg-slate-50/80 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                            tx.kind === 'income'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {tx.kind === 'income' ? (
                            <ArrowUpRight className="h-4 w-4" />
                          ) : (
                            <ArrowDownRight className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            className="text-left text-sm font-semibold text-slate-900 hover:text-blue-700 truncate block max-w-full"
                          >
                            {tx.title}
                          </button>
                          <div className="flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{tx.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDateLabel(tx.date)}</span>
                            {tx.note && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate max-w-[200px]">
                                  {tx.note}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            tx.kind === 'income'
                              ? 'text-emerald-700'
                              : 'text-slate-950'
                          }`}
                        >
                          {tx.kind === 'income' ? '+' : '-'}
                          {formatCurrency(tx.amount, currency)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}

      <TransactionModal
        open={modalOpen}
        initialTransaction={editingTx}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />
    </DashboardLayout>
  );
}
