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
      {/* The arc traces the mark's own outline — same rounded-square, one size
          up — rather than orbiting it in a circle, which leaves four uneven
          gaps at the corners. The mark no longer pulses: two things moving at
          once read as two separate waits.

          `rx` is chosen to stay concentric with the tile: 26/92 in viewBox
          units against the tile's own 16/56, so the corners run parallel
          instead of drifting apart. */}
      <div className="relative flex items-center justify-center w-[4.5rem] h-[4.5rem]">
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 100 100"
          fill="none"
          aria-hidden="true"
        >
          {/* Track, so the length the arc has left still reads as a shape. */}
          <rect
            x="4"
            y="4"
            width="92"
            height="92"
            rx="26"
            strokeWidth="6"
            className="stroke-[var(--accent)] opacity-15"
          />
          {/* 90 of the outline's 324 units — a bit over a quarter, gold on the
              brand's own accent rather than a near-miss amber. */}
          <rect
            x="4"
            y="4"
            width="92"
            height="92"
            rx="26"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray="90 234"
            className="splash-trace stroke-[var(--accent)]"
          />
        </svg>

        <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
          <Home className="w-7 h-7 text-white" />
        </div>
      </div>

      {/* The visible label is gone, but `role="status"` with nothing in it
          announces nothing at all. */}
      <span className="sr-only">Loading keja-hunt…</span>
    </div>
  );
};
