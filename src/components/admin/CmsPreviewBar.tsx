import React from 'react';
import { useApp } from '../../context/AppContext';
import { Eye, Save, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

/**
 * Floating bar shown while the CMS is previewing an unsaved section edit.
 *
 * The draft only lives in memory, so the page underneath is showing something
 * that does not exist anywhere yet. Without a permanent marker there is no way
 * to tell that apart from the real site — hence a bar that cannot be dismissed
 * except by committing the change or going back to the editor.
 */
export const CmsPreviewBar: React.FC = () => {
  const { sitePreviewDraft, updateSiteContent, endSitePreview, setActivePage, addToast } = useApp();

  const handleSave = () => {
    if (!sitePreviewDraft) return;
    updateSiteContent(sitePreviewDraft);
    endSitePreview();
    addToast('Section Saved', 'The previewed change is now live on the website.', 'success');
  };

  // Back only navigates — the editor picks the draft up on mount and clears it
  // itself, which is what keeps the pending edit alive across the round trip.
  const handleBack = () => setActivePage('admin_dashboard');

  return (
    <AnimatePresence>
      {sitePreviewDraft && (
        <motion.div
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 400, damping: 30 }}
          className="fixed inset-x-0 bottom-16 sm:bottom-6 z-[60] flex justify-center px-3 pointer-events-none"
        >
          <div className="pointer-events-auto w-full max-w-md flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-2.5 sm:p-3 rounded-2xl bg-slate-900 border border-slate-700 text-white shadow-2xl">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Eye className="w-4 h-4 shrink-0 text-amber-400" />
              <span className="text-[11px] sm:text-xs font-bold leading-snug">
                Previewing an unsaved change — not live yet.
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleBack}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] sm:text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                <span>Back to editor</span>
              </button>

              <button
                onClick={handleSave}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] sm:text-xs font-black transition-all flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>Save</span>
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
