import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, Globe, RefreshCw } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import {
  convertAmount,
  fetchExchangeRates,
  type ExchangeRatesResult,
} from '../lib/currency';
import {
  calculateBudgetUtilisation,
  calculateMonthTotals,
  formatCompactCurrency,
  formatCurrency,
  formatDateLabel,
  formatMonthLabel,
  getCategoryColor,
  getCurrentMonthISO,
  getDateRangeBounds,
  getTodayISO,
  shiftMonthISO,
} from '../lib/finance';
import type { AnalyticsRangePreset } from '../types/finance';

const INTERNATIONAL_SHOWCASE_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'AED',
  'PKR',
  'INR',
  'JPY',
  'CAD',
  'AUD',
  'SGD',
  'SAR',
  'CHF',
] as const;

const RANGE_PRESETS: { id: AnalyticsRangePreset; label: string }[] = [
  { id: 'this_week', label: 'This week' },
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_3_months', label: 'Last 3 months' },
  { id: 'last_6_months', label: 'Last 6 months' },
  { id: 'custom', label: 'Custom' },
];

export function AnalyticsPage() {
  const { profile } = useAuth();
  const { transactions, budgets, loading } = useFinance();

  const currentMonth = getCurrentMonthISO();
  const prevMonth = shiftMonthISO(currentMonth, -1);

  const [preset, setPreset] = useState<AnalyticsRangePreset>('this_month');
  const [customStart, setCustomStart] = useState(`${currentMonth}-01`);
  const [customEnd, setCustomEnd] = useState(getTodayISO());

  const currency = profile?.currency || 'USD';

  const [fxData, setFxData] = useState<ExchangeRatesResult | null>(null);
  const [fxRefreshing, setFxRefreshing] = useState(false);

  const loadRates = useCallback(
    async (force = false) => {
      setFxRefreshing(true);
      const res = await fetchExchangeRates(currency, force);
      setFxData(res);
      setFxRefreshing(false);
    },
    [currency]
  );

  useEffect(() => {
    void loadRates(false);
  }, [loadRates]);

  const bounds = useMemo(
    () => getDateRangeBounds(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const rangeTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) => tx.date >= bounds.start && tx.date <= bounds.end
      ),
    [transactions, bounds.start, bounds.end]
  );

  const rangeMetrics = useMemo(() => {
    let income = 0;
    let expenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    const categoryExpenseMap = new Map<
      string,
      { amount: number; count: number }
    >();
    const monthBucketMap = new Map<
      string,
      { income: number; expenses: number }
    >();

    for (const tx of rangeTransactions) {
      const m = tx.date.slice(0, 7);
      const bucket = monthBucketMap.get(m) ?? { income: 0, expenses: 0 };

      if (tx.kind === 'income') {
        income += tx.amount;
        incomeCount += 1;
        bucket.income += tx.amount;
      } else {
        expenses += tx.amount;
        expenseCount += 1;
        bucket.expenses += tx.amount;
        const prevCat = categoryExpenseMap.get(tx.category) ?? {
          amount: 0,
          count: 0,
        };
        categoryExpenseMap.set(tx.category, {
          amount: prevCat.amount + tx.amount,
          count: prevCat.count + 1,
        });
      }
      monthBucketMap.set(m, bucket);
    }

    const categoriesSorted = Array.from(categoryExpenseMap.entries())
      .map(([category, info]) => ({
        category,
        amount: Number(info.amount.toFixed(2)),
        count: info.count,
        sharePercent: expenses > 0 ? (info.amount / expenses) * 100 : 0,
        color: getCategoryColor(category),
      }))
      .sort((a, b) => b.amount - a.amount);

    const highestCategory = categoriesSorted[0] ?? null;
    const lowestCategory =
      categoriesSorted.length > 0
        ? categoriesSorted[categoriesSorted.length - 1]
        : null;

    const monthlySeries = Array.from(monthBucketMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, vals]) => ({
        month: m,
        label: formatMonthLabel(m),
        income: Number(vals.income.toFixed(2)),
        expenses: Number(vals.expenses.toFixed(2)),
        savings: Number((vals.income - vals.expenses).toFixed(2)),
      }));

    return {
      income,
      expenses,
      savings: income - expenses,
      totalCount: rangeTransactions.length,
      incomeCount,
      expenseCount,
      categoriesSorted,
      highestCategory,
      lowestCategory,
      monthlySeries,
    };
  }, [rangeTransactions]);

  // Month-over-Month Comparisons (This Calendar Month vs Previous Calendar Month)
  const momComparison = useMemo(() => {
    const curr = calculateMonthTotals(transactions, currentMonth);
    const prev = calculateMonthTotals(transactions, prevMonth);

    const calcDeltaPct = (currVal: number, prevVal: number): number | null => {
      if (prevVal === 0) return currVal === 0 ? 0 : null;
      return ((currVal - prevVal) / Math.abs(prevVal)) * 100;
    };

    return {
      curr,
      prev,
      incomeDeltaPct: calcDeltaPct(curr.monthlyIncome, prev.monthlyIncome),
      expenseDeltaPct: calcDeltaPct(curr.monthlySpending, prev.monthlySpending),
      savingsDelta: curr.monthlyNet - prev.monthlyNet,
    };
  }, [transactions, currentMonth, prevMonth]);

  const budgetPerformance = useMemo(
    () => calculateBudgetUtilisation(budgets, transactions, currentMonth),
    [budgets, transactions, currentMonth]
  );

  return (
    <DashboardLayout
      title="Financial Analytics"
      subtitle="Insights derived directly from your recorded transactions and budgets"
    >
      {/* Date Filter Bar */}
      <section className="mb-6 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {RANGE_PRESETS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreset(item.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  preset === item.id
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <p className="text-xs font-medium text-slate-500 tabular-nums">
            Range: {formatDateLabel(bounds.start)} — {formatDateLabel(bounds.end)}
          </p>
        </div>

        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <label
                htmlFor="analytics-start"
                className="text-xs font-semibold text-slate-600"
              >
                Start date
              </label>
              <input
                id="analytics-start"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div className="flex items-center gap-2">
              <label
                htmlFor="analytics-end"
                className="text-xs font-semibold text-slate-600"
              >
                End date
              </label>
              <input
                id="analytics-end"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
            </div>
          </div>
        )}
      </section>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Core Selected-Range Insights */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Period Income vs. Expenses
              </p>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                +{formatCurrency(rangeMetrics.income, currency)}
              </p>
              <p className="mt-1 font-mono text-sm font-medium tabular-nums text-slate-900">
                -{formatCurrency(rangeMetrics.expenses, currency)} spent
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                Net: {formatCurrency(rangeMetrics.savings, currency)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Highest Spending Category
              </p>
              {rangeMetrics.highestCategory ? (
                <>
                  <p className="mt-2 font-display text-xl font-bold text-slate-950">
                    {rangeMetrics.highestCategory.category}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-800">
                    {formatCurrency(
                      rangeMetrics.highestCategory.amount,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {rangeMetrics.highestCategory.sharePercent.toFixed(1)}% of
                    period expenses
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  No expenses in selected range
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Lowest Spending Category
              </p>
              {rangeMetrics.lowestCategory ? (
                <>
                  <p className="mt-2 font-display text-xl font-bold text-slate-950">
                    {rangeMetrics.lowestCategory.category}
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-slate-800">
                    {formatCurrency(
                      rangeMetrics.lowestCategory.amount,
                      currency
                    )}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    {rangeMetrics.lowestCategory.sharePercent.toFixed(1)}% of
                    period expenses
                  </p>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-500">
                  No expenses in selected range
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-medium text-slate-500">
                Total Transaction Count
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
                {rangeMetrics.totalCount}
              </p>
              <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                {rangeMetrics.incomeCount} income · {rangeMetrics.expenseCount}{' '}
                expense
              </p>
            </div>
          </section>

          {/* Month-over-Month Comparison Card */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="mb-4">
              <h2 className="font-display text-base font-bold text-slate-950">
                Month-over-Month Comparison
              </h2>
              <p className="text-xs text-slate-500">
                {formatMonthLabel(currentMonth)} compared against{' '}
                {formatMonthLabel(prevMonth)}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Monthly Income
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-950">
                  {formatCurrency(momComparison.curr.monthlyIncome, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  Previous:{' '}
                  {formatCurrency(momComparison.prev.monthlyIncome, currency)}
                  {momComparison.incomeDeltaPct !== null && (
                    <span className="ml-1.5 font-semibold">
                      ({momComparison.incomeDeltaPct >= 0 ? '+' : ''}
                      {momComparison.incomeDeltaPct.toFixed(1)}%)
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Monthly Expenses
                </p>
                <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-slate-950">
                  {formatCurrency(momComparison.curr.monthlySpending, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  Previous:{' '}
                  {formatCurrency(momComparison.prev.monthlySpending, currency)}
                  {momComparison.expenseDeltaPct !== null && (
                    <span className="ml-1.5 font-semibold">
                      ({momComparison.expenseDeltaPct >= 0 ? '+' : ''}
                      {momComparison.expenseDeltaPct.toFixed(1)}%)
                    </span>
                  )}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-500">
                  Monthly Net Savings
                </p>
                <p
                  className={`mt-1.5 font-mono text-lg font-semibold tabular-nums ${
                    momComparison.curr.monthlyNet >= 0
                      ? 'text-emerald-700'
                      : 'text-red-600'
                  }`}
                >
                  {formatCurrency(momComparison.curr.monthlyNet, currency)}
                </p>
                <p className="mt-1 text-xs text-slate-600 tabular-nums">
                  Change vs last month:{' '}
                  {momComparison.savingsDelta >= 0 ? '+' : ''}
                  {formatCurrency(momComparison.savingsDelta, currency)}
                </p>
              </div>
            </div>
          </section>

          {rangeTransactions.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <BarChart3 className="mx-auto h-8 w-8 text-slate-400 mb-3" />
              <p className="font-display text-base font-bold text-slate-950">
                No transactions found in this period
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Select a wider date range or record new transactions to see
                period charts.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Income vs Expense & Savings Trend */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-4">
                  <h2 className="font-display text-base font-bold text-slate-950">
                    Monthly Cashflow &amp; Savings Trend
                  </h2>
                  <p className="text-xs text-slate-500">
                    Income, expenses, and net savings by month in selected range
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={rangeMetrics.monthlySeries}
                      margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#E2E8F0"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 12, fill: '#64748B' }}
                        axisLine={{ stroke: '#E2E8F0' }}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v: number) =>
                          formatCompactCurrency(v, currency)
                        }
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
                      <Area
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke="#16A34A"
                        fill="#16A34A"
                        fillOpacity={0.12}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="expenses"
                        name="Expenses"
                        stroke="#0F172A"
                        fill="#0F172A"
                        fillOpacity={0.08}
                        strokeWidth={2}
                      />
                      <Area
                        type="monotone"
                        dataKey="savings"
                        name="Net Savings"
                        stroke="#2563EB"
                        fill="#2563EB"
                        fillOpacity={0.1}
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Category-wise Spending Bar Chart */}
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="mb-4">
                  <h2 className="font-display text-base font-bold text-slate-950">
                    Category-wise Spending
                  </h2>
                  <p className="text-xs text-slate-500">
                    Expense totals ranked across categories in selected range
                  </p>
                </div>

                {rangeMetrics.categoriesSorted.length === 0 ? (
                  <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                    No expense transactions in selected date range.
                  </div>
                ) : (
                  <div className="h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={rangeMetrics.categoriesSorted}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#E2E8F0"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          tickFormatter={(v: number) =>
                            formatCompactCurrency(v, currency)
                          }
                          tick={{ fontSize: 11, fill: '#64748B' }}
                          axisLine={{ stroke: '#E2E8F0' }}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          tick={{ fontSize: 12, fill: '#334155' }}
                          axisLine={false}
                          tickLine={false}
                          width={100}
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
                        <Bar dataKey="amount" name="Spent" radius={[0, 4, 4, 0]}>
                          {rangeMetrics.categoriesSorted.map((entry) => (
                            <Cell key={entry.category} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Budget Performance Table for Current Month */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 className="font-display text-base font-bold text-slate-950">
                Current Month Budget Performance ({formatMonthLabel(currentMonth)})
              </h2>
              <p className="text-xs text-slate-500">
                Actual spending compared against each category limit
              </p>
            </div>

            {budgetPerformance.items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No monthly budgets configured for {formatMonthLabel(currentMonth)}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-6">Category</th>
                      <th className="py-3 px-6 text-right">Monthly Limit</th>
                      <th className="py-3 px-6 text-right">Actual Spent</th>
                      <th className="py-3 px-6 text-right">Remaining</th>
                      <th className="py-3 px-6 text-right">Utilisation</th>
                      <th className="py-3 px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {budgetPerformance.items.map((item) => (
                      <tr key={item.budget.id}>
                        <td className="py-3 px-6 font-semibold text-slate-900">
                          {item.budget.category}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-700">
                          {formatCurrency(item.budget.monthly_limit, currency)}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-950">
                          {formatCurrency(item.spent, currency)}
                        </td>
                        <td
                          className={`py-3 px-6 text-right font-mono tabular-nums ${
                            item.remaining >= 0
                              ? 'text-emerald-700'
                              : 'text-red-600'
                          }`}
                        >
                          {formatCurrency(item.remaining, currency)}
                        </td>
                        <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-900">
                          {item.utilisationPercent.toFixed(1)}%
                        </td>
                        <td className="py-3 px-6 text-xs font-semibold">
                          <span
                            className={
                              item.status === 'Exceeded'
                                ? 'text-red-700'
                                : item.status === 'Warning'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Live International Currency Equivalents */}
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Globe className="h-4 w-4 text-blue-700" />
                  <h2 className="font-display text-base font-bold text-slate-950">
                    International Currency Equivalents
                  </h2>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Selected period net ({formatCurrency(rangeMetrics.savings, currency)})
                  and expenses converted at live exchange rates
                </p>
              </div>
              <button
                type="button"
                disabled={fxRefreshing}
                onClick={() => void loadRates(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${fxRefreshing ? 'animate-spin' : ''}`}
                />
                <span>Refresh Rates</span>
              </button>
            </div>

            {fxData?.error && (
              <p className="mb-3 text-xs text-amber-700">{fxData.error}</p>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {INTERNATIONAL_SHOWCASE_CURRENCIES.filter(
                (code) => code !== currency
              )
                .slice(0, 8)
                .map((targetCode) => {
                  const rate =
                    fxData?.rates && fxData.base
                      ? convertAmount(
                          1,
                          currency,
                          targetCode,
                          fxData.rates,
                          fxData.base
                        )
                      : null;
                  const netConverted =
                    rate !== null ? rangeMetrics.savings * rate : null;
                  const expConverted =
                    rate !== null ? rangeMetrics.expenses * rate : null;

                  return (
                    <div
                      key={targetCode}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5"
                    >
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-semibold text-slate-900">
                          {targetCode}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {rate !== null ? `1=${rate.toFixed(3)}` : '—'}
                        </span>
                      </div>
                      <p className="font-mono text-sm font-semibold tabular-nums text-slate-950 truncate">
                        {netConverted !== null
                          ? formatCurrency(netConverted, targetCode)
                          : '—'}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums truncate">
                        Spent:{' '}
                        {expConverted !== null
                          ? formatCurrency(expConverted, targetCode)
                          : '—'}
                      </p>
                    </div>
                  );
                })}
            </div>

            {fxData?.updatedAtUtc && (
              <p className="mt-3 text-[11px] text-slate-400">
                Exchange rates updated: {fxData.updatedAtUtc}
              </p>
            )}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
}
