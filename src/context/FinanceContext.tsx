import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useAuth } from './AuthContext';
import { supabase } from '../lib/supabase';
import { normalizeBudget, normalizeTransaction } from '../lib/finance';
import type {
  BudgetInput,
  BudgetRecord,
  TransactionInput,
  TransactionRecord,
} from '../types/finance';

export type RealtimeConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'interrupted';

interface MutationResult<T = void> {
  data?: T;
  error: string | null;
}

interface FinanceContextValue {
  transactions: TransactionRecord[];
  budgets: BudgetRecord[];
  loading: boolean;
  error: string | null;
  schemaMissing: boolean;
  realtimeState: RealtimeConnectionState;
  refreshData: () => Promise<void>;
  addTransaction: (input: TransactionInput) => Promise<MutationResult<TransactionRecord>>;
  updateTransaction: (
    id: string,
    input: TransactionInput
  ) => Promise<MutationResult<TransactionRecord>>;
  deleteTransaction: (id: string) => Promise<MutationResult>;
  addBudget: (input: BudgetInput) => Promise<MutationResult<BudgetRecord>>;
  updateBudget: (
    id: string,
    input: BudgetInput
  ) => Promise<MutationResult<BudgetRecord>>;
  deleteBudget: (id: string) => Promise<MutationResult>;
}

const FinanceContext = createContext<FinanceContextValue | undefined>(undefined);

function sortTransactions(list: TransactionRecord[]): TransactionRecord[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.created_at.localeCompare(a.created_at);
  });
}

function sortBudgets(list: BudgetRecord[]): BudgetRecord[] {
  return [...list].sort((a, b) => {
    if (a.month !== b.month) return b.month.localeCompare(a.month);
    return a.category.localeCompare(b.category);
  });
}

function mapDatabaseError(err: { code?: string; message?: string } | null): string {
  if (!err) return 'Database operation failed.';
  if (err.code === '23505') {
    return 'A budget for this category and month already exists.';
  }
  if (err.code === '42501') {
    return 'Permission denied by database security policy. Please verify your session.';
  }
  if (err.code === 'PGRST301' || err.message?.toLowerCase().includes('jwt')) {
    return 'Your session has expired. Please sign in again.';
  }
  return err.message || 'Database request failed. Please try again.';
}

