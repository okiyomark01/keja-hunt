import React, { useState } from 'react';
import { ShieldAlert, Clock, MessageSquareWarning, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

/**
 * Warnings are dismissed on the device, not in the database.
 *
 * The alternative is letting the warned account write to its own user document
 * to mark the notice read, and the whole reason that document's write rules
 * name their allowed fields one by one is that a reported landlord must not be
 * able to touch the record moderation decisions are made from. Keyed by the
 * time it was sent, so a *new* warning is a new key and shows again.
 */
const dismissKey = (uid: string, at: number) => `keja-hunt:warning-seen:${uid}:${at}`;

/**
 * Shown to a suspended landlord or caretaker on every page.
 *
 * Suspension blocks writes but not sign-in, so without this the person keeps
 * their dashboard and simply finds that nothing they do works, with a
 * permission error as the only explanation. Telling them plainly — and giving
 * the admin's stated reason — is the difference between a moderation decision
 * and an apparently broken app.
 */
export const SuspensionBanner: React.FC = () => {
  const { isSuspended, suspensionReason, profile } = useAuth();

  const warning = !isSuspended && profile?.warning ? profile.warning : null;
  const warnedAtSeconds = profile?.warnedAt?.seconds ?? 0;
  const storageKey = profile ? dismissKey(profile.uid, warnedAtSeconds) : '';

  const [dismissed, setDismissed] = useState(false);
  const alreadySeen = (() => {
    if (!warning || !storageKey) return false;
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  })();

  const dismissWarning = () => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // A browser refusing storage is not a reason to keep the banner stuck.
    }
    setDismissed(true);
  };

  /*
   * A landlord or caretaker who has registered but not been approved can sign
   * in and browse, and every attempt to list is refused by the rules. Without
   * this they would meet a permission error with no explanation and reasonably
   * conclude the site is broken rather than that they are waiting on someone.
   */
  const awaitingApproval =
    !isSuspended &&
    profile !== null &&
    profile.approved === false &&
    (profile.role === 'landlord' || profile.role === 'caretaker');

  /*
   * Ordered by consequence: suspension first, then a warning, then the wait
   * for approval. Only one banner ever shows — stacking them buries the one
   * that actually stops the person working.
   */
  if (warning && !dismissed && !alreadySeen) {
    return (
      <div
        className="px-4 sm:px-6 py-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900"
        role="alert"
      >
        <div className="flex items-start gap-3 max-w-4xl">
          <MessageSquareWarning className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
              A warning from the Keja Hunt team
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 leading-relaxed">
              {warning}
            </p>
            <p className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-1 leading-relaxed">
              Your account still works as normal. Put this right — repeated reports about the same
              thing are what lead to a suspension.
            </p>
          </div>
          <button
            onClick={dismissWarning}
            className="shrink-0 p-1.5 rounded-lg text-amber-700 dark:text-amber-400 hover:bg-amber-500/20 transition-colors"
            aria-label="Dismiss this warning"
            title="I have read this"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (awaitingApproval) {
    return (
      <div
        className="px-4 sm:px-6 py-3 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900"
        role="status"
      >
        <div className="flex items-start gap-3 max-w-4xl">
          <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-amber-800 dark:text-amber-300">
              Your account is waiting for approval
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 leading-relaxed">
              You can browse listings while you wait. Adding buildings, units and photos unlocks
              once an admin has approved your account — we will not be long.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!isSuspended) return null;

  return (
    <div
      className="px-4 sm:px-6 py-3 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900"
      role="alert"
    >
      <div className="flex items-start gap-3 max-w-4xl">
        <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-red-800 dark:text-red-300">
            Your account is suspended
          </p>
          <p className="text-xs text-red-700 dark:text-red-400 mt-0.5 leading-relaxed">
            You can still browse, but you cannot add or change listings, units or photos.
            {suspensionReason ? (
              <> Reason given: <span className="font-semibold">{suspensionReason}</span></>
            ) : null}{' '}
            Contact support if you believe this is a mistake.
          </p>
        </div>
      </div>
    </div>
  );
};
