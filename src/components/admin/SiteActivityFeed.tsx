import React, { useEffect, useState } from 'react';
import { Activity as ActivityIcon, AlertCircle, ChevronDown, Loader2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ActivityEntry, FirestoreTimestamp } from '../../types/backend';
import { watchAllActivity } from '../../services/firebase/activity';
import { friendlyError } from '../../services/firebase/errors';
import { SAMPLE_ACTIVITY } from '../../data/sampleAdminData';

const ROLE_TONE: Record<string, string> = {
  landlord: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  caretaker: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  admin: 'bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300',
  tenant: 'bg-sky-500/20 text-sky-700 dark:text-sky-300',
};

/** "3 min ago" down to the minute, then dates. Precision nobody needs is noise. */
function ago(ts: FirestoreTimestamp | null): string {
  if (!ts?.toDate) return 'just now';
  const secs = Math.max(0, (Date.now() - ts.toDate().getTime()) / 1000);
  if (secs < 60) return 'just now';
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`;
  return ts.toDate().toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

/**
 * Every management action on the site, newest first, live.
 *
 * The same entries a landlord sees for their own block, unfiltered by
 * building. It answers the question an operator actually has — what is
 * happening right now — which the invented growth chart that used to sit here
 * could not, because its numbers were literals in the source.
 *
 * What it does NOT show, and cannot: an action a client chose not to log.
 * Rules cannot require a companion write, so the trail is a convention the app
 * honours rather than a guarantee the server enforces. Closing that gap needs
 * a Cloud Functions trigger — see the note at the top of activity.ts.
 */
export const SiteActivityFeed: React.FC<{ max?: number }> = ({ max = 60 }) => {
  const { backendLive, properties } = useApp();
  const [fetched, setEntries] = useState<ActivityEntry[] | null>(null);
  /* A site where nobody has done anything yet still has to show what the feed
     looks like when they do. Samples only once the subscription has reported
     an genuinely empty collection — never while connecting, never on error. */
  const entries: ActivityEntry[] | null =
    fetched !== null && fetched.length === 0 ? SAMPLE_ACTIVITY : fetched;
  const [error, setError] = useState<string | null>(null);
  /* Collapsed on arrival. The feed is reference material, not work waiting on
     anybody, and left expanded it was sixty cards of "moved unit S2A from
     Occupied to Vacant" standing between the admin and everything below it. */
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!backendLive) return;
    setError(null);
    return watchAllActivity(
      rows => { setEntries(rows); setError(null); },
      max,
      err => setError(friendlyError(err))
    );
  }, [backendLive, max]);

  if (!backendLive) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-900 dark:text-white mb-1">The activity feed needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to watch the site live.</p>
        </div>
      </div>
    );
  }

  return (
    /* `p-2.5` on a phone rather than `p-5`: the entries are cards inside a
       card, and 20px of panel padding on each side was costing a tenth of the
       screen's width to draw a gutter nobody reads. */
    <div className="p-2.5 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 sm:space-y-4 text-xs">
      {/* The whole header is the toggle, not a chevron floated to one side of
          it: on a phone a 16px target beside a tappable-looking row is the one
          part of the row that does anything. */}
      <button
        type="button"
        onClick={() => setIsOpen(open => !open)}
        aria-expanded={isOpen}
        className="w-full text-left flex items-center justify-between gap-2 px-1 sm:px-0"
      >
        <h3 className="min-w-0 text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ActivityIcon className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span className="truncate">Live site activity</span>
          {entries && entries.length > 0 && (
            <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-extrabold text-slate-500 dark:text-slate-400">
              {entries.length}
            </span>
          )}
        </h3>

        <span className="shrink-0 flex items-center gap-1.5 sm:gap-2">
          {!error && (
            <span className="flex items-center gap-1.5 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Streaming
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-slate-400 dark:text-slate-500 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </span>
      </button>

      {/* Collapsed, the panel still has to earn its row. One line saying what
          happened last is the whole reason to glance at a feed — the other
          fifty-nine entries are what the toggle is for. */}
      {!isOpen && (
        <p className="px-1 sm:px-0 text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 truncate">
          {error
            ? 'Could not load — open for details'
            : entries === null
              ? 'Connecting…'
              : entries.length === 0
                ? 'Nothing logged yet'
                : `Latest: ${entries[0].summary}`}
        </p>
      )}

      {/* The subscription runs whether or not the panel is open. It is one
          capped listener, and it is what lets the collapsed row show a true
          count and a real last line instead of waiting to be asked. */}
      {isOpen && (error ? (
        <div className="py-8 px-4 text-center space-y-1">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 mx-auto" />
          <p className="text-[11px] font-bold text-red-700 dark:text-red-300">The feed could not load</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-sm mx-auto">{error}</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-1">
            This view is admin-only. If you are signed in as an admin and still see this,
            the collection-group index on <code>activity</code> may not be deployed.
          </p>
        </div>
      ) : entries === null ? (
        <div className="py-10 flex items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Connecting…</span>
        </div>
      ) : entries.length === 0 ? (
        <p className="py-10 text-center text-slate-500 dark:text-slate-400">
          Nothing logged yet. Entries appear as landlords and caretakers manage their buildings.
        </p>
      ) : (
        <ul className="space-y-1.5 sm:space-y-2 max-h-[22rem] sm:max-h-[32rem] overflow-y-auto overscroll-contain sm:pr-1">
          {entries.map(e => {
            const building = properties.find(p => p.id === e.propertyId);
            return (
              <li
                key={`${e.propertyId}-${e.id}`}
                className="p-2 sm:p-3 rounded-xl sm:rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                {/* There used to be an icon tile here, keyed on `e.action`.
                    It said nothing the summary beside it did not already say
                    in words, and could not have: `Plus` stood for both
                    `building_added` and `unit_added`, `Pencil` for both
                    `listing_edited` and `unit_edited`. With no tooltip, no
                    label and the same neutral tile whether something was
                    created or deleted, it was a column of decoration costing
                    ~32px of row width on a phone. */}
                {/* `leading-snug`, not `leading-relaxed`: at this size the
                    extra line spacing was adding a whole row's worth of height
                    to every two-line summary. */}
                <p className="text-[10px] sm:text-[11px] text-slate-800 dark:text-slate-200 leading-snug">{e.summary}</p>
                <div className="flex items-center gap-x-1.5 gap-y-0.5 flex-wrap mt-0.5 sm:mt-1 text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="font-bold text-slate-500 dark:text-slate-400">{e.actorName}</span>
                  <span className={`px-1 py-px sm:px-1.5 sm:py-0.5 rounded font-bold uppercase ${
                    ROLE_TONE[e.actorRole] ?? 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}>
                    {e.actorRole}
                  </span>
                  {building && <span className="truncate">{building.title}</span>}
                  <span>{ago(e.createdAt)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      ))}
    </div>
  );
};
