import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle, Loader2, RefreshCw, CheckCircle2, EyeOff, MapPin, Phone, User as UserIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import { listPendingReview } from '../../services/firebase/properties';
import { resolveReview } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';

/**
 * Buildings a caretaker added by naming a landlord they say owns it.
 *
 * These go live immediately so a caretaker is not left idle waiting on an
 * admin, and land here for a decision. That is the trade the operator chose:
 * productive caretakers, with the super admin as the backstop rather than the
 * gate. This queue is that backstop, so an unattended queue is the failure
 * mode to watch for.
 */
export const ReviewQueue: React.FC = () => {
  const { addToast, backendLive } = useApp();
  const [pending, setPending] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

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
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-white mb-1">The review queue needs a backend</p>
          <p>Caretaker-created buildings are flagged for review only when Firebase is configured.</p>
        </div>
      </div>
    );
  }

  const decide = async (property: Property, decision: 'approve' | 'remove') => {
    setBusyId(property.id);
    try {
      await resolveReview(property.id, decision);
      setPending(prev => prev.filter(p => p.id !== property.id));
      addToast(
        decision === 'approve' ? 'Listing cleared' : 'Listing taken down',
        decision === 'approve'
          ? `${property.title} is no longer flagged.`
          : `${property.title} is hidden from public browse.`,
        'success'
      );
    } catch (err) {
      addToast('Could not save that decision', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-400" />
            <span>Caretaker-added buildings ({pending.length})</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Added by a caretaker who named the landlord. Live now — confirm the claim or take it down.
          </p>
        </div>
        <button
          onClick={() => void refresh()}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading queue…</span>
        </div>
      ) : pending.length === 0 ? (
        <p className="py-10 text-center text-slate-500">Nothing waiting. The queue is clear.</p>
      ) : (
        <ul className="space-y-2.5">
          {pending.map(p => (
            <li key={p.id} className="p-4 rounded-2xl bg-slate-950 border border-amber-900/50 space-y-3">
              <div className="flex items-start gap-3">
                {p.images?.[0] && (
                  <img
                    src={p.images[0]}
                    alt=""
                    className="w-16 h-16 rounded-xl object-cover border border-slate-800 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-white truncate">{p.title}</p>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{p.location?.area}, {p.location?.county}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    KSh {p.priceKsh?.toLocaleString()} • {p.totalUnitsInBuilding ?? 0} units
                  </p>
                </div>
                {busyId === p.id && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />}
              </div>

              {p.landlordClaim && (
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wide text-amber-300">
                    Landlord named by the caretaker
                  </p>
                  <p className="text-[11px] text-amber-100 flex items-center gap-1.5">
                    <UserIcon className="w-3 h-3" /> {p.landlordClaim.name}
                  </p>
                  <p className="text-[11px] text-amber-100 flex items-center gap-1.5">
                    <Phone className="w-3 h-3" /> {p.landlordClaim.phone}
                    {p.landlordClaim.email ? ` • ${p.landlordClaim.email}` : ''}
                  </p>
                  <p className="text-[10px] text-amber-200/70 pt-0.5">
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
