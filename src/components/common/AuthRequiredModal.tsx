import React from 'react';
import { useApp, type AuthIntent } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import { Heart, LogIn, UserPlus, X, Lock, MessageSquare, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

/**
 * Wording per reason for the wall.
 *
 * This used to be one fixed block of wishlist copy, which was wrong for three
 * of the four callers: someone trying to message a caretaker, or to leave a
 * review, was told they needed an account "to add units to your wishlist".
 * Naming the thing the visitor was actually reaching for is the difference
 * between a wall that explains itself and one that looks like a bug.
 */
const COPY: Record<AuthIntent, {
  Icon: typeof Heart;
  badge: string;
  title: string;
  body: string;
  loginLabel: string;
}> = {
  save: {
    Icon: Heart,
    badge: 'from-emerald-600 to-rose-500',
    title: 'Login or Register Required',
    body: 'To add units to your wishlist and sync saved houses across your phone and laptop, please sign in or create a free account.',
    loginLabel: 'Log In to Saved Account',
  },
  message: {
    Icon: MessageSquare,
    badge: 'from-emerald-600 to-sky-500',
    title: 'Sign In to See Your Inquiries',
    body: 'Inquiries are tied to your account, so your conversations with caretakers and landlords stay with you across your phone and laptop. Sign in or create a free account to start one.',
    loginLabel: 'Log In to Your Account',
  },
  review: {
    Icon: Star,
    badge: 'from-emerald-600 to-amber-500',
    title: 'Sign In to Leave a Review',
    body: 'Reviews are published under your account name so other hunters can tell a real tenant from an anonymous one. Sign in or create a free account to post yours.',
    loginLabel: 'Log In to Your Account',
  },
};

export const AuthRequiredModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    authIntent,
    setActivePage
  } = useApp();

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isAuthModalOpen);

  if (!isAuthModalOpen) return null;

  const copy = COPY[authIntent];

  const handleGoToLogin = () => {
    setIsAuthModalOpen(false);
    setActivePage('login');
  };

  const handleGoToRegister = () => {
    setIsAuthModalOpen(false);
    setActivePage('register');
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 15 }}
          className="relative w-full max-w-md p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/30 shadow-2xl space-y-5 text-slate-900 dark:text-white"
        >
          {/* Close button */}
          <button
            onClick={() => setIsAuthModalOpen(false)}
            className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header Visual */}
          <div className="text-center space-y-2 pt-2">
            <div className={`relative w-14 h-14 rounded-2xl bg-gradient-to-tr ${copy.badge} text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20`}>
              {/* Only the heart is a filled glyph; a filled speech bubble or
                  star reads as a solid blob at this size. */}
              <copy.Icon className={`w-7 h-7 ${authIntent === 'save' ? 'fill-current' : ''}`} />
              <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-slate-900 border border-emerald-400 text-amber-400">
                <Lock className="w-3.5 h-3.5" />
              </div>
            </div>
            <h3 className="text-xl font-extrabold tracking-tight">{copy.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-2">
              {copy.body}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={handleGoToLogin}
              className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>{copy.loginLabel}</span>
            </button>

            <button
              onClick={handleGoToRegister}
              className="w-full py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Free Account</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
