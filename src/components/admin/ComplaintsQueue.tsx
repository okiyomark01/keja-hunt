import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, AlertTriangle, Loader2, ShieldOff, ShieldCheck,
  CheckCircle2, XCircle, Flag, Building2, User as UserIcon, Clock, Trash2,
  MessageSquareWarning,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import type { ComplaintDoc, ComplaintStatus, UserDoc } from '../../types/backend';
import {
  COMPLAINT_CATEGORY_LABELS, COMPLAINT_THRESHOLD, type FirestoreTimestamp,
} from '../../types/backend';
import {
  listComplaints, resolveComplaint, countByAccount, deleteComplaints,
} from '../../services/firebase/complaints';
import { getUsersByIds, suspendUser, warnUser } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { SAMPLE_COMPLAINTS, SAMPLE_USERS } from './sampleComplaints';

const when = (ts: FirestoreTimestamp | null): string => {
  if (!ts?.toDate) return 'just now';
  const d = ts.toDate();
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * The complaint queue, and the enforcement that follows from it.
 *
 * Two sections, in the order an admin should read them: accounts that have
 * crossed the threshold, then every open report. The threshold surfaces an
 * account — it never acts on one. Suspension stays a decision a person makes
 * with a reason they typed, because `suspendUser` writes that reason where the
 * suspended user reads it, and no automatic trigger can write it honestly.
 */
export const ComplaintsQueue: React.FC = () => {
  const { addToast, backendLive } = useApp();
  const auth = useAuth();

  const [fetchedComplaints, setComplaints] = useState<ComplaintDoc[]>([]);
  const [fetchedUsers, setUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * The fixtures, as state.
   *
   * Upholding or dismissing is most of what this screen does, so a preview
   * where those buttons are dead shows half the screen. Acting on a sample
   * does locally exactly what acting on a real row does — drops it out of the
   * queue, clears the flag when the count falls under the threshold — and
   * writes nothing. Toggling the preview off and on again restores them.
   */
  const [sampleComplaints, setSampleComplaints] = useState<ComplaintDoc[]>(SAMPLE_COMPLAINTS);
  const [sampleUsers, setSampleUsers] = useState<UserDoc[]>(SAMPLE_USERS);
  const [busyId, setBusyId] = useState<string | null>(null);
  /**
   * Which statuses to show. Resolved complaints are the history an admin reads
   * when the same person is reported again months later, so they are on the
   * screen rather than behind a database query nobody runs.
   */
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | 'all'>('all');
  /** Ids ticked for bulk delete. Cleared whenever the visible set changes. */
  const [selected, setSelected] = useState<Set<string>>(new Set());
  /**
   * Set when the complaints read itself failed. Distinct from an empty queue:
   * "nobody has reported anyone" and "you were not allowed to look" must never
   * render as the same screen, because only one of them means there is nothing
   * to do.
   */
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);

    // Complaints first, and only then the accounts they actually name. The
    // previous version fetched every user in parallel with this — the whole
    // directory pulled down to put a role badge beside a few names, and pulled
    // down even when the queue was empty, which is the common case.
    let open: ComplaintDoc[] = [];
    try {
      open = await listComplaints('all');
      setComplaints(open);
      setError(null);
    } catch (err) {
      console.error('[keja-hunt] could not load complaints:', err);
      setError(friendlyError(err));
      addToast('Could not load complaints', friendlyError(err), 'error');
      setUsers([]);
      setLoading(false);
      return;
    }

    // The user records supply the role badge and the enforcement buttons. The
    // complaint already carries againstName, so losing this degrades the queue
    // rather than hiding it. Deduped: a resolved and an open report against the
    // same person must not fetch them twice.
    if (open.length === 0) {
      setUsers([]);
    } else {
      try {
        setUsers(await getUsersByIds([...new Set(open.map(c => c.againstUid))]));
      } catch (err) {
        console.error('[keja-hunt] could not load the reported accounts:', err);
        setUsers([]);
      }
    }

    setLoading(false);
  }, [addToast]);

  useEffect(() => {
    if (backendLive) void refresh();
    else setLoading(false);
  }, [backendLive, refresh]);

  /**
   * Fixtures stand in for an empty queue — there is no switch.
   *
   * An empty complaints tab is both the healthy state and the one state in
   * which nothing on this screen can be judged, and a button offering to fill
   * it is a button nobody presses. Real reports displace them the instant one
   * exists, so this can only ever occupy a screen that had nothing on it.
   */
  const sampleMode = !loading && error === null && fetchedComplaints.length === 0;

  const complaints = sampleMode ? sampleComplaints : fetchedComplaints;
  const users = sampleMode ? sampleUsers : fetchedUsers;
  const loadingNow = sampleMode ? false : loading;
  const errorNow = sampleMode ? null : error;

  // The threshold counts open complaints and nothing else — resolving one is
  // precisely what clears a flag, so folding the resolved rows into this would
  // make the flag permanent.
  const openComplaints = useMemo(() => complaints.filter(c => c.status === 'open'), [complaints]);
  const counts = useMemo(() => countByAccount(openComplaints), [openComplaints]);

  const statusCounts = useMemo(() => ({
    all: complaints.length,
    open: complaints.filter(c => c.status === 'open').length,
    upheld: complaints.filter(c => c.status === 'upheld').length,
    dismissed: complaints.filter(c => c.status === 'dismissed').length,
  }), [complaints]);

  const visible = useMemo(
    () => (statusFilter === 'all' ? complaints : complaints.filter(c => c.status === statusFilter)),
    [complaints, statusFilter]
  );

  /**
   * One row per reported account, worst first.
   *
   * This used to be two cards — accounts over the threshold, then every open
   * report — which meant a flagged account's complaints were printed twice and
   * an admin had to hold "is this the same Peter Kamau?" in their head while
   * scrolling between them. Grouping says the same thing once: who has been
   * reported, how often, and what for.
   */
  const groups = useMemo(() => {
    const byAccount = new Map<string, ComplaintDoc[]>();
    for (const c of visible) {
      const rows = byAccount.get(c.againstUid);
      if (rows) rows.push(c);
      else byAccount.set(c.againstUid, [c]);
    }

    return [...byAccount.entries()]
      .map(([uid, rows]) => {
        const openCount = counts.get(uid) ?? 0;
        return {
          uid,
          count: openCount,
          flagged: openCount >= COMPLAINT_THRESHOLD,
          user: users.find(u => u.uid === uid) ?? null,
          rows: [...rows].sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)),
        };
      })
      // Flagged first, then by how much there is to read about them.
      .sort((a, b) => (b.count - a.count) || (b.rows.length - a.rows.length));
  }, [visible, counts, users]);

  const toggleSelected = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const visibleIds = visible.map(c => c.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every(id => selected.has(id));

  const toggleSelectAll = () => {
    setSelected(allVisibleSelected ? new Set() : new Set(visibleIds));
  };

  /**
   * Deletes the ticked complaints.
   *
   * Resolving is the usual answer and keeps the record; this removes it
   * entirely, which is why it asks first and says how many. Intended for test
   * rows and spam rather than for closing genuine reports.
   */
  const deleteSelected = async () => {
    const ids = visibleIds.filter(id => selected.has(id));
    if (ids.length === 0) return;

    const ok = window.confirm(
      `Delete ${ids.length} complaint${ids.length === 1 ? '' : 's'} for good?\n\n` +
      'This is not the same as resolving one. Nothing is kept — the reports and any ' +
      'verdicts on them are gone, and nothing will show that they existed.'
    );
    if (!ok) return;

    if (sampleMode) {
      setSampleComplaints(prev => prev.filter(row => !ids.includes(row.id)));
      setSelected(new Set());
      addToast('Complaints deleted', 'Sample only — nothing was written.', 'info');
      return;
    }

    setBusyId('bulk');
    try {
      await deleteComplaints(ids);
      setComplaints(prev => prev.filter(row => !ids.includes(row.id)));
      setSelected(new Set());
      addToast(
        'Complaints deleted',
        `${ids.length} report${ids.length === 1 ? '' : 's'} removed. Accounts are re-counted against the threshold on the next refresh.`,
        'success'
      );
    } catch (err) {
      addToast('Could not delete', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const decide = async (c: ComplaintDoc, status: 'upheld' | 'dismissed') => {
    const note = window.prompt(
      status === 'upheld'
        ? `Upholding the report against ${c.againstName}. Note for the record:`
        : `Dismissing the report against ${c.againstName}. Why?`
    );
    // A null return is Cancel. An empty string is a deliberate "no note".
    if (note === null) return;

    const resolvedRow = (row: ComplaintDoc): ComplaintDoc => ({
      ...row,
      status,
      resolvedNote: note,
      resolvedBy: sampleMode ? 'sample-uid-admin' : (auth.fbUser?.uid ?? null),
      resolvedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0, toDate: () => new Date() },
    });

    if (sampleMode) {
      setSampleComplaints(prev => prev.map(row => (row.id === c.id ? resolvedRow(row) : row)));
      addToast(
        status === 'upheld' ? 'Complaint upheld' : 'Complaint dismissed',
        `Sample only — nothing was written. ${c.againstName} drops to ${
          sampleComplaints.filter(row =>
            row.againstUid === c.againstUid && row.id !== c.id && row.status === 'open').length
        } open.`,
        'info'
      );
      return;
    }

    setBusyId(c.id);
    try {
      await resolveComplaint(c.id, status, auth.fbUser!.uid, note);
      setComplaints(prev => prev.map(row => (row.id === c.id ? resolvedRow(row) : row)));
      addToast(
        status === 'upheld' ? 'Complaint upheld' : 'Complaint dismissed',
        status === 'upheld'
          ? `Recorded against ${c.againstName}. It no longer counts towards the flag — suspend the account separately if that is warranted.`
          : `Cleared. ${c.againstName} is one complaint closer to being unflagged.`,
        'success'
      );
    } catch (err) {
      addToast('Could not resolve it', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const suspend = async (user: UserDoc, count: number) => {
    const reason = window.prompt(
      `Suspending ${user.name} after ${count} complaints. They will see this reason on every page:`
    );
    if (!reason?.trim()) return;

    if (sampleMode) {
      setSampleUsers(prev => prev.map(u =>
        u.uid === user.uid ? { ...u, status: 'suspended', suspendedReason: reason.trim() } : u));
      addToast('Account suspended', `Sample only — ${user.name} is not a real account and nothing was written.`, 'info');
      return;
    }

    setBusyId(user.uid);
    try {
      await suspendUser(user.uid, auth.fbUser!.uid, reason.trim());
      setUsers(prev => prev.map(u =>
        u.uid === user.uid ? { ...u, status: 'suspended', suspendedReason: reason.trim() } : u));
      addToast(
        'Account suspended',
        `${user.name} can no longer make changes. Their listings are hidden and they are detached from buildings they caretake. The complaints stay open until you resolve them.`,
        'success'
      );
    } catch (err) {
      addToast('Could not suspend', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  /**
   * The step below suspension.
   *
   * Withdrawing approval and suspending landed in the same place from the
   * reported person's side — listings frozen, no way to work — so offering
   * both as the response to a complaint was one decision wearing two buttons.
   * This is the other half of the decision that was missing: tell them what to
   * fix, and leave them able to fix it.
   */
  const warn = async (user: UserDoc) => {
    const message = window.prompt(
      `Warning for ${user.name}. They will see this on every page until they dismiss it — name the specific thing to put right:`,
      user.warning ?? ''
    );
    if (!message?.trim()) return;

    if (sampleMode) {
      setSampleUsers(prev => prev.map(u =>
        u.uid === user.uid ? { ...u, warning: message.trim() } : u));
      addToast('Warning sent', `Sample only — ${user.name} is not a real account and nothing was written.`, 'info');
      return;
    }

    setBusyId(user.uid);
    try {
      await warnUser(user.uid, auth.fbUser!.uid, message.trim());
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, warning: message.trim() } : u)));
      addToast(
        'Warning sent',
        `${user.name} keeps working and sees this on every page until they dismiss it. The complaints stay open — resolve them once it is put right.`,
        'success'
      );
    } catch (err) {
      addToast('Could not send the warning', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Flag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Complaints {errorNow ? '' : `(${visible.length})`}</span>
          </h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
        </div>
      </div>

      {/* Status filter. 'All' is the default because the point of keeping
          resolved reports is reading them next to the open ones — what was
          done about this person last time is the context for deciding now. */}
      {!errorNow && !loadingNow && complaints.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          {([
            ['all', 'All'],
            ['open', 'Open'],
            ['upheld', 'Upheld'],
            ['dismissed', 'Dismissed'],
          ] as [ComplaintStatus | 'all', string][]).map(([key, label]) => {
            const active = statusFilter === key;
            return (
              <button
                key={key}
                onClick={() => setStatusFilter(key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                }`}
              >
                {label} ({statusCounts[key]})
              </button>
            );
          })}
        </div>
      )}

      {!errorNow && !loadingNow && visible.length > 0 && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
              className="w-3.5 h-3.5 accent-red-600"
            />
            <span>{allVisibleSelected ? 'Clear selection' : `Select all ${visible.length}`}</span>
          </label>

          {selected.size > 0 && (
            <button
              onClick={() => void deleteSelected()}
              disabled={busyId === 'bulk'}
              className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete {selected.size} selected</span>
            </button>
          )}
        </div>
      )}

      {loadingNow ? (
        <div className="py-8 flex items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading complaints…</span>
        </div>
      ) : errorNow ? (
        <div className="py-8 px-4 text-center space-y-1.5">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 mx-auto" />
          <p className="text-[11px] font-bold text-red-700 dark:text-red-300">Complaints could not be read</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-md mx-auto">{errorNow}</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 max-w-md mx-auto pt-1">
            This is not the same as an empty queue. An account may be over the threshold
            right now without appearing here. If the complaint rules have not been deployed
            yet, run <code className="text-slate-600 dark:text-slate-300">npm run rules:deploy</code>.
          </p>
        </div>
      ) : groups.length === 0 ? (
        <div className="py-8 text-center text-slate-500 dark:text-slate-400 space-y-3">
          <p>
            {complaints.length === 0
              ? 'Nothing here. Nobody has reported anyone.'
              : `Nothing ${statusFilter === 'all' ? 'to show' : statusFilter}. Try another filter.`}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {groups.map(({ uid, count, flagged, user, rows }) => {
            const busy = busyId === uid;
            return (
              <li
                key={uid}
                className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border space-y-3 ${
                  flagged
                    ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {flagged && <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />}
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {user?.name ?? rows[0]?.againstName ?? 'Unknown account'}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase">
                        {user?.role ?? rows[0]?.againstRole}
                      </span>
                      {user?.status === 'suspended' && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-black uppercase">
                          Already suspended
                        </span>
                      )}
                      {user && !user.approved && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase">
                          Not approved
                        </span>
                      )}
                      {user?.warning && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase">
                          Warned
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      {count === 0
                        ? 'Nothing open — everything below has been resolved.'
                        : `${count} open complaint${count === 1 ? '' : 's'}`}
                      {rows.length !== count ? ` · ${rows.length} shown` : ''}
                    </p>
                    {!user && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        No account record found — it may have been reported under an id that
                        no longer exists.
                      </p>
                    )}
                  </div>
                  {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-500 dark:text-slate-400 shrink-0" />}
                </div>

                {/* the evidence, inline — a decision made without reading it
                    is the failure mode this whole queue exists to prevent */}
                <ul className={`space-y-2.5 pl-3 border-l-2 ${
                  flagged ? 'border-red-200 dark:border-red-900/60' : 'border-slate-200 dark:border-slate-800'
                }`}>
                  {rows.map(c => (
                    <li key={c.id} className={`space-y-1 ${c.status === 'open' ? '' : 'opacity-70'}`}>
                      <div className="flex items-center gap-2 flex-wrap text-[10px] text-slate-500 dark:text-slate-400">
                        <input
                          type="checkbox"
                          checked={selected.has(c.id)}
                          onChange={() => toggleSelected(c.id)}
                          className="w-3.5 h-3.5 accent-red-600 shrink-0"
                          aria-label={`Select the report by ${c.reporterName}`}
                        />
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                          {COMPLAINT_CATEGORY_LABELS[c.category] ?? c.category}
                        </span>
                        <span className="flex items-center gap-1">
                          <UserIcon className="w-3 h-3" />{c.reporterName}
                        </span>
                        {c.propertyTitle && (
                          <span className="flex items-center gap-1 truncate">
                            <Building2 className="w-3 h-3" />{c.propertyTitle}
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />{when(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">{c.details}</p>

                      {c.status !== 'open' ? (
                        <div className="flex items-start gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                          <span className={`px-1.5 py-0.5 rounded font-black uppercase shrink-0 ${
                            c.status === 'upheld'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}>
                            {c.status}
                          </span>
                          <span className="min-w-0">
                            {c.resolvedNote ? `“${c.resolvedNote}”` : 'No note left.'}
                            {c.resolvedAt ? ` · ${when(c.resolvedAt)}` : ''}
                          </span>
                        </div>
                      ) : (
                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          onClick={() => void decide(c, 'upheld')}
                          disabled={busyId === c.id}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Uphold</span>
                        </button>
                        <button
                          onClick={() => void decide(c, 'dismissed')}
                          disabled={busyId === c.id}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[10px] font-bold flex items-center gap-1 disabled:opacity-50"
                        >
                          <XCircle className="w-3 h-3" />
                          <span>Dismiss</span>
                        </button>
                      </div>
                      )}
                    </li>
                  ))}
                </ul>

                {/* Account-level action, below the evidence it follows from. */}
                {user && (
                  <div className="flex items-center gap-2 flex-wrap pt-1">
                    {user.status === 'suspended' ? (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Reinstate from the User Directory tab.
                      </span>
                    ) : (
                      <>
                        <button
                          onClick={() => void warn(user)}
                          disabled={busy}
                          className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <MessageSquareWarning className="w-3.5 h-3.5" />
                          <span>{user.warning ? 'Update warning' : 'Send warning'}</span>
                        </button>
                        <button
                          onClick={() => void suspend(user, count)}
                          disabled={busy}
                          className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
