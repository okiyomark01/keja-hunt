import React, { useState } from 'react';
import { KeyRound, Eye, EyeOff, ShieldCheck, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';

/** Short enough to be usable, long enough to be worth having. */
const MIN_LENGTH = 8;

const FIELD_CLASS =
  'w-full px-3.5 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-emerald-500 transition-colors';

/**
 * Sets the account password, or changes an existing one. Signing in still goes
 * through the phone and its SMS code — this is the account's own password,
 * kept for the day the app asks for it.
 */
const LOCAL_PASSWORD_KEY = 'keja-hunt_password';

const toHex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer)).map(b => b.toString(16).padStart(2, '0')).join('');

/** Demo-grade only: one SHA-256 pass, no slow KDF. Local prototype mode only. */
const hashPassword = async (password: string, salt: string): Promise<string> => {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  return toHex(await crypto.subtle.digest('SHA-256', bytes));
};

const readRecord = (): { salt: string; hash: string } | null => {
  try {
    const raw = localStorage.getItem(LOCAL_PASSWORD_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { salt?: string; hash?: string };
    return parsed?.salt && parsed?.hash ? { salt: parsed.salt, hash: parsed.hash } : null;
  } catch {
    return null;
  }
};

export const PasswordCard: React.FC = () => {
  // Local-prototype only: ProfilePage renders this solely when there is no
  // backend. With Firebase there is no password, and SignInMethodsCard takes
  // its place. The demo-grade browser hashing lives here rather than in
  // AppContext so it cannot be mistaken for the real auth path.
  const { addToast } = useApp();
  const [record, setRecord] = useState<{ salt: string; hash: string } | null>(readRecord);
  const hasPassword = record !== null;

  const setPassword = async (password: string) => {
    const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
    const next = { salt, hash: await hashPassword(password, salt) };
    try { localStorage.setItem(LOCAL_PASSWORD_KEY, JSON.stringify(next)); } catch { /* quota */ }
    setRecord(next);
  };

  const verifyPassword = async (password: string) =>
    record ? (await hashPassword(password, record.salt)) === record.hash : false;

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const reset = () => {
    setCurrent('');
    setNext('');
    setConfirm('');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (hasPassword && !current) {
      setError('Enter your current password.');
      return;
    }
    if (next.length < MIN_LENGTH) {
      setError(`Your new password needs at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError('The two new passwords do not match.');
      return;
    }
    if (hasPassword && next === current) {
      setError('Your new password has to be different from the current one.');
      return;
    }

    setIsSaving(true);
    try {
      if (hasPassword && !(await verifyPassword(current))) {
        setError('That current password is not right.');
        return;
      }
      await setPassword(next);
      reset();
      addToast(
        hasPassword ? 'Password Changed' : 'Password Set',
        hasPassword
          ? 'Your account password has been changed.'
          : 'Your account now has a password.',
        'success'
      );
    } catch {
      setError('That password could not be saved. Try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputType = isVisible ? 'text' : 'password';

  return (
    <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-600/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-600/20">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {hasPassword ? 'Change your password' : 'Set a password'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              At least {MIN_LENGTH} characters. You still sign in with your phone and SMS code.
            </p>
          </div>
        </div>
        {hasPassword && (
          <span className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold border border-emerald-200 dark:border-emerald-800/60">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Password set</span>
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        {hasPassword && (
          <div className="space-y-1.5">
            <label htmlFor="current-password" className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Current password
            </label>
            <div className="relative">
              <input
                id="current-password"
                type={inputType}
                value={current}
                onChange={e => setCurrent(e.target.value)}
                autoComplete="current-password"
                placeholder="Your current password"
                className={FIELD_CLASS}
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="new-password" className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
              New password
            </label>
            <div className="relative">
              <input
                id="new-password"
                type={inputType}
                value={next}
                onChange={e => setNext(e.target.value)}
                autoComplete="new-password"
                placeholder={`At least ${MIN_LENGTH} characters`}
                className={FIELD_CLASS}
              />
              <button
                type="button"
                onClick={() => setIsVisible(visible => !visible)}
                aria-label={isVisible ? 'Hide passwords' : 'Show passwords'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
              >
                {isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="confirm-password" className="block text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Confirm new password
            </label>
            <input
              id="confirm-password"
              type={inputType}
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password"
              placeholder="Type it again"
              className={FIELD_CLASS}
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-70 text-white text-xs font-extrabold flex items-center gap-2 shadow-md transition-colors"
        >
          {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{hasPassword ? 'Change password' : 'Set password'}</span>
        </button>
      </form>
    </div>
  );
};
