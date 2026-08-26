import React from 'react';
import { useApp } from '../../context/AppContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import { ShieldCheck, Heart, LogIn, UserPlus, X, Sparkles, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export const AuthRequiredModal: React.FC = () => {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    setActivePage,
    login
  } = useApp();

  // The page behind the overlay must not scroll away under it.
  useScrollLock(isAuthModalOpen);

  if (!isAuthModalOpen) return null;

  const handleGoToLogin = () => {
    setIsAuthModalOpen(false);
    setActivePage('login');
  };

  const handleGoToRegister = () => {
    setIsAuthModalOpen(false);
    setActivePage('register');
  };

  const handleDemoSignIn = () => {
    setIsAuthModalOpen(false);
    login('tenant');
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
            <div className="relative w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-rose-500 text-white flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
              <Heart className="w-7 h-7 fill-current" />
              <div className="absolute -bottom-1 -right-1 p-1 rounded-full bg-slate-900 border border-emerald-400 text-amber-400">
                <Lock className="w-3.5 h-3.5" />
              </div>
            </div>
            <h3 className="text-xl font-extrabold tracking-tight">Login or Register Required</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed px-2">
              To add units to your wishlist and sync saved houses across your phone and laptop, please sign in or create a free account.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              onClick={handleGoToLogin}
              className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>Log In to Saved Account</span>
            </button>

            <button
              onClick={handleGoToRegister}
              className="w-full py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Create Free Account</span>
            </button>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
              <button
                onClick={handleDemoSignIn}
                className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center justify-center gap-1.5 mx-auto py-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Quick Demo Sign-In & Save Unit Now</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
