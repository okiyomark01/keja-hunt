import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2, MapPin, Search, Loader2, RefreshCw, AlertCircle, User as UserIcon,
  HardHat, BadgeCheck, EyeOff, Flame, ShieldOff, Clock, Phone, Home,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import type { UserDoc } from '../../types/backend';
import { listAllBuildings } from '../../services/firebase/properties';
import { getUsersByIds } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { formatE164ForDisplay } from '../../services/firebase/auth';
import { isHotActive } from '../../utils/hotListing';

type Filter = 'all' | 'unclaimed' | 'no_caretaker' | 'hidden' | 'pending';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unclaimed', label: 'No owner account' },
  { id: 'no_caretaker', label: 'No caretaker' },
  { id: 'hidden', label: 'Hidden' },
  { id: 'pending', label: 'Awaiting review' },
];

/** The account badges an admin needs to see next to a name. */
const AccountChips: React.FC<{ user: UserDoc | undefined }> = ({ user }) => {
  if (!user) return null;
  return (
    <>
      {user.status === 'suspended' && (
        <span className="px-1.5 py-0.5 rounded bg-red-500/25 text-red-300 text-[9.5px] font-black uppercase">
          Suspended
        </span>
      )}
      {!user.approved && (
        <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[9.5px] font-black uppercase">
          Unapproved
        </span>
      )}
    </>
  );
};

/**
 * Every building, where it is, and who runs it.
 *
 * Two things this does that the denormalised contact cards on the listing
 * cannot. It resolves `landlordId` and `caretakerIds` against the live user
 * records, so the account state beside a name — suspended, unapproved — is
 * current rather than whatever was copied onto the building when it was
 * created. And it shows *every* caretaker: the building carries a single
 * `caretaker` card for display, while `caretakerIds` is an array, so a block
 * with two managers only ever showed one of them.
 */
