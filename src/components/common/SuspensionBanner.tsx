import React from 'react';
import { ShieldAlert } from 'lucide-react';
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
  const { isSuspended, suspensionReason } = useAuth();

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
