import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SupabaseConfigNotice } from '../components/SupabaseConfigNotice';

export function ForgotPasswordPage() {
  const { resetPasswordForEmail, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  if (!isConfigured) {
    return <SupabaseConfigNotice />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    const { error } = await resetPasswordForEmail(email);
    setSubmitting(false);

    if (error) {
      setErrorMsg(error);
      return;
    }

    setSent(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/login"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-950 transition-colors mb-8"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Sign In</span>
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          {sent ? (
            <div className="text-center py-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 mb-3" />
              <h1 className="font-display text-xl font-bold text-slate-950">
                Reset link sent
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                If an account exists for{' '}
                <span className="font-semibold text-slate-900">{email}</span>, a
                password recovery link has been dispatched to your inbox.
              </p>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center justify-center rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                Return to Sign In
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950">
                  Reset your password
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Enter the email associated with your SpendSense-AI account and we
                  will send a recovery link.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label
                    htmlFor="reset-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {submitting ? 'Sending recovery link...' : 'Send Reset Link'}
                  </span>
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      <p className="mt-8 text-center text-xs text-slate-400">
        SpendSense-AI · Account Recovery
      </p>
    </div>
  );
}