export const BuildingsDirectory: React.FC = () => {
  const { addToast, backendLive } = useApp();

  const [buildings, setBuildings] = useState<Property[]>([]);
  const [people, setPeople] = useState<Map<string, UserDoc>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [peopleUnavailable, setPeopleUnavailable] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const refresh = useCallback(async () => {
    setLoading(true);
    let rows: Property[] = [];
    try {
      rows = await listAllBuildings();
      setBuildings(rows);
      setError(null);
    } catch (err) {
      console.error('[keja-hunt] could not load buildings:', err);
      setError(friendlyError(err));
      addToast('Could not load buildings', friendlyError(err), 'error');
      setLoading(false);
      return;
    }

    // One batched lookup for every owner and caretaker across every building,
    // rather than a read per building or the whole user collection.
    const uids = rows.flatMap(b => [b.landlordId, ...(b.caretakerIds ?? [])]).filter(Boolean) as string[];
    try {
      const docs = await getUsersByIds(uids);
      setPeople(new Map(docs.map(u => [u.uid, u])));
      setPeopleUnavailable(false);
    } catch (err) {
      // Names still render from the building's own copy; only the live
      // account badges are lost, so this degrades rather than fails.
      console.error('[keja-hunt] could not resolve owners and caretakers:', err);
      setPeople(new Map());
      setPeopleUnavailable(true);
    }
    setLoading(false);
  }, [addToast]);

  useEffect(() => {
    if (backendLive) void refresh();
    else setLoading(false);
  }, [backendLive, refresh]);

  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return buildings
      .filter(b => {
        switch (filter) {
          case 'unclaimed': return !b.landlordId;
          case 'no_caretaker': return (b.caretakerIds ?? []).length === 0;
          case 'hidden': return b.publiclyVisible === false;
          case 'pending': return b.reviewStatus === 'pending_review';
          default: return true;
        }
      })
      .filter(b => {
        if (!term) return true;
        const names = [
          b.landlordId ? people.get(b.landlordId)?.name : b.landlordClaim?.name,
          b.landlord?.name,
          ...(b.caretakerIds ?? []).map(id => people.get(id)?.name),
        ];
        return [b.title, b.buildingName, b.location?.area, b.location?.street, b.location?.county, ...names]
          .some(v => (v ?? '').toLowerCase().includes(term));
      })
      // Grouped by area so "where are our buildings" reads off the page.
      .sort((a, b) =>
        (a.location?.area ?? '').localeCompare(b.location?.area ?? '')
        || a.title.localeCompare(b.title));
  }, [buildings, filter, query, people]);

  if (!backendLive) {
    return (
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-white mb-1">The buildings directory needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to list real buildings here.</p>
        </div>
      </div>
    );
  }

  const areas = new Set(buildings.map(b => b.location?.area).filter(Boolean));
  let lastArea: string | null = null;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            <span>Buildings, locations and who runs them ({buildings.length})</span>
          </h3>
          <p className="text-[11px] text-slate-400 mt-1">
            Every building on the platform across {areas.size} area{areas.size === 1 ? '' : 's'},
            hidden ones included — a suspended landlord's blocks stay listed here after they
            drop out of public browse.
          </p>
        </div>
        <button
          onClick={() => void refresh()}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {peopleUnavailable && (
        <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700 text-[11px] text-slate-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Owner and caretaker accounts could not be read. Names below come from the building's
            own record, so they may be out of date and no suspension badges are shown.
          </span>
        </div>
      )}

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by building, area, street, owner or caretaker"
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
        />
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {FILTERS.map(f => {
          const count = f.id === 'all' ? buildings.length : buildings.filter(b => {
            switch (f.id) {
              case 'unclaimed': return !b.landlordId;
              case 'no_caretaker': return (b.caretakerIds ?? []).length === 0;
              case 'hidden': return b.publiclyVisible === false;
              case 'pending': return b.reviewStatus === 'pending_review';
              default: return false;
            }
          }).length;
          return (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1.5 rounded-xl font-bold transition-colors ${
                filter === f.id
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
              }`}
            >
              {f.label} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading buildings…</span>
        </div>
      ) : error ? (
        <div className="py-8 px-4 text-center space-y-1.5">
          <AlertCircle className="w-5 h-5 text-red-400 mx-auto" />
          <p className="text-[11px] font-bold text-red-300">Buildings could not be read</p>
          <p className="text-[11px] text-slate-400 max-w-md mx-auto">{error}</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-slate-500">
          {buildings.length === 0 ? 'No buildings yet.' : 'No building matches that search or filter.'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map(b => {
            const owner = b.landlordId ? people.get(b.landlordId) : undefined;
            const caretakerIds = b.caretakerIds ?? [];
            const area = b.location?.area ?? 'Unknown area';
            const newArea = area !== lastArea;
            lastArea = area;

            return (
              <React.Fragment key={b.id}>
                {newArea && (
                  <li className="pt-2 first:pt-0">
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-500">
                      <MapPin className="w-3 h-3 text-emerald-500" />
                      <span>{area}</span>
                      <span className="flex-1 h-px bg-slate-800" />
                    </div>
                  </li>
                )}

                <li className={`p-4 rounded-2xl border space-y-3 ${
                  b.publiclyVisible === false
                    ? 'bg-red-950/20 border-red-900/50'
                    : 'bg-slate-950 border-slate-800'
                }`}>
                  {/* --- the building itself --- */}
                  <div className="flex items-start gap-3">
                    {b.images?.[0] && (
                      <img src={b.images[0]} alt="" className="w-12 h-12 rounded-xl object-cover shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white truncate">{b.buildingName || b.title}</span>
                        {b.verified && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[9.5px] font-bold flex items-center gap-1">
                            <BadgeCheck className="w-3 h-3" /> Verified
                          </span>
                        )}
                        {b.publiclyVisible === false && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/25 text-red-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <EyeOff className="w-3 h-3" /> Hidden
                          </span>
                        )}
                        {b.reviewStatus === 'pending_review' && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Awaiting review
                          </span>
                        )}
                        {isHotActive(b) && (
                          <span className="px-1.5 py-0.5 rounded bg-orange-500/25 text-orange-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <Flame className="w-3 h-3" /> Hot
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-400 mt-0.5 flex items-center gap-1 flex-wrap">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {[b.location?.street, area, b.location?.county].filter(Boolean).join(', ')}
                        </span>
                      </p>
                      <p className="text-[10.5px] text-slate-500 mt-0.5 flex items-center gap-2.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Home className="w-3 h-3" />
                          {b.totalUnitsInBuilding ?? '—'} unit{b.totalUnitsInBuilding === 1 ? '' : 's'}
                          {typeof b.availableUnitsCount === 'number' && `, ${b.availableUnitsCount} vacant`}
                        </span>
                        {typeof b.priceKsh === 'number' && <span>KSh {b.priceKsh.toLocaleString()}/mo</span>}
                        {b.managedBy && <span>{b.managedBy}</span>}
                      </p>
                    </div>
                  </div>

                  {/* --- who runs it --- */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2.5 border-t border-slate-800">
                    {/* Owner */}
                    <div className="space-y-1">
                      <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <UserIcon className="w-3 h-3" /> Owner
                      </div>
                      {owner ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-100">{owner.name || 'Unnamed'}</span>
                            <AccountChips user={owner} />
                          </div>
                          {owner.phone && (
                            <a href={`tel:${owner.phone}`} className="text-[10.5px] text-slate-400 hover:text-emerald-400 flex items-center gap-1">
                              <Phone className="w-3 h-3" />{formatE164ForDisplay(owner.phone)}
                            </a>
                          )}
                        </div>
                      ) : b.landlordClaim ? (
                        // A caretaker added this and named a landlord who has
                        // not registered. The claim is unverified by anyone.
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-100">{b.landlordClaim.name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-300 text-[9.5px] font-black uppercase">
                              No account — claimed by caretaker
                            </span>
                          </div>
                          <a href={`tel:${b.landlordClaim.phone}`} className="text-[10.5px] text-slate-400 hover:text-emerald-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" />{formatE164ForDisplay(b.landlordClaim.phone)}
                          </a>
                        </div>
                      ) : b.landlordId ? (
                        <span className="text-[10.5px] text-slate-500 italic">
                          Account {b.landlordId.slice(0, 8)}… could not be read
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-amber-400 flex items-center gap-1">
                          <ShieldOff className="w-3 h-3" /> No owner on record
                        </span>
                      )}
                    </div>

                    {/* Caretakers — all of them, not just the display card's one */}
                    <div className="space-y-1">
                      <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-500 flex items-center gap-1">
                        <HardHat className="w-3 h-3" /> Caretaker{caretakerIds.length === 1 ? '' : 's'}
                        {caretakerIds.length > 1 && ` (${caretakerIds.length})`}
                      </div>
                      {caretakerIds.length === 0 ? (
                        <span className="text-[10.5px] text-slate-500 italic">None assigned</span>
                      ) : (
                        <ul className="space-y-0.5">
                          {caretakerIds.map(id => {
                            const c = people.get(id);
                            return (
                              <li key={id} className="space-y-0.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-slate-100">
                                    {c?.name ?? `${id.slice(0, 8)}… could not be read`}
                                  </span>
                                  <AccountChips user={c} />
                                </div>
                                {c?.phone && (
                                  <a href={`tel:${c.phone}`} className="text-[10.5px] text-slate-400 hover:text-emerald-400 flex items-center gap-1">
                                    <Phone className="w-3 h-3" />{formatE164ForDisplay(c.phone)}
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      )}
    </div>
  );
};
