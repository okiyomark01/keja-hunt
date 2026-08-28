import React from 'react';
import { KeyRound, Smartphone, Mail, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { formatE164ForDisplay } from '../../services/firebase/auth';

/**
 * Replaces the old password card.
 *
 * There is no password any more. Sign-in is a verified phone number or a Google
 * account, so the honest thing to show is which of those are attached to this
 * account rather than a form for a secret that does not exist. The old card
 * hashed passwords in the browser with a single SHA-256 pass and described
 * itself in its own comments as demo-grade.
 */
export const SignInMethodsCard: React.FC = () => {
  const { backendLive, currentUser } = useApp();
  const auth = useAuth();

  if (!backendLive) return null;

  const phone = auth.fbUser?.phoneNumber;
  const providers = auth.fbUser?.providerData.map(p => p.providerId) ?? [];
  const hasGoogle = providers.includes('google.com');
  const hasPhone = providers.includes('phone') || Boolean(phone);

  return (
    <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-sm space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
          <KeyRound className="w-4 h-4 text-slate-600 dark:text-slate-300" />
        </div>
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">How you sign in</h3>
          <p className="text-[11px] text-slate-500">
            keja-hunt has no password. You sign in with a verified number or your Google account.
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
          <Smartphone className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Phone number</p>
            <p className="text-[11px] text-slate-500 truncate">
              {hasPhone && phone ? formatE164ForDisplay(phone) : 'Not linked'}
            </p>
          </div>
          {hasPhone && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Linked" />}
        </li>

        <li className="flex items-center gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
          <Mail className="w-4 h-4 text-slate-400 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200">Google</p>
            <p className="text-[11px] text-slate-500 truncate">
              {hasGoogle ? (currentUser.email || auth.fbUser?.email || 'Linked') : 'Not linked'}
            </p>
          </div>
          {hasGoogle && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-label="Linked" />}
        </li>
      </ul>

      <p className="text-[10px] text-slate-400 leading-relaxed">
        Signing in with a method that is not linked yet creates a separate account. To use both on
        one account, contact support — linking them here is not available yet.
      </p>
    </div>
  );
};
