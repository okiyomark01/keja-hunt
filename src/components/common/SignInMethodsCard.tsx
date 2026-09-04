import React, { useState } from 'react';
import { KeyRound, Smartphone, CheckCircle2, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { formatE164ForDisplay, validatePassword } from '../../services/firebase/auth';
import { friendlyError } from '../../services/firebase/errors';

/**
 * What signs you in, and how to change it.
 *
 * This card has been three things. It was a password form backed by a single
 * SHA-256 pass in localStorage, which its own comments called demo-grade. Then
 * it was a sentence explaining that keja-hunt had no password at all, because
 * sign-in was a verified number. There is a real password again now, held by
 * Firebase, so the card is a form once more — but the number beside it is the
 * other half of the credential, which is why only an admin can move it.
 */
export const SignInMethodsCard: React.FC = () => {
  const { backendLive, addToast } = useApp();
  const auth = useAuth();

  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  if (!backendLive) return null;

  // The profile is the display number; the credential is the one that actually
  // signs in. They are written together and should never disagree — if they
  // do, the credential is the truth, so it wins here.
  const phone = auth.credentialPhone ?? auth.profile?.phone ?? null;

  const reset = () => { setCurrent(''); setNext(''); setConfirm(''); };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const problem = validatePassword(next);
    if (problem) { addToast('Check the password', problem, 'error'); return; }
    if (next !== confirm) { addToast('Check the password', 'The two new passwords do not match.', 'error'); return; }

    setBusy(true);
    try {
      await auth.changePassword(current, next);
      addToast('Password changed', 'Use the new one next time you sign in.', 'success');
      reset();
      setOpen(false);
    } catch (err) {
      console.error('[keja-hunt] password change failed:', err);
      addToast('Could not change your password', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
          <KeyRound className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">How you sign in</h3>
          <p className="text-[11px] text-slate-500">
            Your phone number and a password.
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
          <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Phone number</p>
            <p className="text-[11px] text-slate-500 truncate">
              {phone ? formatE164ForDisplay(phone) : 'Not set'}
            </p>
          </div>
          {phone && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Set" />}
        </li>
      </ul>

      {open ? (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Current password</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            {/* Not a formality: Firebase refuses to replace a password on a
                session that is not recent, and this is what reauthenticates. */}
            <p className="text-[10px] text-slate-400 mt-1">
              Given you a temporary password? Enter it here and pick your own.
            </p>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">New password</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">Confirm new password</label>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy}
              className="flex-1 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-2"
            >
              {busy ? (<><Loader2 className="w-4 h-4 animate-spin" /><span>Saving…</span></>) : <span>Change password</span>}
            </button>
            <button
              type="button"
              onClick={() => { reset(); setOpen(false); }}
              className="px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          Change password
        </button>
      )}

      <p className="text-[10px] text-slate-400 leading-relaxed">
        Your number is half of your sign-in, so only an admin can change it — ask them and they
        will move your account across. Forgotten your password? The login page can email a reset
        link if you have saved a contact email; otherwise an admin will set a temporary one.
      </p>
    </div>
  );
};
