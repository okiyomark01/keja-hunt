import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2, MapPin, Search, Loader2, AlertCircle, User as UserIcon,
  HardHat, BadgeCheck, EyeOff, Flame, ShieldOff, Clock, Phone, Loader2 as Spinner, ShieldX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import type { UserDoc } from '../../types/backend';
import { listAllBuildings } from '../../services/firebase/properties';
import { getUsersByIds, setBuildingVerified } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { formatE164ForDisplay } from '../../services/firebase/auth';
import { isHotActive } from '../../utils/hotListing';
import { useCentredStrip } from '../../hooks/useCentredStrip';
import { SAMPLE_ACCOUNTS, SAMPLE_BUILDINGS } from '../../data/sampleAdminData';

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
        <span className="px-1.5 py-0.5 rounded bg-red-500/25 text-red-700 dark:text-red-300 text-[9.5px] font-black uppercase">
          Suspended
        </span>
      )}
      {!user.approved && (
        <span className="px-1.5 py-0.5 rounded bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[9.5px] font-black uppercase">
          Unapproved
        </span>
      )}
    </>
  );
};

/** Up to two initials, for the avatar standing in where there is no photo. */
const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() ?? '').join('') || '?';

/**
 * One named person on a building, with the way to reach them.
 *
 * The phone used to be a bare `tel:` link styled as body text — the single most
 * useful control on the card, and the one hardest to hit on a phone. It is a
 * button now, sized like one.
 */
