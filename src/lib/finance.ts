import type {
  AnalyticsRangePreset,
  BudgetRecord,
  BudgetStatus,
  BudgetUtilisationItem,
  TransactionRecord,
} from '../types/finance';

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#0F766E',
  Shopping: '#2563EB',
  Transportation: '#0284C7',
  Education: '#4F46E5',
  Healthcare: '#059669',
  Entertainment: '#D97706',
  Bills: '#DC2626',
  Rent: '#1E293B',
  Travel: '#0891B2',
  Other: '#64748B',
  Salary: '#16A34A',
  Freelance: '#0D9488',
  Business: '#1D4ED8',
  Scholarship: '#7C3AED',
  Investments: '#047857',
};

export function getCategoryColor(category: string): string {
  return CATEGORY_COLORS[category] ?? '#475569';
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function shiftMonthISO(monthISO: string, deltaMonths: number): string {
  const [yStr, mStr] = monthISO.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const shifted = new Date(year, monthIndex + deltaMonths, 1);
  return `${shifted.getFullYear()}-${pad2(shifted.getMonth() + 1)}`;
}

export function getMonthStartEnd(monthISO: string): { start: string; end: string } {
  const [yStr, mStr] = monthISO.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${pad2(lastDay)}`,
  };
}

export function getDateRangeBounds(
  preset: AnalyticsRangePreset,
  customStart?: string,
  customEnd?: string
): { start: string; end: string; label: string } {
  const now = new Date();
  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();

  switch (preset) {
    case 'this_week': {
      // Monday-start local calendar week through today
      const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
      const start = `${monday.getFullYear()}-${pad2(monday.getMonth() + 1)}-${pad2(monday.getDate())}`;
      return { start, end: today, label: 'This week' };
    }
    case 'this_month': {
      const { start, end } = getMonthStartEnd(currentMonth);
      return { start, end, label: formatMonthLabel(currentMonth) };
    }
    case 'last_month': {
      const prevMonth = shiftMonthISO(currentMonth, -1);
      const { start, end } = getMonthStartEnd(prevMonth);
      return { start, end, label: formatMonthLabel(prevMonth) };
    }
    case 'last_3_months': {
      const startMonth = shiftMonthISO(currentMonth, -2);
      const { start } = getMonthStartEnd(startMonth);
      const { end } = getMonthStartEnd(currentMonth);
      return { start, end, label: 'Last 3 months' };
    }
    case 'last_6_months': {
      const startMonth = shiftMonthISO(currentMonth, -5);
      const { start } = getMonthStartEnd(startMonth);
      const { end } = getMonthStartEnd(currentMonth);
      return { start, end, label: 'Last 6 months' };
    }
    case 'custom': {
      const start = customStart || getMonthStartEnd(currentMonth).start;
      const end = customEnd || today;
      return {
        start: start <= end ? start : end,
        end: start <= end ? end : start,
        label: 'Custom range',
      };
    }
  }
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const safeCurrency = (currency || 'USD').toUpperCase();
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
    }).format(safeAmount);
  } catch {
    return `${safeCurrency} ${safeAmount.toFixed(2)}`;
  }
}

export function formatCompactCurrency(amount: number, currency = 'USD'): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const safeCurrency = (currency || 'USD').toUpperCase();
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: safeCurrency,
      notation: Math.abs(safeAmount) >= 10000 ? 'compact' : 'standard',
      maximumFractionDigits: Math.abs(safeAmount) >= 10000 ? 1 : 0,
    }).format(safeAmount);
  } catch {
    return `${safeCurrency} ${Math.round(safeAmount)}`;
  }
}

export function formatDateLabel(dateISO: string): string {
  if (!dateISO || dateISO.length < 10) return dateISO;
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  const local = new Date(y, m - 1, d);
  return local.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthLabel(monthISO: string): string {
  if (!monthISO || monthISO.length < 7) return monthISO;
  const [y, m] = monthISO.slice(0, 7).split('-').map(Number);
  if (!y || !m) return monthISO;
  const local = new Date(y, m - 1, 1);
  return local.toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export function normalizeTransaction(row: Record<string, unknown>): TransactionRecord {
  return {
    id: String(row.id ?? ''),
    user_id: String(row.user_id ?? ''),
    title: String(row.title ?? ''),
    amount: Number(row.amount ?? 0),
    kind: row.kind === 'income' ? 'income' : 'expense',
    category: String(row.category ?? 'Other'),
    date: String(row.date ?? '').slice(0, 10),
    note: row.note === null || row.note === undefined ? null : String(row.note),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export function normalizeBudget(row: Record<string, unknown>): BudgetRecord {
  return {
    id: String(row.id ?? ''),
    user_id: String(row.user_id ?? ''),
    category: String(row.category ?? 'Other'),
    monthly_limit: Number(row.monthly_limit ?? 0),
    month: String(row.month ?? '').slice(0, 7),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

export function calculateOverallTotals(transactions: TransactionRecord[]) {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.kind === 'income') {
      totalIncome += tx.amount;
    } else if (tx.kind === 'expense') {
      totalExpenses += tx.amount;
    }
  }

  const availableBalance = totalIncome - totalExpenses;
  const totalSavings = totalIncome - totalExpenses;
  const savingsRate = totalIncome > 0 ? (totalSavings / totalIncome) * 100 : 0;

  return {
    totalIncome,
    totalExpenses,
    availableBalance,
    totalSavings,
    savingsRate,
  };
}

export function calculateMonthTotals(transactions: TransactionRecord[], monthISO: string) {
  let monthlyIncome = 0;
  let monthlySpending = 0;

  for (const tx of transactions) {
    if (tx.date.slice(0, 7) !== monthISO) continue;
    if (tx.kind === 'income') {
      monthlyIncome += tx.amount;
    } else if (tx.kind === 'expense') {
      monthlySpending += tx.amount;
    }
  }

  return {
    monthlyIncome,
    monthlySpending,
    monthlyNet: monthlyIncome - monthlySpending,
  };
}

export function getBudgetStatus(utilisationPercent: number): BudgetStatus {
  if (utilisationPercent > 100) return 'Exceeded';
  if (utilisationPercent >= 80) return 'Warning';
  return 'Normal';
}

export function calculateBudgetUtilisation(
  budgets: BudgetRecord[],
  transactions: TransactionRecord[],
  monthISO: string
): {
  items: BudgetUtilisationItem[];
  totalBudgeted: number;
  totalSpentOnBudgeted: number;
  totalRemaining: number;
  overallUtilisationPercent: number;
} {
  const monthBudgets = budgets
    .filter((b) => b.month === monthISO)
    .sort((a, b) => a.category.localeCompare(b.category));

  const categorySpendMap = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    if (tx.date.slice(0, 7) !== monthISO) continue;
    const prev = categorySpendMap.get(tx.category) ?? 0;
    categorySpendMap.set(tx.category, prev + tx.amount);
  }

  let totalBudgeted = 0;
  let totalSpentOnBudgeted = 0;

  const items: BudgetUtilisationItem[] = monthBudgets.map((budget) => {
    const spent = categorySpendMap.get(budget.category) ?? 0;
    const remaining = budget.monthly_limit - spent;
    const utilisationPercent =
      budget.monthly_limit > 0 ? (spent / budget.monthly_limit) * 100 : 0;
    totalBudgeted += budget.monthly_limit;
    totalSpentOnBudgeted += spent;

    return {
      budget,
      spent,
      remaining,
      utilisationPercent,
      status: getBudgetStatus(utilisationPercent),
    };
  });

  const totalRemaining = totalBudgeted - totalSpentOnBudgeted;
  const overallUtilisationPercent =
    totalBudgeted > 0 ? (totalSpentOnBudgeted / totalBudgeted) * 100 : 0;

  return {
    items,
    totalBudgeted,
    totalSpentOnBudgeted,
    totalRemaining,
    overallUtilisationPercent,
  };
}

export function buildMonthlySeries(
  transactions: TransactionRecord[],
  anchorMonthISO: string,
  monthCount = 6
) {
  const months: string[] = [];
  for (let i = monthCount - 1; i >= 0; i--) {
    months.push(shiftMonthISO(anchorMonthISO, -i));
  }

  const map = new Map<string, { income: number; expenses: number }>();
  for (const m of months) {
    map.set(m, { income: 0, expenses: 0 });
  }

  for (const tx of transactions) {
    const m = tx.date.slice(0, 7);
    const bucket = map.get(m);
    if (!bucket) continue;
    if (tx.kind === 'income') {
      bucket.income += tx.amount;
    } else {
      bucket.expenses += tx.amount;
    }
  }

  return months.map((m) => {
    const bucket = map.get(m) ?? { income: 0, expenses: 0 };
    return {
      month: m,
      label: formatMonthLabel(m),
      income: Number(bucket.income.toFixed(2)),
      expenses: Number(bucket.expenses.toFixed(2)),
      savings: Number((bucket.income - bucket.expenses).toFixed(2)),
    };
  });
}

export function buildCategoryExpenseBreakdown(
  transactions: TransactionRecord[],
  monthISO?: string
) {
  const map = new Map<string, { amount: number; count: number }>();
  let total = 0;

  for (const tx of transactions) {
    if (tx.kind !== 'expense') continue;
    if (monthISO && tx.date.slice(0, 7) !== monthISO) continue;
    const prev = map.get(tx.category) ?? { amount: 0, count: 0 };
    map.set(tx.category, {
      amount: prev.amount + tx.amount,
      count: prev.count + 1,
    });
    total += tx.amount;
  }

  return Array.from(map.entries())
    .map(([category, data]) => ({
      category,
      amount: Number(data.amount.toFixed(2)),
      count: data.count,
      sharePercent: total > 0 ? (data.amount / total) * 100 : 0,
      color: getCategoryColor(category),
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTransactionsCsv(
  transactions: TransactionRecord[],
  filename = 'spendsense-transactions.csv'
) {
  const headers = ['Date', 'Title', 'Type', 'Category', 'Amount', 'Note', 'ID'];
  const rows = transactions.map((tx) => [
    escapeCsvCell(tx.date),
    escapeCsvCell(tx.title),
    escapeCsvCell(tx.kind),
    escapeCsvCell(tx.category),
    escapeCsvCell(tx.amount.toFixed(2)),
    escapeCsvCell(tx.note ?? ''),
    escapeCsvCell(tx.id),
  ]);
  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
