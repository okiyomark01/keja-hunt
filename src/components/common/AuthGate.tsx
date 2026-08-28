import React from 'react';
import { Home } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * Holds the app back until Firebase has said who is signed in.
 *
 * This exists because auth went from synchronous to asynchronous. localStorage
 * answered "who is this?" before the first render; Firebase answers a few
 * hundred milliseconds later. Rendering in the meantime shows the logged-out
 * navbar and an empty dashboard, then swaps — which reads to a returning user
 * as having been signed out and then signed back in on every single refresh.
 *
 * The splash deliberately matches the app's own shell rather than being a bare
 * spinner, so the wait looks like the page loading rather than an error state.
 */
export const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { status } = useAuth();

  if (status !== 'loading') return <>{children}</>;

  return (
    <div
      className="min-h-screen w-full flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950"
      role="status"
      aria-live="polite"
    >
      <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/25 animate-pulse">
        <Home className="w-7 h-7 text-white" />
      </div>
      <p className="text-sm font-bold text-slate-500 dark:text-slate-400">Loading keja-hunt…</p>
    </div>
  );
};