const PersonRow: React.FC<{
  name: string;
  phone?: string | null;
  tone: 'owner' | 'caretaker';
  chips?: React.ReactNode;
  /**
   * Sharing a row with another person rather than having one to itself.
   *
   * Half a phone's width cannot hold an avatar, a name, sixteen digits and a
   * call button in a line, so the name and number stack and everything shrinks
   * a step. Used by the caretaker list, where two managers side by side beat
   * two stacked rows.
   */
  compact?: boolean;
}> = ({ name, phone, tone, chips, compact = false }) => (
  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
    <span
      className={`rounded-full shrink-0 flex items-center justify-center font-black ${
        compact ? 'w-6 h-6 text-[8.5px]' : 'w-7 h-7 text-[9.5px]'
      } ${
        tone === 'owner'
          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
      }`}
    >
      {initials(name)}
    </span>

    {/* Alone on the row, name and number sit on one line: the number is the
        fixed part — the same width for everyone — so it is `shrink-0` and the
        name is what gives way. The other way round, a long name would push the
        number into an ellipsis and leave it useless. Chips follow and may
        wrap, because a suspended owner is worth a second line and a phone
        number is not. */}
    <div className={`min-w-0 flex-1 ${compact ? '' : 'flex items-center gap-1.5 flex-wrap'}`}>
      <span className={`block font-bold text-slate-900 dark:text-slate-100 truncate min-w-0 ${
        compact ? 'text-[10.5px] leading-tight' : 'text-[11px]'
      }`}>
        {name}
      </span>
      {phone && (
        <span className={`text-slate-500 dark:text-slate-400 tabular-nums ${
          compact ? 'block text-[9.5px] leading-tight truncate' : 'shrink-0 text-[10px]'
        }`}>
          {formatE164ForDisplay(phone)}
        </span>
      )}
      {chips}
    </div>

    {phone && (
      <a
        href={`tel:${phone}`}
        aria-label={`Call ${name}`}
        className={`rounded-lg shrink-0 flex items-center justify-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:border-emerald-600 hover:text-white active:scale-95 transition-all ${
          compact ? 'w-6 h-6' : 'w-7 h-7'
        }`}
      >
        <Phone className="w-3 h-3" />
      </a>
    )}
  </div>
);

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

  const [fetchedBuildings, setBuildings] = useState<Property[]>([]);
  const [fetchedPeople, setPeople] = useState<Map<string, UserDoc>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [peopleUnavailable, setPeopleUnavailable] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  /** The block whose badge is being written. Locks just that card's button. */
  const [busyId, setBusyId] = useState<string | null>(null);

  // The filter row scrolls, so the chosen pill is pulled to the middle of it.
  const { stripRef, itemRef } = useCentredStrip(filter);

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

  /**
   * Fixtures stand in for a directory with nothing in it.
   *
   * Only when the read itself succeeded: `error` still wins, because a denial
   * and an empty platform must not render as the same screen. One real
   * building displaces the whole set, so a sample never sits beside a record.
   */
  const sampleMode = !loading && error === null && fetchedBuildings.length === 0;
  const [sampleRows, setSampleRows] = useState<Property[]>(SAMPLE_BUILDINGS);
  const buildings = sampleMode ? sampleRows : fetchedBuildings;
  const people = sampleMode
    ? new Map(SAMPLE_ACCOUNTS.map(u => [u.uid, u]))
    : fetchedPeople;

  /**
   * Grant or revoke the verified badge.
   *
   * It lives here rather than on a screen of its own. Confirming a caretaker's
   * claim in the review queue already awards the badge, so a separate
   * verification list only ever held two kinds of block: ones the queue was
   * about to decide, and ones that never went through it because their owner
   * added them personally. The second kind is what this is for — and this is
   * the screen already listing every block with who owns and runs it, which is
   * what an admin weighs before granting it.
   */
  const toggleVerified = async (b: Property) => {
    if (sampleMode) {
      setSampleRows(prev =>
        prev.map(row => (row.id === b.id ? { ...row, verified: !b.verified } : row)));
      addToast(
        b.verified ? 'Badge removed' : 'Listing verified',
        `Sample row — ${b.buildingName || b.title} is not written anywhere.`,
        'info'
      );
      return;
    }

    setBusyId(b.id);
    try {
      await setBuildingVerified(b.id, !b.verified);
      setBuildings(prev =>
        prev.map(row => (row.id === b.id ? { ...row, verified: !b.verified } : row)));
      addToast(
        b.verified ? 'Badge removed' : 'Listing verified',
        b.verified
          ? `${b.buildingName || b.title} no longer shows the verified badge.`
          : `${b.buildingName || b.title} now shows the green verified badge to house hunters.`,
        'success'
      );
    } catch (err) {
      addToast('Could not change verification', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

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
      <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-900 dark:text-white mb-1">The buildings directory needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to list real buildings here.</p>
        </div>
      </div>
    );
  }

  let lastArea: string | null = null;

  return (
    <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
      {/* The blurb and the Refresh button that used to sit here are gone by
          request. The list still loads on mount and after every filter change
          reads from what is already in memory, so the only thing lost is a
          manual re-read — switching tabs and back remounts and refetches. */}
      <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
        <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <span>Buildings, locations and who runs them ({buildings.length})</span>
      </h3>

      {peopleUnavailable && (
        <div className="p-3 rounded-2xl bg-slate-100/60 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            Owner and caretaker accounts could not be read. Names below come from the building's
            own record, so they may be out of date and no suspension badges are shown.
          </span>
        </div>
      )}

      <div className="relative">
        {/* `h-8` and `text-[11px]`: the field inherited `text-xs` from the
            panel and stood a full 40px tall for a one-line search. The
            placeholder is shorter for the same reason — the old one ran past
            the edge of a phone and was clipped mid-word, so the last thing it
            listed could not be read anyway. */}
        <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search buildings, areas, people"
          aria-label="Search buildings"
          className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/60"
        />
      </div>

      {/* One scrolling row rather than a wrapping block.
          Five pills at `text-xs` wrapped onto three lines on a phone and put a
          paragraph-sized slab of chips above the list. Scrolling keeps the
          filter bar one row tall at every width, and the count no longer wears
          brackets — nothing else on the card is parenthesised. */}
      <div
        ref={stripRef}
        /* No `scroll-smooth` here. `scroll-behavior: smooth` also applies to a
           plain `scrollLeft` assignment, so the browser would animate towards
           every frame the tween writes and the two would fight. */
        className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain no-scrollbar -mx-3 px-3 sm:mx-0 sm:px-0"
      >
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
              ref={itemRef(f.id)}
              onClick={() => setFilter(f.id)}
              className={`shrink-0 h-7 px-2.5 rounded-lg border text-[10.5px] font-bold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                filter === f.id
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <span>{f.label}</span>
              {/* The count is the secondary half of the pill, so it is set
                  apart rather than glued on in brackets — and a filter that
                  would return nothing says so before it is pressed. */}
              <span className={`tabular-nums text-[9.5px] font-black ${
                filter === f.id
                  ? 'text-white/70'
                  : count === 0
                    ? 'text-slate-300 dark:text-slate-600'
                    : 'text-slate-400 dark:text-slate-500'
              }`}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading buildings…</span>
        </div>
      ) : error ? (
        <div className="py-8 px-4 text-center space-y-1.5">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 mx-auto" />
          <p className="text-[11px] font-bold text-red-700 dark:text-red-300">Buildings could not be read</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">{error}</p>
        </div>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-slate-500 dark:text-slate-400">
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
                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <MapPin className="w-3 h-3 text-emerald-500" />
                      <span>{area}</span>
                      <span className="flex-1 h-px bg-slate-100 dark:bg-slate-800" />
                    </div>
                  </li>
                )}

                {/* A card with three bands — what the building is, its
                    numbers, who runs it — instead of one box of small grey
                    lines. Hidden blocks get a red rail down the left edge
                    rather than a red wash across the whole card: the state
                    still reads at a glance, and the text on top of it stays
                    on the same neutral surface as every other card. */}
                {/* `shadow-sm`: the card and the panel it sits in are both
                    white, so the border alone was doing all the separating. */}
                <li className={`rounded-2xl border overflow-hidden bg-white dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow ${
                  b.publiclyVisible === false
                    ? 'border-red-200 dark:border-red-900/50 border-l-4 border-l-red-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}>
                  {/* --- the building itself --- */}
                  <div className="p-2.5 sm:p-4 flex items-start gap-2.5 sm:gap-3">
                    {b.images?.[0] ? (
                      <img
                        loading="lazy"
                        decoding="async"
                        src={b.images[0]}
                        alt=""
                        className="w-11 h-11 sm:w-16 sm:h-16 rounded-lg sm:rounded-xl object-cover shrink-0 bg-slate-100 dark:bg-slate-800"
                      />
                    ) : (
                      // A slot that is always filled keeps every title on the
                      // same left edge; without it a photoless block sits 68px
                      // out of line with the one above it.
                      <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-lg sm:rounded-xl shrink-0 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        <Building2 className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400 dark:text-slate-600" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <h4 className="font-extrabold text-[13px] sm:text-sm text-slate-900 dark:text-white truncate">
                        {b.buildingName || b.title}
                      </h4>

                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                          {[b.location?.street, area, b.location?.county].filter(Boolean).join(', ')}
                        </span>
                      </p>

                      {/* Status below the name, not beside it. Four badges on
                          the title row pushed the name into a two-character
                          truncation on a phone — the one thing on the card
                          that must always be readable. */}
                      <div className="flex items-center gap-1 flex-wrap mt-1">
                        {b.verified && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-bold flex items-center gap-1">
                            <BadgeCheck className="w-3 h-3" /> Verified
                          </span>
                        )}
                        {b.publiclyVisible === false && (
                          <span className="px-1.5 py-0.5 rounded-md bg-red-500/15 text-red-700 dark:text-red-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <EyeOff className="w-3 h-3" /> Hidden
                          </span>
                        )}
                        {b.reviewStatus === 'pending_review' && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Awaiting review
                          </span>
                        )}
                        {isHotActive(b) && (
                          <span className="px-1.5 py-0.5 rounded-md bg-orange-500/15 text-orange-700 dark:text-orange-300 text-[9.5px] font-black uppercase flex items-center gap-1">
                            <Flame className="w-3 h-3" /> Hot
                          </span>
                        )}
                        {/* The badge and its control sit together, at the end
                            of the row that already reports the block's state.
                            A block still awaiting review gets no button: the
                            queue is about to decide it, and confirming there
                            awards the badge anyway — offering it twice is what
                            the separate verification list was doing wrong. */}
                        {b.reviewStatus !== 'pending_review' && (
                          <button
                            type="button"
                            onClick={() => void toggleVerified(b)}
                            disabled={busyId === b.id}
                            className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold flex items-center gap-1 border transition-colors disabled:opacity-50 ${
                              b.verified
                                ? 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-red-300 hover:text-red-600 dark:hover:text-red-400'
                                : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-500'
                            }`}
                          >
                            {busyId === b.id ? (
                              <Spinner className="w-3 h-3 animate-spin" />
                            ) : b.verified ? (
                              <ShieldX className="w-3 h-3" />
                            ) : (
                              <BadgeCheck className="w-3 h-3" />
                            )}
                            <span>{b.verified ? 'Remove badge' : 'Verify'}</span>
                          </button>
                        )}
                        {b.managedBy && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[9.5px] font-bold">
                            {b.managedBy}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* --- the numbers ---
                      Three tiles rather than a run-on grey line. These are the
                      figures an admin scans down a column of cards for, and a
                      number set in the same size and colour as the words around
                      it cannot be scanned at all. */}
                  <div className="px-2.5 sm:px-4 pb-2.5 sm:pb-3 grid grid-cols-3 gap-1.5 sm:gap-2">
                    {[
                      { label: 'Units', value: b.totalUnitsInBuilding ?? '—' },
                      {
                        label: 'Vacant',
                        value: typeof b.availableUnitsCount === 'number' ? b.availableUnitsCount : '—',
                        tone: (b.availableUnitsCount ?? 0) > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : undefined,
                      },
                      {
                        label: 'Rent',
                        value: typeof b.priceKsh === 'number' ? `${(b.priceKsh / 1000).toFixed(0)}k` : '—',
                      },
                    ].map(stat => (
                      <div
                        key={stat.label}
                        className="px-2 py-1 sm:py-1.5 rounded-lg sm:rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800"
                      >
                        <div className="text-[8.5px] leading-tight font-black uppercase tracking-wider text-slate-400 dark:text-slate-500">
                          {stat.label}
                        </div>
                        <div className={`text-[12px] sm:text-[13px] font-extrabold leading-tight tabular-nums ${
                          stat.tone ?? 'text-slate-900 dark:text-white'
                        }`}>
                          {stat.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* --- who runs it --- */}
                  <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-2.5 sm:px-4 py-2.5 sm:py-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
                    {/* Owner */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
                        <UserIcon className="w-3 h-3" /> Owner
                      </div>
                      {owner ? (
                        <PersonRow
                          name={owner.name || 'Unnamed'}
                          phone={owner.phone}
                          tone="owner"
                          chips={<AccountChips user={owner} />}
                        />
                      ) : b.landlordClaim ? (
                        // A caretaker added this and named a landlord who has
                        // not registered. The claim is unverified by anyone.
                        <PersonRow
                          name={b.landlordClaim.name}
                          phone={b.landlordClaim.phone}
                          tone="owner"
                          chips={
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9px] font-black uppercase">
                              No account
                            </span>
                          }
                        />
                      ) : b.landlordId ? (
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400 italic">
                          Account {b.landlordId.slice(0, 8)}… could not be read
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <ShieldOff className="w-3 h-3" /> No owner on record
                        </span>
                      )}
                    </div>

                    {/* Caretakers — all of them, not just the display card's one */}
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-[9.5px] font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-1">
                        <HardHat className="w-3 h-3" /> Caretaker{caretakerIds.length === 1 ? '' : 's'}
                        {caretakerIds.length > 1 && ` (${caretakerIds.length})`}
                      </div>
                      {caretakerIds.length === 0 ? (
                        <span className="text-[10.5px] text-slate-500 dark:text-slate-400 italic">None assigned</span>
                      ) : (
                        /* Two across, not two down. A block rarely has more
                           than two managers, and stacking them spent a row of
                           the card on each — the whole reason the card was
                           tall. A third wraps onto the next line. */
                        <ul className="grid grid-cols-2 gap-x-2 gap-y-1.5">
                          {caretakerIds.map(id => {
                            const c = people.get(id);
                            return (
                              <li key={id} className="min-w-0">
                                <PersonRow
                                  compact
                                  name={c?.name ?? `${id.slice(0, 8)}… could not be read`}
                                  phone={c?.phone}
                                  tone="caretaker"
                                  chips={<AccountChips user={c} />}
                                />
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
