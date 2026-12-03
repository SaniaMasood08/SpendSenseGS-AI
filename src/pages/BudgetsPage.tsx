import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import {
  buildCategoryExpenseBreakdown,
  calculateBudgetUtilisation,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthISO,
} from '../lib/finance';
import {
  EXPENSE_CATEGORIES,
  type BudgetRecord,
  type BudgetStatus,
} from '../types/finance';

function StatusIndicator({ status }: { status: BudgetStatus }) {
  if (status === 'Exceeded') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
        <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
        <span>Exceeded</span>
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        <span>Warning</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      <span>Normal</span>
    </span>
  );
}

export function BudgetsPage() {
  const { profile } = useAuth();
  const {
    budgets,
    transactions,
    loading,
    addBudget,
    updateBudget,
    deleteBudget,
  } = useFinance();
  const { showToast } = useToast();

  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetRecord | null>(null);

  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [monthlyLimit, setMonthlyLimit] = useState('');
  const [budgetMonth, setBudgetMonth] = useState(getCurrentMonthISO());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<BudgetRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const currency = profile?.currency || 'USD';

  const summary = useMemo(
    () => calculateBudgetUtilisation(budgets, transactions, selectedMonth),
    [budgets, transactions, selectedMonth]
  );

  const unbudgetedCategories = useMemo(() => {
    const budgetedSet = new Set(summary.items.map((i) => i.budget.category));
    const breakdown = buildCategoryExpenseBreakdown(transactions, selectedMonth);
    return breakdown.filter((item) => !budgetedSet.has(item.category));
  }, [summary.items, transactions, selectedMonth]);

  const openCreateModal = (presetCategory?: string) => {
    setEditingBudget(null);
    setFormError(null);
    setCategory(presetCategory || EXPENSE_CATEGORIES[0]);
    setMonthlyLimit('');
    setBudgetMonth(selectedMonth);
    setModalOpen(true);
  };

  const openEditModal = (budget: BudgetRecord) => {
    setEditingBudget(budget);
    setFormError(null);
    setCategory(budget.category);
    setMonthlyLimit(String(budget.monthly_limit));
    setBudgetMonth(budget.month);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedLimit = Number(monthlyLimit);
    if (!category) {
      setFormError('Please select a category.');
      return;
    }
    if (!Number.isFinite(parsedLimit) || parsedLimit <= 0) {
      setFormError('Monthly spending limit must be greater than zero.');
      return;
    }
    if (!/^\d{4}-\d{2}$/.test(budgetMonth)) {
      setFormError('Please select a valid month.');
      return;
    }

    setSubmitting(true);
    const result = editingBudget
      ? await updateBudget(editingBudget.id, {
          category,
          monthly_limit: Number(parsedLimit.toFixed(2)),
          month: budgetMonth,
        })
      : await addBudget({
          category,
          monthly_limit: Number(parsedLimit.toFixed(2)),
          month: budgetMonth,
        });
    setSubmitting(false);

    if (result.error) {
      setFormError(result.error);
      return;
    }

    setSelectedMonth(budgetMonth);
    showToast(
      editingBudget ? 'Budget updated' : 'Monthly budget created',
      'success',
      `${category} · ${formatMonthLabel(budgetMonth)}`
    );
    setModalOpen(false);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await deleteBudget(deleteTarget.id);
    setDeleting(false);

    if (error) {
      showToast('Failed to delete budget', 'error', error);
      return;
    }

    showToast(
      'Budget deleted',
      'success',
      `${deleteTarget.category} (${formatMonthLabel(deleteTarget.month)})`
    );
    setDeleteTarget(null);
  };

  return (
    <DashboardLayout
      title="Monthly Budgets"
      subtitle={`Category limits and live spending utilisation for ${formatMonthLabel(
        selectedMonth
      )}`}
    >
      {/* Controls Bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <label
            htmlFor="budget-month-picker"
            className="text-xs font-semibold text-slate-600 whitespace-nowrap"
          >
            Budget month
          </label>
          <input
            id="budget-month-picker"
            type="month"
            value={selectedMonth}
            onChange={(e) =>
              setSelectedMonth(e.target.value || getCurrentMonthISO())
            }
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <button
          type="button"
          onClick={() => openCreateModal()}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
        >
          <Plus className="h-4 w-4" />
          <span>Create Budget</span>
        </button>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Total Monthly Budget
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
            {formatCurrency(summary.totalBudgeted, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.items.length} category{' '}
            {summary.items.length === 1 ? 'limit' : 'limits'} in{' '}
            {formatMonthLabel(selectedMonth)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Spent Against Budgets
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
            {formatCurrency(summary.totalSpentOnBudgeted, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Actual expenses in budgeted categories
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Remaining Budget
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              summary.totalRemaining >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatCurrency(summary.totalRemaining, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {summary.totalRemaining >= 0
              ? 'Available within limits'
              : 'Over combined monthly limit'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">
            Overall Utilisation
          </p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-950">
            {summary.overallUtilisationPercent.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Warning starts at 80% · Exceeded above 100%
          </p>
        </div>
      </section>

      {/* Budget List */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 rounded-xl border border-slate-200 bg-white p-5 animate-pulse"
            />
          ))}
        </div>
      ) : summary.items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-700 mb-4">
            <PiggyBank className="h-6 w-6" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-950">
            No budgets set for {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
            Create category spending caps to monitor progress bars and receive
            warning or exceeded indicators automatically as expenses are logged.
          </p>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Budget</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {summary.items.map((item) => {
            const clampedPercent = Math.min(item.utilisationPercent, 100);
            const barColor =
              item.status === 'Exceeded'
                ? 'bg-red-600'
                : item.status === 'Warning'
                ? 'bg-amber-500'
                : 'bg-emerald-600';

            return (
              <div
                key={item.budget.id}
                className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h3 className="font-display text-base font-bold text-slate-950">
                      {item.budget.category}
                    </h3>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span>{formatMonthLabel(item.budget.month)}</span>
                      <span aria-hidden="true">·</span>
                      <StatusIndicator status={item.status} />
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(item.budget)}
                      aria-label={`Edit ${item.budget.category} budget`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item.budget)}
                      aria-label={`Delete ${item.budget.category} budget`}
                      className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2 text-xs mb-2">
                    <span className="font-mono tabular-nums text-slate-700">
                      <strong className="text-slate-950">
                        {formatCurrency(item.spent, currency)}
                      </strong>{' '}
                      spent of {formatCurrency(item.budget.monthly_limit, currency)}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-slate-900">
                      {item.utilisationPercent.toFixed(1)}%
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-valuenow={Math.round(item.utilisationPercent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${item.budget.category} budget usage`}
                    className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${barColor}`}
                      style={{ width: `${clampedPercent}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span
                      className={`font-mono tabular-nums font-medium ${
                        item.remaining >= 0 ? 'text-slate-600' : 'text-red-600'
                      }`}
                    >
                      {item.remaining >= 0
                        ? `${formatCurrency(item.remaining, currency)} remaining`
                        : `${formatCurrency(
                            Math.abs(item.remaining),
                            currency
                          )} over limit`}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Unbudgeted Expenses Hint */}
      {!loading && unbudgetedCategories.length > 0 && (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-sm font-bold text-slate-950">
            Unbudgeted Expense Categories in {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="mt-1 text-xs text-slate-500 mb-4">
            You recorded expenses in these categories without a monthly limit yet.
          </p>
          <div className="divide-y divide-slate-100">
            {unbudgetedCategories.map((cat) => (
              <div
                key={cat.category}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="flex items-center gap-3 text-sm">
                  <span className="font-semibold text-slate-900">
                    {cat.category}
                  </span>
                  <span className="text-xs text-slate-500">
                    {cat.count} {cat.count === 1 ? 'transaction' : 'transactions'}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(cat.amount, currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openCreateModal(cat.category)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                  >
                    Set Budget
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Create / Edit Budget Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="budget-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <h2
                id="budget-modal-title"
                className="font-display text-lg font-bold text-slate-950"
              >
                {editingBudget ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={submitting}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="budget-category"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Expense Category
                </label>
                <select
                  id="budget-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {EXPENSE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  {!EXPENSE_CATEGORIES.includes(category as never) && category && (
                    <option value={category}>{category}</option>
                  )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="budget-month-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Month (YYYY-MM)
                </label>
                <input
                  id="budget-month-input"
                  type="month"
                  required
                  value={budgetMonth}
                  onChange={(e) => setBudgetMonth(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="budget-limit"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Monthly Spending Limit
                </label>
                <input
                  id="budget-limit"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={monthlyLimit}
                  onChange={(e) => setMonthlyLimit(e.target.value)}
                  placeholder="500.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting
                      ? 'Saving...'
                      : editingBudget
                      ? 'Save Changes'
                      : 'Save Budget'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete monthly budget"
        description={
          deleteTarget
            ? `Remove the ${deleteTarget.category} budget for ${formatMonthLabel(
                deleteTarget.month
              )} (${formatCurrency(
                deleteTarget.monthly_limit,
                currency
              )})? Your transaction history will not be deleted.`
            : ''
        }
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </DashboardLayout>
  );
}
