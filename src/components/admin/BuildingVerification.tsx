import React, { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck, Search, Loader2, ShieldCheck, EyeOff, Eye, AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import { setBuildingVerified } from '../../services/firebase/admin';
import { listAllBuildings } from '../../services/firebase/properties';
import { friendlyError } from '../../services/firebase/errors';

/**
 * Grants and revokes the verified badge on a listing.
 *
 * This replaced a block that mapped over `PROPERTIES.slice(0, 3)` from
 * mockData with an "Approve Listing" button that only raised a toast. It
 * showed three fictional buildings to an admin auditing a real platform, and
 * the badge it claimed to grant was never written anywhere.
 *
 * The listings here come from the same live subscription the rest of the app
 * uses, so a badge granted on this screen is the badge a house hunter sees.
 */
export const BuildingVerification: React.FC = () => {
  const { addToast, backendLive } = useApp();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyUnverified, setOnlyUnverified] = useState(true);

  /**
   * Read directly rather than from `useApp().properties`.
   *
   * That list is the public catalogue — capped at 60 and filtered to
   * `publiclyVisible` — merged with what the signed-in person manages, which
   * for an admin is nothing. Verifying from it would silently skip every
   * hidden listing and everything past the sixtieth.
   */
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setProperties(await listAllBuildings());
    } catch (err) {
      console.error('[keja-hunt] could not load buildings to verify:', err);
      addToast('Could not load listings', friendlyError(err), 'error');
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
          <p className="font-bold text-white mb-1">Verification needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to grant badges on real listings.</p>
        </div>
      </div>
    );
  }

  const toggle = async (p: Property) => {
    setBusyId(p.id);
    try {
      await setBuildingVerified(p.id, !p.verified);
      setProperties(prev =>
        prev.map(row => (row.id === p.id ? { ...row, verified: !p.verified } : row)));
      addToast(
        p.verified ? 'Badge removed' : 'Listing verified',
        p.verified
          ? `"${p.title}" no longer shows the verified badge.`
          : `"${p.title}" now shows the green verified badge to house hunters.`,
        'success'
      );
    } catch (err) {
      addToast('Could not change verification', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const term = query.trim().toLowerCase();
  const shown = properties
    .filter(p => (onlyUnverified ? !p.verified : true))
    .filter(p => !term
      || p.title.toLowerCase().includes(term)
      || (p.location?.area ?? '').toLowerCase().includes(term));

  const verifiedCount = properties.filter(p => p.verified).length;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <BadgeCheck className="w-4 h-4 text-emerald-400" />
            <span>Listing verification</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-1">
            {verifiedCount} of {properties.length} listing{properties.length === 1 ? '' : 's'} carry the
            badge. A landlord cannot award it to themselves — the create rule forbids it.
          </p>
        </div>
        <button
          onClick={() => setOnlyUnverified(v => !v)}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 shrink-0"
        >
          {onlyUnverified ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
          <span>{onlyUnverified ? 'Show all' : 'Unverified only'}</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by listing title or area"
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
        />
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading listings…</span>
        </div>
      ) : shown.length === 0 ? (
        <p className="py-8 text-center text-slate-500">
          {properties.length === 0
            ? 'No listings yet.'
            : onlyUnverified
              ? 'Every listing is verified.'
              : 'No listing matches that search.'}
        </p>
      ) : (
        <ul className="space-y-2">
          {shown.map(p => {
            const busy = busyId === p.id;
            return (
              <li
                key={p.id}
                className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3 flex-wrap"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {p.images?.[0] && (
                    <img src={p.images[0]} alt="" className="w-11 h-11 rounded-xl object-cover shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white truncate">{p.title}</span>
                      {p.verified && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                          <BadgeCheck className="w-3 h-3" /> Verified
                        </span>
                      )}
                      {p.publiclyVisible === false && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-black uppercase">
                          Hidden
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">
                      {p.location?.area}
                      {p.landlord?.name ? ` • ${p.landlord.name}` : ''}
                      {typeof p.priceKsh === 'number' ? ` • KSh ${p.priceKsh.toLocaleString()}` : ''}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => void toggle(p)}
                  disabled={busy}
                  className={`px-3.5 py-2 rounded-xl font-bold shrink-0 flex items-center gap-1.5 disabled:opacity-50 ${
                    p.verified
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  }`}
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                  <span>{p.verified ? 'Remove badge' : 'Verify listing'}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
