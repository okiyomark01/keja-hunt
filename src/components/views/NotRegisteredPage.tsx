import React from 'react';
import { UserPlus, ArrowLeft, ShieldQuestion } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { formatE164ForDisplay } from '../../services/firebase/auth';

/**
 * Shown when someone signs in with a number that has no account.
 *
 * Firebase phone auth creates the account the moment a number is verified, so
 * without this screen "log in" silently turns into "sign up" and the person is
 * handed a registration form they never asked for. Logging in and being sent
 * to registration reads as the app being broken.
 *
 * The verification is not thrown away — it was a real SMS. Choosing to
 * continue goes straight to the details, with the number already proven.
 */
export const NotRegisteredPage: React.FC = () => {
  const { addToast } = useApp();
  const auth = useAuth();
  const phone = auth.fbUser?.phoneNumber;

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-8 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <ShieldQuestion className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            No account for this number
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            {phone ? (
              <>We verified <span className="font-bold text-slate-700 dark:text-slate-300">
                {formatE164ForDisplay(phone)}</span>, but there is no keja-hunt account for it yet.</>
            ) : (
              <>We could not find a keja-hunt account for that sign-in.</>
            )}
          </p>
        </div>

        <div className="space-y-2.5">
          <button
            onClick={() => auth.setIntent('register')}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create an account with this number</span>
          </button>

          <button
            onClick={async () => {
              await auth.signOut();
              addToast('Signed out', 'Sign in with a different number.', 'info');
            }}
            className="w-full py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center justify-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Use a different number</span>
          </button>
        </div>

        <p className="text-[10px] text-slate-400 text-center leading-relaxed">
          Your number is already verified, so continuing will not send another SMS.
        </p>
      </div>
    </div>
  );
};
