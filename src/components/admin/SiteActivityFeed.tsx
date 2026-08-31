import React, { useEffect, useState } from 'react';
import {
  Activity as ActivityIcon, AlertCircle, Loader2, Building2, Plus, Pencil,
  Trash2, ArrowRightLeft, Film, UserPlus, UserMinus, Flame,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { ActivityAction, ActivityEntry, FirestoreTimestamp } from '../../types/backend';
import { watchAllActivity } from '../../services/firebase/activity';
import { friendlyError } from '../../services/firebase/errors';

const ICONS: Record<ActivityAction, React.ComponentType<{ className?: string }>> = {
  building_added: Plus,
  building_edited: Building2,
  listing_edited: Pencil,
  unit_added: Plus,
  unit_edited: Pencil,
  unit_removed: Trash2,
  unit_status_changed: ArrowRightLeft,
  unit_media_changed: Film,
  caretaker_assigned: UserPlus,
  caretaker_removed: UserMinus,
  hot_requested: Flame,
};

const ROLE_TONE: Record<string, string> = {
  landlord: 'bg-emerald-500/20 text-emerald-300',
  caretaker: 'bg-amber-500/20 text-amber-300',
  admin: 'bg-fuchsia-500/20 text-fuchsia-300',
  tenant: 'bg-sky-500/20 text-sky-300',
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
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-white mb-1">The activity feed needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to watch the site live.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <ActivityIcon className="w-4 h-4 text-emerald-400" />
          <span>Live site activity</span>
        </h3>
        {!error && (
          <span className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Streaming
          </span>
        )}
      </div>

      {error ? (
        <div className="py-8 px-4 text-center space-y-1">
          <AlertCircle className="w-5 h-5 text-red-400 mx-auto" />
          <p className="text-[11px] font-bold text-red-300">The feed could not load</p>
          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">{error}</p>
          <p className="text-[10px] text-slate-500 pt-1">
            This view is admin-only. If you are signed in as an admin and still see this,
            the collection-group index on <code>activity</code> may not be deployed.
          </p>
        </div>
      ) : entries === null ? (
        <div className="py-10 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Connecting…</span>
        </div>
      ) : entries.length === 0 ? (
        <p className="py-10 text-center text-slate-500">
          Nothing logged yet. Entries appear as landlords and caretakers manage their buildings.
        </p>
      ) : (
        <ul className="space-y-2 max-h-[32rem] overflow-y-auto pr-1">
          {entries.map(e => {
            const Icon = ICONS[e.action] ?? Pencil;
            const building = properties.find(p => p.id === e.propertyId);
            return (
              <li
                key={`${e.propertyId}-${e.id}`}
                className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-start gap-3"
              >
                <div className="w-7 h-7 rounded-xl bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-slate-200 leading-relaxed">{e.summary}</p>
                  <div className="flex items-center gap-2 flex-wrap mt-1 text-[10px] text-slate-500">
                    <span className="font-bold text-slate-400">{e.actorName}</span>
                    <span className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                      ROLE_TONE[e.actorRole] ?? 'bg-slate-800 text-slate-400'
                    }`}>
                      {e.actorRole}
                    </span>
                    {building && <span className="truncate">{building.title}</span>}
                    <span>{ago(e.createdAt)}</span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