function isMissingSchemaError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  const code = String(err.code ?? '');
  const msg = String(err.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === '42P01' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState<boolean>(false);
  const [realtimeState, setRealtimeState] =
    useState<RealtimeConnectionState>('idle');
  const [channelEpoch, setChannelEpoch] = useState(0);

  const fetchAll = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!supabase || !user) {
        setTransactions([]);
        setBudgets([]);
        setLoading(false);
        setError(null);
        return;
      }

      if (!options?.silent) {
        setLoading(true);
      }
      setError(null);
      setSchemaMissing(false);

      try {
        const [txRes, budgetRes] = await Promise.all([
          supabase
            .from('transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('date', { ascending: false })
            .order('created_at', { ascending: false }),
          supabase
            .from('budgets')
            .select('*')
            .eq('user_id', user.id)
            .order('month', { ascending: false })
            .order('category', { ascending: true }),
        ]);

        if (txRes.error) {
          setSchemaMissing(isMissingSchemaError(txRes.error));
          setError(mapDatabaseError(txRes.error));
          if (!options?.silent) setLoading(false);
          return;
        }
        if (budgetRes.error) {
          setSchemaMissing(isMissingSchemaError(budgetRes.error));
          setError(mapDatabaseError(budgetRes.error));
          if (!options?.silent) setLoading(false);
          return;
        }

        const normalizedTx = (txRes.data ?? []).map((row) =>
          normalizeTransaction(row as Record<string, unknown>)
        );
        const normalizedBudgets = (budgetRes.data ?? []).map((row) =>
          normalizeBudget(row as Record<string, unknown>)
        );

        setTransactions(sortTransactions(normalizedTx));
        setBudgets(sortBudgets(normalizedBudgets));
      } catch {
        setError(
          'Unable to reach Supabase database. Check your network connection.'
        );
      } finally {
        if (!options?.silent) setLoading(false);
      }
    },
    [user]
  );

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  // Keep workspace silently in sync when returning to the browser tab
  useEffect(() => {
    if (!supabase || !user) return;
    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchAll({ silent: true });
      }
    };
    window.addEventListener('focus', handleFocusOrVisible);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    return () => {
      window.removeEventListener('focus', handleFocusOrVisible);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
    };
  }, [user, fetchAll]);

  useEffect(() => {
    if (!supabase || !user) {
      setRealtimeState('idle');
      return;
    }

    const client = supabase;
    let disposed = false;
    let retryTimer: number | null = null;
    setRealtimeState('connecting');

    const channel = client
      .channel(`spendsense-sync-${user.id}-${channelEpoch}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'transactions',
        },
        (payload) => {
          try {
            if (payload.eventType === 'INSERT' && payload.new) {
              const record = normalizeTransaction(
                payload.new as Record<string, unknown>
              );
              if (record.user_id !== user.id) return;
              setTransactions((prev) => {
                if (prev.some((item) => item.id === record.id)) {
                  return sortTransactions(
                    prev.map((item) => (item.id === record.id ? record : item))
                  );
                }
                return sortTransactions([record, ...prev]);
              });
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const record = normalizeTransaction(
                payload.new as Record<string, unknown>
              );
              if (record.user_id !== user.id) return;
              setTransactions((prev) =>
                sortTransactions(
                  prev.map((item) => (item.id === record.id ? record : item))
                )
              );
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const deletedId = String(
                (payload.old as Record<string, unknown>).id ?? ''
              );
              if (deletedId) {
                setTransactions((prev) =>
                  prev.filter((item) => item.id !== deletedId)
                );
              }
            }
          } catch {
            // Protect React state against unexpected payload shapes
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'budgets',
        },
        (payload) => {
          try {
            if (payload.eventType === 'INSERT' && payload.new) {
              const record = normalizeBudget(
                payload.new as Record<string, unknown>
              );
              if (record.user_id !== user.id) return;
              setBudgets((prev) => {
                if (prev.some((item) => item.id === record.id)) {
                  return sortBudgets(
                    prev.map((item) => (item.id === record.id ? record : item))
                  );
                }
                return sortBudgets([record, ...prev]);
              });
            } else if (payload.eventType === 'UPDATE' && payload.new) {
              const record = normalizeBudget(
                payload.new as Record<string, unknown>
              );
              if (record.user_id !== user.id) return;
              setBudgets((prev) =>
                sortBudgets(
                  prev.map((item) => (item.id === record.id ? record : item))
                )
              );
            } else if (payload.eventType === 'DELETE' && payload.old) {
              const deletedId = String(
                (payload.old as Record<string, unknown>).id ?? ''
              );
              if (deletedId) {
                setBudgets((prev) =>
                  prev.filter((item) => item.id !== deletedId)
                );
              }
            }
          } catch {
            // Protect React state against unexpected payload shapes
          }
        }
      )
      .subscribe((status) => {
        if (disposed) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeState('connected');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setRealtimeState('interrupted');
          if (retryTimer === null) {
            retryTimer = window.setTimeout(() => {
              if (!disposed) {
                setChannelEpoch((n) => n + 1);
                void fetchAll({ silent: true });
              }
            }, 8000);
          }
        } else if (status === 'CLOSED') {
          setRealtimeState('idle');
        }
      });

    return () => {
      disposed = true;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      void client.removeChannel(channel);
    };
  }, [user, channelEpoch, fetchAll]);

  const refreshData = useCallback(async () => {
    setChannelEpoch((n) => n + 1);
    await fetchAll();
  }, [fetchAll]);

  const addTransaction = useCallback(
    async (
      input: TransactionInput
    ): Promise<MutationResult<TransactionRecord>> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to add transactions.' };
      }

      const trimmedTitle = input.title.trim();
      const amount = Number(input.amount);
      if (!trimmedTitle) return { error: 'Title is required.' };
      if (!Number.isFinite(amount) || amount <= 0) {
        return { error: 'Amount must be greater than zero.' };
      }
      if (!input.category.trim()) return { error: 'Category is required.' };
      if (!input.date) return { error: 'Date is required.' };
      if (input.kind !== 'income' && input.kind !== 'expense') {
        return { error: 'Transaction type must be income or expense.' };
      }

      const { data, error: dbError } = await supabase
        .from('transactions')
        .insert({
          user_id: user.id,
          title: trimmedTitle,
          amount,
          kind: input.kind,
          category: input.category.trim(),
          date: input.date,
          note: input.note?.trim() || null,
        })
        .select()
        .single();

      if (dbError || !data) {
        return { error: mapDatabaseError(dbError) };
      }

      const record = normalizeTransaction(data as Record<string, unknown>);
      setTransactions((prev) => {
        if (prev.some((item) => item.id === record.id)) return prev;
        return sortTransactions([record, ...prev]);
      });

      return { data: record, error: null };
    },
    [user]
  );

  const updateTransaction = useCallback(
    async (
      id: string,
      input: TransactionInput
    ): Promise<MutationResult<TransactionRecord>> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to update transactions.' };
      }

      const trimmedTitle = input.title.trim();
      const amount = Number(input.amount);
      if (!trimmedTitle) return { error: 'Title is required.' };
      if (!Number.isFinite(amount) || amount <= 0) {
        return { error: 'Amount must be greater than zero.' };
      }
      if (!input.category.trim()) return { error: 'Category is required.' };
      if (!input.date) return { error: 'Date is required.' };

      const { data, error: dbError } = await supabase
        .from('transactions')
        .update({
          title: trimmedTitle,
          amount,
          kind: input.kind,
          category: input.category.trim(),
          date: input.date,
          note: input.note?.trim() || null,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (dbError || !data) {
        return { error: mapDatabaseError(dbError) };
      }

      const record = normalizeTransaction(data as Record<string, unknown>);
      setTransactions((prev) =>
        sortTransactions(prev.map((item) => (item.id === record.id ? record : item)))
      );

      return { data: record, error: null };
    },
    [user]
  );

  const deleteTransaction = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to delete transactions.' };
      }

      const { error: dbError } = await supabase
        .from('transactions')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (dbError) {
        return { error: mapDatabaseError(dbError) };
      }

      setTransactions((prev) => prev.filter((item) => item.id !== id));
      return { error: null };
    },
    [user]
  );

  const addBudget = useCallback(
    async (input: BudgetInput): Promise<MutationResult<BudgetRecord>> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to create budgets.' };
      }

      const limit = Number(input.monthly_limit);
      const category = input.category.trim();
      const month = input.month.trim().slice(0, 7);

      if (!category) return { error: 'Category is required.' };
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return { error: 'Month must use YYYY-MM format.' };
      }
      if (!Number.isFinite(limit) || limit <= 0) {
        return { error: 'Monthly limit must be greater than zero.' };
      }

      // Duplicate prevention in local cache + remote DB check
      const localDuplicate = budgets.some(
        (b) =>
          b.month === month &&
          b.category.toLowerCase() === category.toLowerCase()
      );
      if (localDuplicate) {
        return {
          error: `A budget for ${category} in ${month} already exists. Edit the existing budget instead.`,
        };
      }

      const { data: existing, error: checkErr } = await supabase
        .from('budgets')
        .select('id')
        .eq('user_id', user.id)
        .eq('month', month)
        .eq('category', category)
        .maybeSingle();

      if (checkErr) {
        return { error: mapDatabaseError(checkErr) };
      }
      if (existing) {
        return {
          error: `A budget for ${category} in ${month} already exists.`,
        };
      }

      const { data, error: dbError } = await supabase
        .from('budgets')
        .insert({
          user_id: user.id,
          category,
          monthly_limit: limit,
          month,
        })
        .select()
        .single();

      if (dbError || !data) {
        return { error: mapDatabaseError(dbError) };
      }

      const record = normalizeBudget(data as Record<string, unknown>);
      setBudgets((prev) => {
        if (prev.some((item) => item.id === record.id)) return prev;
        return sortBudgets([record, ...prev]);
      });

      return { data: record, error: null };
    },
    [user, budgets]
  );

  const updateBudget = useCallback(
    async (
      id: string,
      input: BudgetInput
    ): Promise<MutationResult<BudgetRecord>> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to update budgets.' };
      }

      const limit = Number(input.monthly_limit);
      const category = input.category.trim();
      const month = input.month.trim().slice(0, 7);

      if (!category) return { error: 'Category is required.' };
      if (!/^\d{4}-\d{2}$/.test(month)) {
        return { error: 'Month must use YYYY-MM format.' };
      }
      if (!Number.isFinite(limit) || limit <= 0) {
        return { error: 'Monthly limit must be greater than zero.' };
      }

      const duplicateOther = budgets.some(
        (b) =>
          b.id !== id &&
          b.month === month &&
          b.category.toLowerCase() === category.toLowerCase()
      );
      if (duplicateOther) {
        return {
          error: `Another budget for ${category} in ${month} already exists.`,
        };
      }

      const { data, error: dbError } = await supabase
        .from('budgets')
        .update({
          category,
          monthly_limit: limit,
          month,
        })
        .eq('id', id)
        .eq('user_id', user.id)
        .select()
        .single();

      if (dbError || !data) {
        return { error: mapDatabaseError(dbError) };
      }

      const record = normalizeBudget(data as Record<string, unknown>);
      setBudgets((prev) =>
        sortBudgets(prev.map((item) => (item.id === record.id ? record : item)))
      );

      return { data: record, error: null };
    },
    [user, budgets]
  );

  const deleteBudget = useCallback(
    async (id: string): Promise<MutationResult> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to delete budgets.' };
      }

      const { error: dbError } = await supabase
        .from('budgets')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (dbError) {
        return { error: mapDatabaseError(dbError) };
      }

      setBudgets((prev) => prev.filter((item) => item.id !== id));
      return { error: null };
    },
    [user]
  );

  const value = useMemo<FinanceContextValue>(
    () => ({
      transactions,
      budgets,
      loading,
      error,
      schemaMissing,
      realtimeState,
      refreshData,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addBudget,
      updateBudget,
      deleteBudget,
    }),
    [
      transactions,
      budgets,
      loading,
      error,
      schemaMissing,
      realtimeState,
      refreshData,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addBudget,
      updateBudget,
      deleteBudget,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance() {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return ctx;
}
