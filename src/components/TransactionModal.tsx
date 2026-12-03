import React, { useEffect, useState } from 'react';
import { AlertCircle, Globe, Loader2, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  SUPPORTED_CURRENCIES,
  type TransactionInput,
  type TransactionKind,
  type TransactionRecord,
} from '../types/finance';
import { convertAmount, fetchExchangeRates } from '../lib/currency';
import { getTodayISO } from '../lib/finance';
import { useAuth } from '../context/AuthContext';
import { useFinance } from '../context/FinanceContext';
import { useToast } from '../context/ToastContext';

interface TransactionModalProps {
  open: boolean;
  initialTransaction?: TransactionRecord | null;
  defaultKind?: TransactionKind;
  onClose: () => void;
}

export function TransactionModal({
  open,
  initialTransaction = null,
  defaultKind = 'expense',
  onClose,
}: TransactionModalProps) {
  const { profile } = useAuth();
  const { addTransaction, updateTransaction } = useFinance();
  const { showToast } = useToast();

  const accountCurrency = profile?.currency || 'USD';

  const [kind, setKind] = useState<TransactionKind>(defaultKind);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('Food');
  const [date, setDate] = useState(getTodayISO());
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [fxOpen, setFxOpen] = useState(false);
  const [foreignCurrency, setForeignCurrency] = useState(
    accountCurrency === 'EUR' ? 'USD' : 'EUR'
  );
  const [foreignAmount, setForeignAmount] = useState('');
  const [fxLoading, setFxLoading] = useState(false);
  const [fxRateInfo, setFxRateInfo] = useState<string | null>(null);
  const [fxError, setFxError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setFxOpen(false);
    setForeignAmount('');
    setFxRateInfo(null);
    setFxError(null);
    setForeignCurrency(accountCurrency === 'EUR' ? 'USD' : 'EUR');
    if (initialTransaction) {
      setKind(initialTransaction.kind);
      setTitle(initialTransaction.title);
      setAmount(String(initialTransaction.amount));
      setCategory(initialTransaction.category);
      setDate(initialTransaction.date);
      setNote(initialTransaction.note ?? '');
    } else {
      setKind(defaultKind);
      setTitle('');
      setAmount('');
      setCategory(
        defaultKind === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]
      );
      setDate(getTodayISO());
      setNote('');
    }
  }, [open, initialTransaction, defaultKind, accountCurrency]);

  const handleConvertCurrency = async (
    rawForeignAmount: string,
    sourceCurrency: string
  ) => {
    setForeignAmount(rawForeignAmount);
    setForeignCurrency(sourceCurrency);
    setFxError(null);

    const parsed = Number(rawForeignAmount);
    if (!rawForeignAmount || !Number.isFinite(parsed) || parsed <= 0) {
      setFxRateInfo(null);
      return;
    }

    if (sourceCurrency === accountCurrency) {
      setAmount(parsed.toFixed(2));
      setFxRateInfo(`1 ${sourceCurrency} = 1 ${accountCurrency}`);
      return;
    }

    setFxLoading(true);
    const fx = await fetchExchangeRates(accountCurrency);
    setFxLoading(false);

    if (fx.error && Object.keys(fx.rates).length <= 1) {
      setFxError(fx.error);
      return;
    }

    const converted = convertAmount(
      parsed,
      sourceCurrency,
      accountCurrency,
      fx.rates,
      fx.base
    );

    if (converted === null) {
      setFxError(`Rate unavailable for ${sourceCurrency} to ${accountCurrency}.`);
      return;
    }

    const unitRate = convertAmount(
      1,
      sourceCurrency,
      accountCurrency,
      fx.rates,
      fx.base
    );
    setAmount(converted.toFixed(2));
    if (unitRate !== null) {
      setFxRateInfo(
        `1 ${sourceCurrency} = ${unitRate.toFixed(4)} ${accountCurrency}`
      );
    }
  };

  if (!open) return null;

  const categories =
    kind === 'income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];

  const handleKindChange = (nextKind: TransactionKind) => {
    setKind(nextKind);
    const validCategories =
      nextKind === 'income' ? [...INCOME_CATEGORIES] : [...EXPENSE_CATEGORIES];
    if (!validCategories.includes(category as never)) {
      setCategory(validCategories[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const parsedAmount = Number(amount);
    if (!title.trim()) {
      setErrorMsg('Transaction title is required.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg('Amount must be greater than zero.');
      return;
    }
    if (!category) {
      setErrorMsg('Please select a category.');
      return;
    }
    if (!date) {
      setErrorMsg('Please choose a transaction date.');
      return;
    }

    const payload: TransactionInput = {
      title: title.trim(),
      amount: Number(parsedAmount.toFixed(2)),
      kind,
      category,
      date,
      note: note.trim() ? note.trim() : null,
    };

    setSubmitting(true);
    const result = initialTransaction
      ? await updateTransaction(initialTransaction.id, payload)
      : await addTransaction(payload);
    setSubmitting(false);

    if (result.error) {
      setErrorMsg(result.error);
      return;
    }

    showToast(
      initialTransaction ? 'Transaction updated' : 'Transaction recorded',
      'success',
      `${payload.title} (${payload.kind === 'income' ? '+' : '-'}${payload.amount.toFixed(2)})`
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
          <h2
            id="tx-modal-title"
            className="font-display text-lg font-bold text-slate-950"
          >
            {initialTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* Transaction Type Segmented Selector */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1.5">
              Transaction type
            </span>
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => handleKindChange('expense')}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  kind === 'expense'
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => handleKindChange('income')}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  kind === 'income'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-title"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Title
            </label>
            <input
              id="tx-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'income'
                  ? 'e.g. Monthly Salary, Freelance Invoice'
                  : 'e.g. Grocery Market, Metro Pass'
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="tx-amount"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Amount ({accountCurrency})
                </label>
                <button
                  type="button"
                  onClick={() => setFxOpen((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:text-blue-800"
                >
                  <Globe className="h-3 w-3" />
                  <span>{fxOpen ? 'Hide FX' : 'Other currency'}</span>
                </button>
              </div>
              <input
                id="tx-amount"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Date
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>
          </div>

          {fxOpen && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Live International Currency Conversion
                </span>
                {fxLoading && (
                  <span className="inline-flex items-center gap-1 text-slate-500">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Fetching rate...
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label="Foreign currency"
                  value={foreignCurrency}
                  onChange={(e) =>
                    void handleConvertCurrency(foreignAmount, e.target.value)
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  aria-label="Foreign currency amount"
                  value={foreignAmount}
                  onChange={(e) =>
                    void handleConvertCurrency(e.target.value, foreignCurrency)
                  }
                  placeholder={`Amount in ${foreignCurrency}`}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900"
                />
              </div>
              {fxRateInfo && !fxError && (
                <p className="text-[11px] font-mono text-slate-600">
                  Live rate: {fxRateInfo}
                </p>
              )}
              {fxError && (
                <p className="text-[11px] text-amber-700">{fxError}</p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="tx-category"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Category
            </label>
            <select
              id="tx-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              {!categories.includes(category as never) && category && (
                <option value={category}>{category}</option>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="tx-note"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="tx-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add any reference details or receipt notes"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? 'Saving...'
                  : initialTransaction
                  ? 'Save Changes'
                  : 'Save Transaction'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
