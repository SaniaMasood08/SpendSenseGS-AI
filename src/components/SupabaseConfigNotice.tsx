import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Database, Terminal } from 'lucide-react';
import { supabaseConfigError } from '../lib/supabase';

export function SupabaseConfigNotice() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="max-w-xl w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors mb-5"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to SpendSense-AI</span>
        </Link>

        <div className="flex items-center gap-3 text-amber-700 mb-4">
          <AlertTriangle className="h-6 w-6 shrink-0" />
          <h1 className="text-xl font-bold text-slate-900">
            Supabase Configuration Required
          </h1>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          {supabaseConfigError ||
            'SpendSense-AI requires your Supabase project URL and publishable/anon key to connect to authentication and PostgreSQL.'}
        </p>

        <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-xs font-mono text-slate-100 mb-5 overflow-x-auto">
          <div className="flex items-center gap-2 text-slate-400 mb-2">
            <Terminal className="h-3.5 w-3.5" />
            <span>
              Environment variables (AI Studio Secrets, .env, or Vercel)
            </span>
          </div>
          <pre className="leading-relaxed">
{`VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key

# Or Next.js-compatible variable names:
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-or-anon-key`}
          </pre>
        </div>

        <div className="space-y-2 text-xs text-slate-600">
          <div className="flex items-start gap-2">
            <Database className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
            <p>
              Find your <strong>Project URL</strong> under{' '}
              <span className="font-semibold text-slate-800">
                Project Settings → Data API
              </span>{' '}
              (or <span className="font-semibold text-slate-800">API</span>) and
              your <strong>Publishable key</strong> (
              <span className="font-mono">sb_publishable_...</span>) under{' '}
              <span className="font-semibold text-slate-800">
                Project Settings → API Keys
              </span>
              . Add them in the AI Studio Secrets panel (or{' '}
              <span className="font-mono">.env</span> / Vercel Environment
              Variables), then reload the preview. Never use your{' '}
              <span className="font-mono">service_role</span> or{' '}
              <span className="font-mono">sb_secret_</span> key in frontend
              variables.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
