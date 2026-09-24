import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, Loader2, CheckCircle2, EyeOff, MapPin, Phone, User as UserIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import { listPendingReview } from '../../services/firebase/properties';
import { resolveReview } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { SAMPLE_PENDING_REVIEW } from '../../data/sampleAdminData';

/**
 * Buildings a caretaker added by naming a landlord they say owns it.
 *
 * These go live immediately so a caretaker is not left idle waiting on an
 * admin, and land here for a decision. That is the trade the operator chose:
 * productive caretakers, with the super admin as the backstop rather than the
 * gate. This queue is that backstop, so an unattended queue is the failure
 * mode to watch for.
 */
interface ReviewQueueProps {
  /**
   * The building the overview's "Waiting on you" panel wants opened. `null`
   * means "just the queue" — the overflow chip, or the fallback the panel
   * shows when it has a count but could not list the buildings behind it.
   */
  focusPropertyId?: string | null;
  /**
   * Bumped on every click of those chips. Any change scrolls the target into
   * view and flashes it, so the chip lands on the building rather than on the
   * top of a tab that happens to contain it. Ignored at 0 — that is the mount
   * value, and arriving via the sidebar should not yank the page.
   */
  focusNonce?: number;
}

export const ReviewQueue: React.FC<ReviewQueueProps> = ({
  focusPropertyId = null,
  focusNonce = 0,
}) => {
  const { addToast, backendLive } = useApp();
  const [fetchedPending, setPending] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * Fixtures stand in for a clear queue.
   *
   * A clear queue is the healthy state and also the one in which nobody can
   * see what a claimed building looks like before deciding on it.
   */
  const sampleMode = !loading && fetchedPending.length === 0;

  /**
   * The fixtures, as state.
   *
   * Deciding is the whole of what this screen does, so a preview where both
   * buttons are dead shows half of it. A decision on a sample does locally
   * exactly what a real one does — the row leaves the queue — and writes
   * nothing. Leaving the tab and coming back restores them.
   */
  const [sampleRows, setSampleRows] = useState<Property[]>(SAMPLE_PENDING_REVIEW);
  const pending = sampleMode ? sampleRows : fetchedPending;
  const [busyId, setBusyId] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLLIElement | null>>({});
  /** Which of the two things is flashing: a single row, or the panel. */
  const [flashId, setFlashId] = useState<string | null>(null);
  const [flashPanel, setFlashPanel] = useState(false);
  /** The last nonce actually scrolled to, so a wait does not re-fire later. */
  const servedNonce = useRef(0);

  useEffect(() => {
    if (focusNonce === 0 || servedNonce.current === focusNonce) return;

    // The click that bumped the nonce also mounted this tab, so the queue is
    // still fetching and the row does not exist yet. Bail without marking the
    // nonce served; `pending` changing re-runs this effect once it lands.
    const wanted = focusPropertyId ? pending.find(p => p.id === focusPropertyId) : null;
    if (focusPropertyId && !wanted && loading) return;

    servedNonce.current = focusNonce;

    // A building that was resolved between the overview's read and this one
    // has no row to scroll to; the panel is the honest fallback.
    const target = (wanted && rowRefs.current[wanted.id]) || panelRef.current;

    const raf = requestAnimationFrame(() => {
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    if (wanted) setFlashId(wanted.id);
    else setFlashPanel(true);

    const clear = setTimeout(() => {
      setFlashId(null);
      setFlashPanel(false);
    }, 1800);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(clear);
    };
  }, [focusNonce, focusPropertyId, pending, loading]);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setPending(await listPendingReview());
    } catch (err) {
      console.error('[keja-hunt] could not load the review queue:', err);
      addToast('Could not load the queue', friendlyError(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    if (backendLive) void refresh();
    else setLoading(false);
  }, [backendLive, refresh]);

  if (!backendLive) {
    return (
      <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-900 dark:text-white mb-1">The review queue needs a backend</p>
          <p>Caretaker-created buildings are flagged for review only when Firebase is configured.</p>
        </div>
      </div>
    );
  }

  const decide = async (property: Property, decision: 'approve' | 'remove') => {
    // A sample row has no document behind it, so the decision is played out
    // locally rather than sent to a `sample-` id that would be refused.
    if (sampleMode) {
      setSampleRows(prev => prev.filter(p => p.id !== property.id));
      addToast(
        decision === 'approve' ? 'Listing cleared' : 'Listing taken down',
        `Sample row — ${property.buildingName || property.title} is not written anywhere.`,
        'info'
      );
      return;
    }
    setBusyId(property.id);
    try {
      await resolveReview(property.id, decision);
      setPending(prev => prev.filter(p => p.id !== property.id));
      addToast(
        decision === 'approve' ? 'Listing cleared' : 'Listing taken down',
        decision === 'approve'
          ? `${property.buildingName || property.title} is cleared and now carries the verified badge.`
          : `${property.buildingName || property.title} is hidden from public browse.`,
        'success'
      );
    } catch (err) {
      addToast('Could not save that decision', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    /* `scroll-mt-20` clears the site header, which is sticky at `h-14` —
       without it `scrollIntoView` parks the panel's heading underneath it. */
    <div
      ref={panelRef}
      className={`p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border space-y-4 text-xs scroll-mt-20 transition-[border-color,box-shadow] duration-500 ${
        flashPanel
          ? 'border-amber-400 ring-2 ring-amber-400/50'
          : 'border-slate-200 dark:border-slate-800 ring-0 ring-transparent'
      }`}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Caretaker-added buildings ({pending.length})</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Added by a caretaker who named the landlord. Live now — confirm the claim or take it down.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading queue…</span>
        </div>
      ) : pending.length === 0 ? (
        <p className="py-10 text-center text-slate-500 dark:text-slate-400">Nothing waiting. The queue is clear.</p>
      ) : (
        <ul className="space-y-2.5">
          {pending.map(p => (
            <li
              key={p.id}
              ref={(el) => { rowRefs.current[p.id] = el; }}
              className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border space-y-3 scroll-mt-20 transition-[border-color,box-shadow] duration-500 ${
                flashId === p.id
                  ? 'border-amber-500 ring-2 ring-amber-500/60'
                  : 'border-amber-200 dark:border-amber-900/50 ring-0 ring-transparent'
              }`}
            >
              <div className="flex items-start gap-3">
                {p.images?.[0] && (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={p.images[0]}
                    alt=""
                    className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900 dark:text-white truncate">{p.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{p.location?.area}, {p.location?.county}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    KSh {p.priceKsh?.toLocaleString()} • {p.totalUnitsInBuilding ?? 0} units
                  </p>
                </div>
                {busyId === p.id && <Loader2 className="w-4 h-4 animate-spin text-slate-500 dark:text-slate-400 shrink-0" />}
              </div>

              {p.landlordClaim && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wide text-amber-700 dark:text-amber-300">
                    Landlord named by the caretaker
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-100 flex items-center gap-1.5">
                    <UserIcon className="w-3 h-3" /> {p.landlordClaim.name}
                  </p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-100 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" /> {p.landlordClaim.phone}
                    {p.landlordClaim.email ? ` • ${p.landlordClaim.email}` : ''}
                  </p>
                  <p className="text-[10px] text-amber-700/80 dark:text-amber-200/70 pt-0.5">
                    Call this number before clearing it. That call is the whole check.
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={() => void decide(p, 'approve')}
                  disabled={busyId === p.id}
                  className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm listing</span>
                </button>
                <button
                  onClick={() => void decide(p, 'remove')}
                  disabled={busyId === p.id}
                  className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>Take down</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
