import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function readEnv(key: string): string {
  const env = import.meta.env as Record<string, string | undefined>;
  const value = env[key];
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']+|["']+$/g, '').trim();
}

const rawSupabaseUrl =
  readEnv('VITE_SUPABASE_URL') || readEnv('NEXT_PUBLIC_SUPABASE_URL');

const supabaseAnonKey =
  readEnv('VITE_SUPABASE_ANON_KEY') ||
  readEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
  readEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
  readEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

function analyzeSupabaseUrl(raw: string): {
  normalizedUrl: string | null;
  error: string | null;
} {
  if (!raw) {
    return {
      normalizedUrl: null,
      error:
        'Missing Supabase project URL. Set VITE_SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL) in your environment.',
    };
  }

  if (raw.startsWith('sb_') || raw.startsWith('eyJ')) {
    return {
      normalizedUrl: null,
      error:
        'A Supabase API key was entered in VITE_SUPABASE_URL. Put that key in VITE_SUPABASE_ANON_KEY instead, and set VITE_SUPABASE_URL to your Project URL (https://<project-ref>.supabase.co).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return {
      normalizedUrl: null,
      error:
        'Invalid Supabase project URL. Expected a valid URL such as https://your-project-id.supabase.co.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      normalizedUrl: null,
      error:
        'Invalid Supabase project URL protocol. Expected https://your-project-id.supabase.co.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (host === 'supabase.com' || host === 'app.supabase.com') {
    return {
      normalizedUrl: null,
      error:
        'You entered the Supabase Dashboard URL (supabase.com/dashboard/...). Replace it with your Project API URL from Project Settings → API (format: https://<project-ref>.supabase.co).',
    };
  }

  // Strip any accidental subpath (e.g. /auth/v1, /rest/v1, trailing slash) so
  // @supabase/supabase-js always builds valid /auth/v1 and /rest/v1 endpoints.
  return {
    normalizedUrl: parsed.origin,
    error: null,
  };
}

const urlAnalysis = analyzeSupabaseUrl(rawSupabaseUrl);

export const isSupabaseConfigured =
  Boolean(urlAnalysis.normalizedUrl) && supabaseAnonKey.length > 0;

export const supabaseConfigError = urlAnalysis.error
  ? urlAnalysis.error
  : !supabaseAnonKey
  ? 'Missing Supabase publishable/anon key. Set VITE_SUPABASE_ANON_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY) in your environment.'
  : null;

export const supabase: SupabaseClient | null =
  isSupabaseConfigured && urlAnalysis.normalizedUrl
    ? createClient(urlAnalysis.normalizedUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
        realtime: {
          params: {
            eventsPerSecond: 10,
          },
        },
      })
    : null;
