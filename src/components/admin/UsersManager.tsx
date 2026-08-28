import React, { useEffect, useState, useCallback } from 'react';
import {
  Users, ShieldCheck, ShieldOff, Loader2, RefreshCw, Search, BadgeCheck, AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import type { UserDoc } from '../../types/backend';
import {
  listUsers, setUserRole, setUserVerified, suspendUser, reinstateUser,
} from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { formatE164ForDisplay } from '../../services/firebase/auth';
import { SelectDropdown } from '../common/SelectDropdown';

const ROLE_OPTIONS: UserRole[] = ['tenant', 'landlord', 'caretaker', 'admin'];

const ROLE_STYLES: Record<UserRole, string> = {
  tenant: 'bg-sky-500/20 text-sky-300',
  landlord: 'bg-emerald-500/20 text-emerald-300',
  caretaker: 'bg-amber-500/20 text-amber-300',
  admin: 'bg-fuchsia-500/20 text-fuchsia-300',
};

/**
 * The super admin's user directory. Replaces two hardcoded example people.
 *
 * Everything here is a privileged write that the security rules accept only
 * from an admin, so a non-admin reaching this screen would see it fail rather
 * than succeed quietly.
 */
export const UsersManager: React.FC = () => {
  const { addToast, backendLive } = useApp();
  const auth = useAuth();

  const [users, setUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await listUsers());
    } catch (err) {
      console.error('[keja-hunt] could not load users:', err);
      addToast('Could not load users', friendlyError(err), 'error');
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
          <p className="font-bold text-white mb-1">User management needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to manage real accounts here.</p>
        </div>
      </div>
    );
  }

  const changeRole = async (user: UserDoc, role: UserRole) => {
    setBusyUid(user.uid);
    try {
      await setUserRole(user.uid, role);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, role } : u)));
      addToast('Role updated', `${user.name} is now a ${role}.`, 'success');
    } catch (err) {
      addToast('Could not change the role', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const toggleVerified = async (user: UserDoc) => {
    setBusyUid(user.uid);
    try {
      await setUserVerified(user.uid, !user.verified);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, verified: !u.verified } : u)));
      addToast(
        user.verified ? 'Verification removed' : 'Account verified',
        `${user.name} is ${user.verified ? 'no longer' : 'now'} verified.`,
        'success'
      );
    } catch (err) {
      addToast('Could not change verification', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const suspend = async (user: UserDoc) => {
    // A suspension the person cannot understand is one they cannot appeal, so
    // the reason is required rather than optional.
    const reason = window.prompt(
      `Why is ${user.name} being suspended? They will see this on every page.`
    );
    if (!reason?.trim()) return;

    setBusyUid(user.uid);
    try {
      await suspendUser(user.uid, auth.fbUser!.uid, reason.trim());
      setUsers(prev => prev.map(u =>
        u.uid === user.uid ? { ...u, status: 'suspended', suspendedReason: reason.trim() } : u
      ));
      addToast(
        'Account suspended',
        `${user.name} can no longer make changes. Their listings are hidden and they have been removed from buildings they caretake.`,
        'success'
      );
    } catch (err) {
      addToast('Could not suspend', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const reinstate = async (user: UserDoc) => {
    setBusyUid(user.uid);
    try {
      await reinstateUser(user.uid);
      setUsers(prev => prev.map(u =>
        u.uid === user.uid ? { ...u, status: 'active', suspendedReason: null } : u
      ));
      addToast(
        'Account reinstated',
        `${user.name} can make changes again. Buildings they used to caretake are not restored — the landlord re-assigns them.`,
        'success'
      );
    } catch (err) {
      addToast('Could not reinstate', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const term = query.trim().toLowerCase();
  const shown = term
    ? users.filter(u =>
        u.name?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term) ||
        u.phone?.includes(term))
    : users;

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-emerald-400" />
          <span>Platform users ({users.length})</span>
        </h3>
        <button
          onClick={() => void refresh()}
          disabled={loading}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
        <input
          type="search"
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Search by name, email or phone"
          className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
        />
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading accounts…</span>
        </div>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-slate-500">
          {users.length === 0 ? 'No accounts yet.' : 'No accounts match that search.'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {shown.map(user => {
            const busy = busyUid === user.uid;
            const isSelf = user.uid === auth.fbUser?.uid;
            return (
              <li
                key={user.uid}
                className={`p-4 rounded-2xl border space-y-3 ${
                  user.status === 'suspended'
                    ? 'bg-red-950/30 border-red-900/60'
                    : 'bg-slate-950 border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white truncate">{user.name || 'Unnamed'}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${ROLE_STYLES[user.role]}`}>
                        {user.role}
                      </span>
                      {user.verified && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                          <BadgeCheck className="w-3 h-3" /> Verified
                        </span>
                      )}
                      {user.status === 'suspended' && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/25 text-red-300 text-[10px] font-black uppercase">
                          Suspended
                        </span>
                      )}
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-700 text-slate-300 text-[10px] font-bold">You</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {user.phone ? formatE164ForDisplay(user.phone) : 'No phone'}
                      {user.email ? ` • ${user.email}` : ''}
                    </p>
                    {user.status === 'suspended' && user.suspendedReason && (
                      <p className="text-[11px] text-red-300 mt-1">Reason: {user.suspendedReason}</p>
                    )}
                  </div>

                  {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-400 shrink-0" />}
                </div>

                <div className="flex items-end gap-2 flex-wrap">
                  <div className="w-40">
                    <label className="block text-[10px] font-bold text-slate-500 mb-1">Role</label>
                    <SelectDropdown
                      value={user.role}
                      onChange={v => void changeRole(user, v as UserRole)}
                      options={ROLE_OPTIONS.map(r => ({ value: r, label: r }))}
                      variant="sidebar"
                      ariaLabel={`Role for ${user.name}`}
                    />
                  </div>

                  <button
                    onClick={() => void toggleVerified(user)}
                    disabled={busy}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold disabled:opacity-50"
                  >
                    {user.verified ? 'Unverify' : 'Verify'}
                  </button>

                  {/* Suspending yourself would lock the last admin out of the
                      one screen that can undo it. */}
                  {!isSelf && (
                    user.status === 'suspended' ? (
                      <button
                        onClick={() => void reinstate(user)}
                        disabled={busy}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Reinstate</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => void suspend(user)}
                        disabled={busy}
                        className="px-3 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>Suspend</span>
                      </button>
                    )
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
