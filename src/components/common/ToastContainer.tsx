import React from 'react';
import { useApp } from '../../context/AppContext';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { motion } from 'motion/react';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useApp();

  /*
   * Lifted clear of the bottom tab bar on phones: that bar is 50px tall and
   * floats 0.5rem up, so `bottom-6` put toasts underneath it and the OTP code
   * could not be read. The bar is `sm:hidden`, hence the reset at `sm`.
   * Gutters rather than `right-6 w-full`, which computed a 384px box anchored
   * 24px from the right and hung ~18px off the left edge of a 390px screen.
   */
  return (
    <div className="fixed z-50 left-4 right-4 sm:left-auto sm:right-6 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] sm:bottom-6 flex flex-col gap-3 sm:w-full sm:max-w-sm pointer-events-none">
      {/* Deliberately NOT wrapped in <AnimatePresence>. Its exit never
          completed here, exactly as in the mobile menu: a dismissed toast
          stayed mounted at full opacity — the tap-to-fill notice never went
          away, the 4.5s auto-dismiss appeared to do nothing, and the stale
          toast went on intercepting taps where it sat. Rendering the list
          plainly lets React unmount them. The entrance still animates; the
          fade-out is the cost. */}
      {toasts.map(toast => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto rounded-2xl glass-card p-4 border border-emerald-500/20 shadow-xl flex items-start gap-3 bg-white/95 dark:bg-slate-900/95"
          >
            <div className="mt-0.5 shrink-0">
              {toast.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
              {toast.type === 'error' && <AlertCircle className="w-5 h-5 text-amber-500" />}
              {toast.type === 'info' && <Info className="w-5 h-5 text-blue-500" />}
            </div>
            {/* A toast carrying `onSelect` is a control, so it renders as a
                button rather than text with a click handler bolted on — that
                is what makes it keyboard reachable and announced as tappable.
                Without one it stays plain text. */}
            {toast.onSelect ? (
              <button
                type="button"
                onClick={() => {
                  toast.onSelect?.();
                  removeToast(toast.id);
                }}
                className="flex-1 min-w-0 text-left group"
              >
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {toast.title}
                </h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1 font-semibold underline decoration-emerald-500/40 underline-offset-2 group-hover:decoration-emerald-500">
                  {toast.message}
                </p>
              </button>
            ) : (
              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                  {toast.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {toast.message}
                </p>
              </div>
            )}
            <button
              onClick={() => removeToast(toast.id)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
      ))}
    </div>
  );
};
