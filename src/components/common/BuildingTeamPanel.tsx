import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Loader2, UserPlus, UserMinus, History, AlertCircle, RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Property } from '../../types';
import type { UserDoc, ActivityEntry } from '../../types/backend';
import { findUsersByRole } from '../../services/firebase/admin';
import { setCaretakers } from '../../services/firebase/properties';
import { watchActivity, record as recordActivity, summarise } from '../../services/firebase/activity';
import { friendlyError } from '../../services/firebase/errors';
import { formatE164ForDisplay } from '../../services/firebase/auth';
import { SelectDropdown } from './SelectDropdown';

/**
 * The landlord's view of one building: who manages it, and what they have been
 * doing to it.
 *
 * Assignment is the mechanism the whole permission model rests on — a caretaker
 * can do nothing to a building until their uid is in `caretakerIds` here. The
 * feed below is the other half of it: having handed someone that authority, the
 * landlord can see how it is being used.
 */
export const BuildingTeamPanel: React.FC<{ property: Property }> = ({ property }) => {
  const { addToast, backendLive, currentUid, currentUser, userRole } = useApp();

  const [caretakers, setCaretakerList] = useState<UserDoc[]>([]);
  const [assigned, setAssigned] = useState<string[]>(property.caretakerIds ?? []);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [pick, setPick] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const isOwner = backendLive && property.landlordId === currentUid;

  const loadCaretakers = useCallback(async () => {
    setLoading(true);
    try {
      setCaretakerList(await findUsersByRole('caretaker'));
    } catch (err) {
      console.error('[keja-hunt] could not load caretakers:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!backendLive) { setLoading(false); return; }
    void loadCaretakers();
  }, [backendLive, loadCaretakers]);

  useEffect(() => {
    setAssigned(property.caretakerIds ?? []);
  }, [property.caretakerIds]);

  // The trail is live: a caretaker marking a unit vacant shows up in the
  // landlord's feed while they are looking at it.
  useEffect(() => {
    if (!backendLive || !property.id) return;
    return watchActivity(property.id, setActivity, 50);
  }, [backendLive, property.id]);

  if (!backendLive) {
    return (
      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-800 dark:text-white mb-1">Caretaker assignment needs a backend</p>
          <p>Configure Firebase to assign caretakers and see their activity on this building.</p>
        </div>
      </div>
    );
  }

  const commit = async (next: string[], action: 'caretaker_assigned' | 'caretaker_removed', who: UserDoc) => {
    setBusy(true);
    try {
      await setCaretakers(property.id, next);
      setAssigned(next);

      if (currentUid) {
        await recordActivity(property.id, { uid: currentUid, name: currentUser.name, role: userRole }, {
          action,
          targetId: who.uid,
          summary: action === 'caretaker_assigned'
            ? summarise.caretakerAssigned(who.name)
            : summarise.caretakerRemoved(who.name),
        });
      }

      addToast(
        action === 'caretaker_assigned' ? 'Caretaker assigned' : 'Caretaker removed',
        action === 'caretaker_assigned'
          ? `${who.name} can now manage ${property.title}.`
          : `${who.name} no longer has access to ${property.title}.`,
        'success'
      );
    } catch (err) {
      addToast('Could not update the team', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const assignedUsers = caretakers.filter(c => assigned.includes(c.uid));
  const available = caretakers.filter(c => !assigned.includes(c.uid) && c.status === 'active');

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
        <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-500" />
          <span>Who manages {property.buildingName || property.title}</span>
        </h3>

        {loading ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading caretakers…</span>
          </div>
        ) : (
          <>
            {assignedUsers.length === 0 ? (
              <p className="text-xs text-slate-500">
                Nobody is assigned yet. A caretaker cannot touch this building until you add them.
              </p>
            ) : (
              <ul className="space-y-2">
                {assignedUsers.map(c => (
                  <li
                    key={c.uid}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{c.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {c.phone ? formatE164ForDisplay(c.phone) : 'No phone on file'}
                        {c.status === 'suspended' ? ' • suspended' : ''}
                      </p>
                    </div>
                    {isOwner && (
                      <button
                        onClick={() => void commit(assigned.filter(id => id !== c.uid), 'caretaker_removed', c)}
                        disabled={busy}
                        className="px-2.5 py-1.5 rounded-xl bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400 text-[11px] font-bold flex items-center gap-1 shrink-0 disabled:opacity-50"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {/* Only the owner assigns. A caretaker adding themselves to another
                building is rejected by the security rules, not just hidden. */}
            {isOwner && (
              <div className="flex items-end gap-2 pt-1">
                <div className="flex-1 min-w-0">
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Add a caretaker</label>
                  <SelectDropdown
                    value={pick}
                    onChange={setPick}
                    options={[
                      { value: '', label: available.length ? 'Choose someone…' : 'No caretakers available' },
                      ...available.map(c => ({
                        value: c.uid,
                        label: `${c.name}${c.phone ? ` — ${formatE164ForDisplay(c.phone)}` : ''}`,
                      })),
                    ]}
                    variant="sidebar"
                    ariaLabel="Caretaker to assign"
                  />
                </div>
                <button
                  onClick={() => {
                    const who = available.find(c => c.uid === pick);
                    if (!who) return;
                    void commit([...assigned, who.uid], 'caretaker_assigned', who);
                    setPick('');
                  }}
                  disabled={busy || !pick}
                  className="px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Assign</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-500" />
            <span>Activity on this building</span>
          </h3>
          <button
            onClick={() => void loadCaretakers()}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
            aria-label="Refresh"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {activity.length === 0 ? (
          <p className="text-xs text-slate-500">
            Nothing recorded yet. Unit changes, listing edits and caretaker assignments show up here.
          </p>
        ) : (
          <ol className="space-y-2">
            {activity.map(entry => (
              <li key={entry.id} className="flex items-start gap-3 text-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-slate-800 dark:text-slate-200">{entry.summary}</p>
                  <p className="text-[11px] text-slate-500">
                    {entry.actorName} ({entry.actorRole})
                    {entry.createdAt?.toDate
                      ? ` • ${entry.createdAt.toDate().toLocaleString()}`
                      : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}

        <p className="text-[10px] text-slate-400 pt-1">
          Entries cannot be edited or deleted by anyone, including admins.
        </p>
      </div>
    </div>
  );
};
