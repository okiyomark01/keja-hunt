import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, AlertTriangle, Loader2, RefreshCw, ShieldOff, ShieldCheck,
  CheckCircle2, XCircle, Flag, Building2, User as UserIcon, Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import type { ComplaintDoc, UserDoc } from '../../types/backend';
import {
  COMPLAINT_CATEGORY_LABELS, COMPLAINT_THRESHOLD, type FirestoreTimestamp,
} from '../../types/backend';
import { listComplaints, resolveComplaint, countByAccount } from '../../services/firebase/complaints';
import { getUsersByIds, suspendUser, setUserApproved } from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';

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

  const [complaints, setComplaints] = useState<ComplaintDoc[]>([]);
  const [users, setUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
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
      open = await listComplaints('open');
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
    // rather than hiding it.
    if (open.length === 0) {
      setUsers([]);
    } else {
      try {
        setUsers(await getUsersByIds(open.map(c => c.againstUid)));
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

  const counts = useMemo(() => countByAccount(complaints), [complaints]);

  const flagged = useMemo(() => {
    return [...counts.entries()]
      .filter(([, n]) => n >= COMPLAINT_THRESHOLD)
      .map(([uid, count]) => ({
        uid,
        count,
        user: users.find(u => u.uid === uid) ?? null,
        rows: complaints.filter(c => c.againstUid === uid),
      }))
      .sort((a, b) => b.count - a.count);
  }, [counts, users, complaints]);

  if (!backendLive) {
    return (
      <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 text-xs text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-white mb-1">Complaints need a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to receive and act on reports here.</p>
        </div>
      </div>
    );
  }

  const decide = async (c: ComplaintDoc, status: 'upheld' | 'dismissed') => {
    const note = window.prompt(
      status === 'upheld'
        ? `Upholding the report against ${c.againstName}. Note for the record:`
        : `Dismissing the report against ${c.againstName}. Why?`
    );
    // A null return is Cancel. An empty string is a deliberate "no note".
    if (note === null) return;

    setBusyId(c.id);
    try {
      await resolveComplaint(c.id, status, auth.fbUser!.uid, note);
      setComplaints(prev => prev.filter(row => row.id !== c.id));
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

  const withdrawApproval = async (user: UserDoc) => {
    setBusyId(user.uid);
    try {
      await setUserApproved(user.uid, false);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, approved: false } : u)));
      addToast(
        'Approval withdrawn',
        `${user.name} can no longer add or change listings. Existing listings stay visible — suspend instead if they should come down.`,
        'success'
      );
    } catch (err) {
      addToast('Could not withdraw approval', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const reinstateApproval = async (user: UserDoc) => {
    setBusyId(user.uid);
    try {
      await setUserApproved(user.uid, true);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, approved: true } : u)));
      addToast('Approval restored', `${user.name} can list again.`, 'success');
    } catch (err) {
      addToast('Could not restore approval', friendlyError(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* ---- flagged accounts ------------------------------------------- */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <span>Accounts needing attention {error ? '' : `(${flagged.length})`}</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-1">
              {COMPLAINT_THRESHOLD} or more open complaints. Crossing the line flags an account —
              it never suspends one. Read the reports, then decide.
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
          <div className="py-8 flex items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading complaints…</span>
          </div>
        ) : error ? (
          <div className="py-8 px-4 text-center space-y-1.5">
            <AlertCircle className="w-5 h-5 text-red-400 mx-auto" />
            <p className="text-[11px] font-bold text-red-300">Complaints could not be read</p>
            <p className="text-[11px] text-slate-400 max-w-md mx-auto">{error}</p>
            <p className="text-[10px] text-slate-500 max-w-md mx-auto pt-1">
              This is not the same as an empty queue. An account may be over the threshold
              right now without appearing here. If the complaint rules have not been deployed
              yet, run <code className="text-slate-300">npm run rules:deploy</code>.
            </p>
          </div>
        ) : flagged.length === 0 ? (
          <p className="py-8 text-center text-slate-500">
            No account has reached {COMPLAINT_THRESHOLD} open complaints.
          </p>
        ) : (
          <ul className="space-y-3">
            {flagged.map(({ uid, count, user, rows }) => {
              const busy = busyId === uid;
              return (
                <li key={uid} className="p-4 rounded-2xl bg-red-950/30 border border-red-900/60 space-y-3">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white truncate">
                          {user?.name ?? rows[0]?.againstName ?? 'Unknown account'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-red-500/25 text-red-300 text-[10px] font-black uppercase">
                          {count} open complaint{count === 1 ? '' : 's'}
                        </span>
                        {user && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold uppercase">
                            {user.role}
                          </span>
                        )}
                        {user?.status === 'suspended' && (
                          <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-200 text-[10px] font-black uppercase">
                            Already suspended
                          </span>
                        )}
                        {user && !user.approved && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 text-[10px] font-black uppercase">
                            Approval withdrawn
                          </span>
                        )}
                      </div>
                      {!user && (
                        <p className="text-[11px] text-slate-400 mt-1">
                          No account record found — it may have been reported under an id that
                          no longer exists.
                        </p>
                      )}
                    </div>
                    {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />}
                  </div>

                  {/* the evidence, inline — a decision made without reading it
                      is the failure mode this whole queue exists to prevent */}
                  <ul className="space-y-2 pl-3 border-l-2 border-red-900/60">
                    {rows.map(c => (
                      <li key={c.id} className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap text-[10px] text-slate-400">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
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
                        <p className="text-[11px] text-slate-300 leading-relaxed">{c.details}</p>
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <button
                            onClick={() => void decide(c, 'upheld')}
                            disabled={busyId === c.id}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold disabled:opacity-50"
                          >
                            Uphold
                          </button>
                          <button
                            onClick={() => void decide(c, 'dismissed')}
                            disabled={busyId === c.id}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold disabled:opacity-50"
                          >
                            Dismiss
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {user && (
                    <div className="flex items-center gap-2 flex-wrap pt-1">
                      {user.status === 'suspended' ? (
                        <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Reinstate from the User Directory tab.
                        </span>
                      ) : (
                        <button
                          onClick={() => void suspend(user, count)}
                          disabled={busy}
                          className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                          <span>Suspend</span>
                        </button>
                      )}
                      {user.approved ? (
                        <button
                          onClick={() => void withdrawApproval(user)}
                          disabled={busy}
                          className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold disabled:opacity-50"
                        >
                          Withdraw approval
                        </button>
                      ) : (
                        <button
                          onClick={() => void reinstateApproval(user)}
                          disabled={busy}
                          className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold disabled:opacity-50"
                        >
                          Restore approval
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* ---- every open complaint ---------------------------------------- */}
      <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Flag className="w-4 h-4 text-amber-400" />
          <span>All open complaints {error ? '' : `(${complaints.length})`}</span>
        </h3>

        {loading ? (
          <div className="py-8 flex items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading…</span>
          </div>
        ) : error ? (
          <p className="py-8 text-center text-slate-500 text-[11px]">
            Unavailable — see the message above.
          </p>
        ) : complaints.length === 0 ? (
          <p className="py-8 text-center text-slate-500">Nothing open. Nobody has reported anyone.</p>
        ) : (
          <ul className="space-y-2.5">
            {complaints.map(c => {
              const busy = busyId === c.id;
              const n = counts.get(c.againstUid) ?? 1;
              return (
                <li key={c.id} className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-white truncate">{c.againstName}</span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-bold uppercase">
                          {c.againstRole}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          {COMPLAINT_CATEGORY_LABELS[c.category] ?? c.category}
                        </span>
                        {n >= COMPLAINT_THRESHOLD && (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/25 text-red-300 text-[10px] font-black uppercase">
                            {n} against them
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Reported by {c.reporterName}
                        {c.propertyTitle ? ` • ${c.propertyTitle}` : ''} • {when(c.createdAt)}
                      </p>
                    </div>
                    {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />}
                  </div>

                  <p className="text-[11px] text-slate-300 leading-relaxed">{c.details}</p>

                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      onClick={() => void decide(c, 'upheld')}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Uphold</span>
                    </button>
                    <button
                      onClick={() => void decide(c, 'dismissed')}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Dismiss</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
};
