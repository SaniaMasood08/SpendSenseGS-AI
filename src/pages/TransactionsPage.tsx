import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DashboardLayout } from '../components/DashboardLayout';
import { TransactionModal } from '../components/TransactionModal';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';
import {
  downloadTransactionsCsv,
  formatCurrency,
  formatDateLabel,
} from '../lib/finance';
import {
  ALL_CATEGORIES,
  type TransactionKind,
  type TransactionRecord,
  type TransactionSortField,
} from '../types/finance';

export function TransactionsPage() {
  const { profile } = useAuth();
  const { transactions, loading, deleteTransaction } = useFinance();
  const { showToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionKind>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState<TransactionSortField>('date_desc');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionRecord | null>(null);
  const [defaultKind, setDefaultKind] = useState<TransactionKind>('expense');

  const [deleteTarget, setDeleteTarget] = useState<TransactionRecord | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const currency = profile?.currency || 'USD';

  const availableCategories = useMemo(() => {
    const set = new Set<string>(ALL_CATEGORIES);
    for (const tx of transactions) {
      if (tx.category) set.add(tx.category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.kind !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) {
        return false;
      }
      if (startDate && tx.date < startDate) return false;
      if (endDate && tx.date > endDate) return false;
      if (q) {
        const matchTitle = tx.title.toLowerCase().includes(q);
        const matchCat = tx.category.toLowerCase().includes(q);
        const matchNote = (tx.note ?? '').toLowerCase().includes(q);
        if (!matchTitle && !matchCat && !matchNote) return false;
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'date_desc':
          return a.date !== b.date
            ? b.date.localeCompare(a.date)
            : b.created_at.localeCompare(a.created_at);
        case 'date_asc':
          return a.date !== b.date
            ? a.date.localeCompare(b.date)
            : a.created_at.localeCompare(b.created_at);
        case 'amount_desc':
          return b.amount - a.amount;
        case 'amount_asc':
          return a.amount - b.amount;
        case 'title_asc':
          return a.title.localeCompare(b.title);
      }
    });
  }, [
    transactions,
    searchQuery,
    typeFilter,
    categoryFilter,
    startDate,
    endDate,
    sortBy,
  ]);

  const filteredSummary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const tx of filteredTransactions) {
      if (tx.kind === 'income') income += tx.amount;
      else expenses += tx.amount;
    }
    return { income, expenses, net: income - expenses };
  }, [filteredTransactions]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    startDate !== '' ||
    endDate !== '';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setSortBy('date_desc');
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error } = await deleteTransaction(deleteTarget.id);
    setDeleting(false);

    if (error) {
      showToast('Delete failed', 'error', error);
      return;
    }

    showToast('Transaction deleted', 'success', deleteTarget.title);
    setDeleteTarget(null);
  };

  return (
    <DashboardLayout
      title="Transactions"
      subtitle="Search, filter, edit, and export your income and expense ledger"
    >
      {/* Action Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setDefaultKind('expense');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Add Expense</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setDefaultKind('income');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Add Income</span>
          </button>
        </div>

        <button
          type="button"
          disabled={filteredTransactions.length === 0}
          onClick={() => downloadTransactionsCsv(filteredTransactions)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <section
        aria-label="Filter transactions"
        className="mb-6 rounded-xl border border-slate-200 bg-white p-4 space-y-4"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search */}
          <div className="md:col-span-4 relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search transactions"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, category, or note..."
              className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          {/* Segmented Type Filter */}
          <div className="md:col-span-3 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  typeFilter === t
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Category Filter */}
          <div className="md:col-span-2">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="all">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="md:col-span-3">
            <select
              aria-label="Sort transactions"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as TransactionSortField)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="date_desc">Sort: Newest first</option>
              <option value="date_asc">Sort: Oldest first</option>
              <option value="amount_desc">Sort: Highest amount</option>
              <option value="amount_asc">Sort: Lowest amount</option>
              <option value="title_asc">Sort: Title (A–Z)</option>
            </select>
          </div>
        </div>

        {/* Date Range + Filtered Totals */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-start-date"
                className="text-xs font-medium text-slate-500"
              >
                From
              </label>
              <input
                id="filter-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="filter-end-date"
                className="text-xs font-medium text-slate-500"
              >
                To
              </label>
              <input
                id="filter-end-date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              Showing{' '}
              <strong className="text-slate-950">
                {filteredTransactions.length}
              </strong>{' '}
              of {transactions.length}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Income:{' '}
              <strong className="font-mono text-emerald-700">
                {formatCurrency(filteredSummary.income, currency)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Expenses:{' '}
              <strong className="font-mono text-slate-950">
                {formatCurrency(filteredSummary.expenses, currency)}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Table / Empty / Loading States */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-11 rounded-lg bg-slate-100 animate-pulse"
            />
          ))}
        </div>
      ) : filteredTransactions.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
          <p className="font-display text-base font-bold text-slate-950">
            {transactions.length === 0
              ? 'No transactions recorded yet'
              : 'No transactions match your filters'}
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            {transactions.length === 0
              ? 'Add your first income or expense entry to start building your ledger.'
              : 'Try broadening your search query, category, or date range.'}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            {transactions.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setDefaultKind('expense');
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add First Transaction</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Transaction</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTransactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4 min-w-[200px]">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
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
                          <p className="font-semibold text-slate-950 truncate max-w-xs">
                            {tx.title}
                          </p>
                          {tx.note && (
                            <p className="text-xs text-slate-500 truncate max-w-xs">
                              {tx.note}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          tx.kind === 'income'
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                        }
                      >
                        {tx.kind === 'income' ? 'Income' : 'Expense'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {formatDateLabel(tx.date)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap ${
                        tx.kind === 'income'
                          ? 'text-emerald-700'
                          : 'text-slate-950'
                      }`}
                    >
                      {tx.kind === 'income' ? '+' : '-'}
                      {formatCurrency(tx.amount, currency)}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTx(tx);
                            setModalOpen(true);
                          }}
                          aria-label={`Edit ${tx.title}`}
                          className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(tx)}
                          aria-label={`Delete ${tx.title}`}
                          className="rounded-md p-2 text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TransactionModal
        open={modalOpen}
        initialTransaction={editingTx}
        defaultKind={defaultKind}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transaction"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.title}" (${formatCurrency(
                deleteTarget.amount,
                currency
              )})? This updates your balances and budget utilisation immediately.`
            : ''
        }
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </DashboardLayout>
  );
}
