import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { AuthError, Session, User } from '@supabase/supabase-js';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from '../lib/supabase';
import type { UserProfile } from '../types/finance';

interface ProfileUpdatePayload {
  display_name: string;
  currency: string;
  monthly_savings_goal: number | null;
}

interface AuthResult {
  error: string | null;
  requiresEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  sessionExpiredMessage: string | null;
  clearSessionExpiredMessage: () => void;
  isConfigured: boolean;
  configError: string | null;
  signUp: (email: string, password: string, displayName: string) => Promise<AuthResult>;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<{ error: string | null }>;
  resetPasswordForEmail: (email: string) => Promise<AuthResult>;
  updatePassword: (newPassword: string) => Promise<AuthResult>;
  updateProfile: (payload: ProfileUpdatePayload) => Promise<AuthResult>;
  updateCurrency: (currency: string) => Promise<AuthResult>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function mapAuthError(error: AuthError | Error | unknown): string {
  if (!error) return 'An unexpected authentication error occurred.';
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : String(error);

  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please verify your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address using the link sent to your inbox before signing in.';
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email address already exists. Try signing in instead.';
  }
  if (lower.includes('password should be at least')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('invalid path')) {
    return 'Invalid Supabase Project URL path. Verify VITE_SUPABASE_URL is your root API URL (https://<project-ref>.supabase.co) from Project Settings → API, with no /auth/v1 or dashboard path.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Network error while connecting to authentication service. Check your connection and try again.';
  }
  return message;
}

