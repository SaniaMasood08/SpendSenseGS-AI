import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, LogOut } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDateLabel } from '../lib/finance';
import { SUPPORTED_CURRENCIES } from '../types/finance';

export function SettingsPage() {
  const { user, profile, updateProfile, updatePassword, signOut } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [currency, setCurrency] = useState(profile?.currency ?? 'USD');
  const [savingsGoal, setSavingsGoal] = useState(
    profile?.monthly_savings_goal !== null &&
      profile?.monthly_savings_goal !== undefined
      ? String(profile.monthly_savings_goal)
      : ''
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.display_name);
    setCurrency(profile.currency);
    setSavingsGoal(
      profile.monthly_savings_goal !== null &&
        profile.monthly_savings_goal !== undefined
        ? String(profile.monthly_savings_goal)
        : ''
    );
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);

    if (!displayName.trim()) {
      setProfileError('Display name cannot be empty.');
      return;
    }

    const parsedGoal =
      savingsGoal.trim() === '' ? null : Number(savingsGoal.trim());
    if (
      parsedGoal !== null &&
      (!Number.isFinite(parsedGoal) || parsedGoal < 0)
    ) {
      setProfileError('Monthly savings target must be zero or a positive amount.');
      return;
    }

    setSavingProfile(true);
    const { error } = await updateProfile({
      display_name: displayName.trim(),
      currency,
      monthly_savings_goal: parsedGoal,
    });
    setSavingProfile(false);

    if (error) {
      setProfileError(error);
      return;
    }

    setProfileSaved(true);
    showToast('Profile preferences updated', 'success');
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    const { error } = await updatePassword(newPassword);
    setSavingPassword(false);

    if (error) {
      setPasswordError(error);
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setPasswordSaved(true);
    showToast('Password updated successfully', 'success');
  };

  const handleSignOut = async () => {
    const { error } = await signOut();
    if (error) {
      showToast('Sign out failed', 'error', error);
      return;
    }
    navigate('/login', { replace: true });
  };

  const memberSince = user?.created_at
    ? formatDateLabel(user.created_at.slice(0, 10))
    : '—';

  return (
    <DashboardLayout
      title="Profile & Settings"
      subtitle="Manage your account details, display currency, and password"
    >
      <div className="max-w-3xl space-y-6">
        {/* Account Information */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950 mb-4">
            Account Information
          </h2>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Email Address
              </dt>
              <dd className="mt-1 font-medium text-slate-900 break-all">
                {user?.email || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Member Since
              </dt>
              <dd className="mt-1 font-medium text-slate-900">{memberSince}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">
                Authenticated User ID
              </dt>
              <dd className="mt-1 font-mono text-xs text-slate-600 break-all">
                {user?.id || '—'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Profile & Preferences */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950 mb-1">
            Profile &amp; Workspace Preferences
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Changes sync across devices with your authenticated account.
          </p>

          {profileError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{profileError}</span>
            </div>
          )}

          {profileSaved && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>Your profile and display preferences have been saved.</span>
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-display-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Display name
                </label>
                <input
                  id="settings-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="settings-currency"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Display currency
                </label>
                <select
                  id="settings-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="max-w-xs">
              <label
                htmlFor="settings-savings-goal"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Monthly savings target{' '}
                <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="settings-savings-goal"
                type="number"
                step="0.01"
                min="0"
                value={savingsGoal}
                onChange={(e) => setSavingsGoal(e.target.value)}
                placeholder="e.g. 500.00"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{savingProfile ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Password Update */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-bold text-slate-950 mb-1">
            Change Password
          </h2>
          <p className="text-xs text-slate-500 mb-5">
            Update the password used to sign in to your account.
          </p>

          {passwordError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{passwordError}</span>
            </div>
          )}

          {passwordSaved && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              <span>Password updated successfully.</span>
            </div>
          )}

          <form
            onSubmit={handlePasswordUpdate}
            className="space-y-4 max-w-md"
            noValidate
          >
            <div>
              <label
                htmlFor="settings-new-pw"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                New password
              </label>
              <input
                id="settings-new-pw"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="settings-confirm-pw"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Confirm new password
              </label>
              <input
                id="settings-confirm-pw"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60 transition-colors"
            >
              {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {savingPassword ? 'Updating...' : 'Update Password'}
              </span>
            </button>
          </form>
        </section>

        {/* Session Sign Out */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-950">
              Sign Out
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              End your active session on this browser. Your cloud financial records
              remain safely stored.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </section>
      </div>
    </DashboardLayout>
  );
}
