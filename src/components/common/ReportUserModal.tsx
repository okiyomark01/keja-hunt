import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Flag, X, Loader2, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { useScrollLock } from '../../hooks/useScrollLock';
import { SelectDropdown } from './SelectDropdown';
import {
  COMPLAINT_CATEGORY_LABELS, COMPLAINT_MIN_DETAILS, COMPLAINT_MAX_DETAILS,
  type ComplaintCategory,
} from '../../types/backend';
import { fileComplaint, AlreadyReportedError } from '../../services/firebase/complaints';
import { friendlyError } from '../../services/firebase/errors';

export interface ReportTarget {
  uid: string;
  name: string;
  role: 'landlord' | 'caretaker';
  propertyId: string | null;
  propertyTitle: string | null;
}

interface Props {
  target: ReportTarget | null;
  onClose: () => void;
}

const CATEGORY_OPTIONS = (Object.keys(COMPLAINT_CATEGORY_LABELS) as ComplaintCategory[])
  .map(value => ({ value, label: COMPLAINT_CATEGORY_LABELS[value] }));

/**
 * Reports a landlord or caretaker to the admin.
 *
 * Deliberately undramatic. A report is not an accusation the site broadcasts —
 * it goes to one queue, the person reported never learns who filed it, and the
 * copy says so, because a reporter who fears being identified does not file.
 */
export const ReportUserModal: React.FC<Props> = ({ target, onClose }) => {
  const { addToast } = useApp();
  const auth = useAuth();

  const [category, setCategory] = useState<ComplaintCategory>('misleading_listing');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  useScrollLock(target !== null);

  if (!target) return null;

  const trimmed = details.trim();
  const tooShort = trimmed.length < COMPLAINT_MIN_DETAILS;
  const tooLong = trimmed.length > COMPLAINT_MAX_DETAILS;

  const close = () => {
    setDetails('');
    setCategory('misleading_listing');
    setDone(false);
    onClose();
  };

  const submit = async () => {
    if (!auth.fbUser || !auth.profile) {
      addToast('Sign in first', 'Only signed-in accounts can report a problem.', 'info');
      return;
    }
    setBusy(true);
    try {
      await fileComplaint({
        againstUid: target.uid,
        againstRole: target.role,
        againstName: target.name,
        reporterUid: auth.fbUser.uid,
        reporterName: auth.profile.name || 'Unnamed',
        propertyId: target.propertyId,
        propertyTitle: target.propertyTitle,
        category,
        details: trimmed,
      });
      setDone(true);
    } catch (err) {
      addToast(
        err instanceof AlreadyReportedError ? 'Already reported' : 'Could not send the report',
        err instanceof AlreadyReportedError || err instanceof Error && !('code' in err)
          ? (err as Error).message
          : friendlyError(err),
        err instanceof AlreadyReportedError ? 'info' : 'error'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-title"
          className="relative w-full max-w-lg p-6 rounded-3xl bg-white dark:bg-slate-900 border-2 border-amber-500/30 shadow-2xl space-y-5 text-slate-900 dark:text-white max-h-[90vh] overflow-y-auto"
        >
          <button
            onClick={close}
            aria-label="Close"
            className="absolute top-4 right-4 w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {done ? (
            <div className="text-center space-y-4 py-4">
              <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500/15 flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7 text-emerald-500" />
              </div>
              <h2 className="text-lg font-extrabold">Report sent</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
                An admin will review it. {target.name} is not told who reported them.
                If several people report the same account, it is flagged for a closer look.
              </p>
              <button
                onClick={close}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
              >
                Done
              </button>
            </div>
          ) : (
            <>
              <div className="space-y-1.5 pr-8">
                <div className="flex items-center gap-2">
                  <Flag className="w-5 h-5 text-amber-500 shrink-0" />
                  <h2 id="report-title" className="text-base font-extrabold">
                    Report {target.name}
                  </h2>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  This goes to a site admin only.{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {target.name} will not see it and will not be told who reported them.
                  </strong>
                  {target.propertyTitle ? ` Filed about "${target.propertyTitle}".` : ''}
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                  What went wrong?
                </label>
                <SelectDropdown
                  value={category}
                  onChange={v => setCategory(v as ComplaintCategory)}
                  options={CATEGORY_OPTIONS}
                  variant="sidebar"
                  ariaLabel="Complaint category"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="report-details"
                  className="block text-[11px] font-bold text-slate-600 dark:text-slate-400"
                >
                  What happened?
                </label>
                <textarea
                  id="report-details"
                  value={details}
                  onChange={e => setDetails(e.target.value)}
                  rows={5}
                  placeholder="Dates, amounts, what was said — an admin can only act on specifics."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-amber-500/40 resize-none"
                />
                <div className="flex items-center justify-between text-[10px]">
                  <span className={tooShort && trimmed.length > 0 ? 'text-amber-500' : 'text-slate-500'}>
                    {tooShort
                      ? `${COMPLAINT_MIN_DETAILS - trimmed.length} more character${
                          COMPLAINT_MIN_DETAILS - trimmed.length === 1 ? '' : 's'
                        } needed`
                      : 'Enough detail to act on'}
                  </span>
                  <span className={tooLong ? 'text-red-500 font-bold' : 'text-slate-500'}>
                    {trimmed.length}/{COMPLAINT_MAX_DETAILS}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Report once per person. A false report wastes the time of the admin who could
                  be helping someone with a real problem.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  onClick={close}
                  disabled={busy}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={() => void submit()}
                  disabled={busy || tooShort || tooLong}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Send report</span>
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