function deriveFallbackProfile(user: User): UserProfile {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const rawName =
    typeof meta.display_name === 'string' && meta.display_name.trim()
      ? meta.display_name.trim()
      : typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : user.email?.split('@')[0] ?? 'User';

  const currency =
    typeof meta.currency === 'string' && meta.currency.trim()
      ? meta.currency.trim()
      : 'USD';

  const goal =
    typeof meta.monthly_savings_goal === 'number' &&
    Number.isFinite(meta.monthly_savings_goal)
      ? meta.monthly_savings_goal
      : null;

  return {
    id: user.id,
    email: user.email ?? '',
    display_name: rawName,
    currency,
    monthly_savings_goal: goal,
    created_at: user.created_at,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState<string | null>(
    null
  );

  const syncProfileFromDb = useCallback(async (authUser: User) => {
    const fallback = deriveFallbackProfile(authUser);
    setProfile(fallback);

    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, display_name, currency, monthly_savings_goal')
        .eq('id', authUser.id)
        .maybeSingle();

      if (error) {
        // If optional profiles table doesn't exist yet in existing DB, silently use auth metadata
        return;
      }
      if (data) {
        setProfile({
          id: authUser.id,
          email: authUser.email ?? '',
          display_name:
            typeof data.display_name === 'string' && data.display_name.trim()
              ? data.display_name.trim()
              : fallback.display_name,
          currency:
            typeof data.currency === 'string' && data.currency.trim()
              ? data.currency.trim()
              : fallback.currency,
          monthly_savings_goal:
            data.monthly_savings_goal !== null &&
            data.monthly_savings_goal !== undefined
              ? Number(data.monthly_savings_goal)
              : fallback.monthly_savings_goal,
          created_at: authUser.created_at,
        });
      }
    } catch {
      // Non-blocking fallback
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    const client = supabase;
    let mounted = true;
    let manualSignOut = false;

    const init = async () => {
      try {
        const { data, error } = await client.auth.getSession();
        if (!mounted) return;
        if (error) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setSessionExpiredMessage(
            'Your previous session could not be restored. Please sign in again.'
          );
        } else {
          setSession(data.session);
          setUser(data.session?.user ?? null);
          if (data.session?.user) {
            await syncProfileFromDb(data.session.user);
          }
        }
      } catch {
        if (mounted) {
          setSession(null);
          setUser(null);
          setProfile(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void init();

    const { data: listener } = client.auth.onAuthStateChange(
      async (event, nextSession) => {
        if (!mounted) return;

        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setProfile(null);
          if (!manualSignOut) {
            // Only show expiration notice if session dropped unexpectedly while active
            setSessionExpiredMessage((prev) => prev);
          }
          manualSignOut = false;
          return;
        }

        if (event === 'TOKEN_REFRESHED' && !nextSession) {
          setSession(null);
          setUser(null);
          setProfile(null);
          setSessionExpiredMessage('Your session expired. Please sign in again.');
          return;
        }

        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (nextSession?.user) {
          setSessionExpiredMessage(null);
          await syncProfileFromDb(nextSession.user);
        } else {
          setProfile(null);
        }
      }
    );

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [syncProfileFromDb]);

  // Real-time sync for optional profiles table (currency & display name across devices)
  useEffect(() => {
    if (!supabase || !user) return;
    const client = supabase;

    const channel = client
      .channel(`spendsense-profile-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
        },
        (payload) => {
          try {
            const row = payload.new as Record<string, unknown> | undefined;
            if (!row || String(row.id ?? '') !== user.id) return;
            setProfile((prev) =>
              prev
                ? {
                    ...prev,
                    display_name:
                      typeof row.display_name === 'string' &&
                      row.display_name.trim()
                        ? row.display_name.trim()
                        : prev.display_name,
                    currency:
                      typeof row.currency === 'string' && row.currency.trim()
                        ? row.currency.trim().toUpperCase()
                        : prev.currency,
                    monthly_savings_goal:
                      row.monthly_savings_goal !== null &&
                      row.monthly_savings_goal !== undefined
                        ? Number(row.monthly_savings_goal)
                        : prev.monthly_savings_goal,
                  }
                : prev
            );
          } catch {
            // Safe ignore
          }
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [user]);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' };
      }

      const trimmedName = displayName.trim();
      const trimmedEmail = email.trim();

      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
          data: {
            display_name: trimmedName,
            full_name: trimmedName,
            currency: 'USD',
          },
        },
      });

      if (error) {
        return { error: mapAuthError(error) };
      }

      // If email confirmation is disabled, Supabase returns an active session immediately.
      if (data.session && data.user) {
        // Attempt optional profile insert without blocking
        try {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            display_name: trimmedName,
            currency: 'USD',
          });
        } catch {
          // Optional table
        }
        return { error: null, requiresEmailConfirmation: false };
      }

      return { error: null, requiresEmailConfirmation: true };
    },
    []
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' };
      }

      setSessionExpiredMessage(null);
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { error: mapAuthError(error) };
      }

      if (data.user) {
        await syncProfileFromDb(data.user);
      }

      return { error: null };
    },
    [syncProfileFromDb]
  );

  const signOut = useCallback(async () => {
    if (!supabase) return { error: null };
    const { error } = await supabase.auth.signOut();
    if (error) {
      return { error: mapAuthError(error) };
    }
    setSession(null);
    setUser(null);
    setProfile(null);
    setSessionExpiredMessage(null);
    return { error: null };
  }, []);

  const resetPasswordForEmail = useCallback(
    async (email: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' };
      }
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        return { error: mapAuthError(error) };
      }
      return { error: null };
    },
    []
  );

  const updatePassword = useCallback(
    async (newPassword: string): Promise<AuthResult> => {
      if (!supabase) {
        return { error: supabaseConfigError ?? 'Supabase is not configured.' };
      }
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        return { error: mapAuthError(error) };
      }
      return { error: null };
    },
    []
  );

  const updateProfile = useCallback(
    async (payload: ProfileUpdatePayload): Promise<AuthResult> => {
      if (!supabase || !user) {
        return { error: 'You must be signed in to update your profile.' };
      }

      const cleanName = payload.display_name.trim();
      const { data, error } = await supabase.auth.updateUser({
        data: {
          display_name: cleanName,
          full_name: cleanName,
          currency: payload.currency,
          monthly_savings_goal: payload.monthly_savings_goal,
        },
      });

      if (error) {
        return { error: mapAuthError(error) };
      }

      // Sync with optional profiles table if it exists
      try {
        await supabase.from('profiles').upsert({
          id: user.id,
          display_name: cleanName,
          currency: payload.currency,
          monthly_savings_goal: payload.monthly_savings_goal,
          updated_at: new Date().toISOString(),
        });
      } catch {
        // Profiles table is optional for existing SpendSense-AI databases
      }

      const updatedUser = data.user ?? user;
      setUser(updatedUser);
      setProfile({
        id: updatedUser.id,
        email: updatedUser.email ?? '',
        display_name: cleanName,
        currency: payload.currency,
        monthly_savings_goal: payload.monthly_savings_goal,
        created_at: updatedUser.created_at,
      });

      return { error: null };
    },
    [user]
  );

  const updateCurrency = useCallback(
    async (currencyCode: string): Promise<AuthResult> => {
      const normalized = currencyCode.trim().toUpperCase();
      if (!normalized) return { error: 'Invalid currency code.' };
      const currentName =
        profile?.display_name || user?.email?.split('@')[0] || 'User';
      return updateProfile({
        display_name: currentName,
        currency: normalized,
        monthly_savings_goal: profile?.monthly_savings_goal ?? null,
      });
    },
    [profile, user, updateProfile]
  );

  const clearSessionExpiredMessage = useCallback(() => {
    setSessionExpiredMessage(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      profile,
      loading,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      isConfigured: isSupabaseConfigured,
      configError: supabaseConfigError,
      signUp,
      signIn,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      updateProfile,
      updateCurrency,
    }),
    [
      user,
      session,
      profile,
      loading,
      sessionExpiredMessage,
      clearSessionExpiredMessage,
      signUp,
      signIn,
      signOut,
      resetPasswordForEmail,
      updatePassword,
      updateProfile,
      updateCurrency,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
