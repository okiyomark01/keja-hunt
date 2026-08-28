import React from 'react';
import { ShieldAlert, Clock } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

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
