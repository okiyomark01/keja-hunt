import React, { useEffect, useState, useCallback } from 'react';
import {
  Users, ShieldCheck, ShieldOff, Loader2, RefreshCw, Search, BadgeCheck, AlertCircle, Flag,
  KeyRound, Smartphone,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import type { UserDoc } from '../../types/backend';
import { COMPLAINT_THRESHOLD } from '../../types/backend';
import { listComplaints, countByAccount } from '../../services/firebase/complaints';
import {
  listUsers, setUserRole, setUserVerified, setUserApproved, suspendUser, reinstateUser,
} from '../../services/firebase/admin';
import { friendlyError } from '../../services/firebase/errors';
import { formatE164ForDisplay, toE164 } from '../../services/firebase/auth';
import { adminSetPassword, adminChangePhone } from '../../services/api/account';
import { SelectDropdown } from '../common/SelectDropdown';

const ROLE_OPTIONS: UserRole[] = ['tenant', 'landlord', 'caretaker', 'admin'];

/**
 * A temporary password the admin can read down the phone without spelling it.
 *
 * No l/1/O/0 for the same reason, and two short groups rather than one long
 * string, because that is how somebody says it out loud. It only has to
 * survive one phone call — the user replaces it from their profile.
 */
function suggestPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const chars = Array.from(bytes, b => alphabet[b % alphabet.length]);
  return `keja-${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
}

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
  /**
   * Open complaints per account, so a suspension decision made here has the
   * same evidence in front of it as one made in the complaints queue. An admin
   * who suspends from this screen should not have to remember what was in the
   * other tab.
   */
  const [complaintCounts, setComplaintCounts] = useState<Map<string, number>>(new Map());
  /** True when the complaint read failed, so absent badges are not read as "clean". */
  const [countsUnavailable, setCountsUnavailable] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    // Settled, not all: the complaint counts are a decoration on this screen
    // and the directory is the screen itself. Failing them together meant one
    // denied read on a different collection blanked the whole user list and
    // reported it as "No accounts yet", which is a lie about the database.
    const [usersRes, complaintsRes] = await Promise.allSettled([
      listUsers(), listComplaints('open'),
    ]);

    if (usersRes.status === 'fulfilled') {
      setUsers(usersRes.value);
    } else {
      console.error('[keja-hunt] could not load users:', usersRes.reason);
      addToast('Could not load users', friendlyError(usersRes.reason), 'error');
    }

    if (complaintsRes.status === 'fulfilled') {
      setComplaintCounts(countByAccount(complaintsRes.value));
      setCountsUnavailable(false);
    } else {
      // Not toasted. The directory still works without it, and an admin who
      // came here to approve someone does not need a second alert about a
      // badge that is missing.
      console.error('[keja-hunt] complaint counts unavailable:', complaintsRes.reason);
      setComplaintCounts(new Map());
      setCountsUnavailable(true);
    }
    setLoading(false);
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

  const toggleApproved = async (user: UserDoc) => {
    setBusyUid(user.uid);
    try {
      await setUserApproved(user.uid, !user.approved);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, approved: !u.approved } : u)));
      addToast(
        user.approved ? 'Approval withdrawn' : 'Account approved',
        user.approved
          ? `${user.name} can no longer add or change listings.`
          : `${user.name} can now list buildings and units.`,
        'success'
      );
    } catch (err) {
      addToast('Could not change approval', friendlyError(err), 'error');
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

  /**
   * Sets a temporary password, then tells the admin what to say.
   *
   * This is the only route back in for somebody with no contact email saved,
   * which is most tenants by design — requiring an address from people who do
   * not have one is what this whole sign-in redesign was avoiding. The reset
   * link on the login page covers everybody else.
   */
  const resetPassword = async (user: UserDoc) => {
    const password = window.prompt(
      `Set a temporary password for ${user.name || 'this account'}.\n\n` +
      'Read it to them on the number below, and ask them to change it from ' +
      'their profile. Every device they are signed in on will be signed out.',
      suggestPassword()
    );
    if (!password?.trim()) return;

    setBusyUid(user.uid);
    try {
      await adminSetPassword(user.uid, password.trim());
      addToast(
        'Temporary password set',
        `Call ${user.phone ? formatE164ForDisplay(user.phone) : 'them'} and read out: ${password.trim()}`,
        'success'
      );
    } catch (err) {
      addToast('Could not set the password', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  /**
   * Moves an account to a different number.
   *
   * Not a profile edit, and it cannot be one: the number is half of the
   * account's Firebase address, so this changes the credential. The server
   * moves the address, the index entry and the profile together.
   */
  const changePhone = async (user: UserDoc) => {
    const raw = window.prompt(
      `New phone number for ${user.name || 'this account'}.\n\n` +
      'This is what they will sign in with. Their password does not change, ' +
      'but every device they are signed in on will be signed out.',
      user.phone ?? ''
    );
    if (!raw?.trim()) return;

    const e164 = toE164(raw);
    if (!e164) {
      addToast('Check the number', 'Enter a Kenyan mobile number, e.g. 0712 345 678.', 'error');
      return;
    }
    if (e164 === user.phone) return;

    setBusyUid(user.uid);
    try {
      await adminChangePhone(user.uid, e164);
      setUsers(prev => prev.map(u => (u.uid === user.uid ? { ...u, phone: e164 } : u)));
      addToast(
        'Number changed',
        `${user.name || 'That account'} now signs in with ${formatE164ForDisplay(e164)}.`,
        'success'
      );
    } catch (err) {
      addToast('Could not change the number', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  /** Anyone who can list but has not been vetted. Tenants never appear here. */
  const awaitingApproval = users.filter(
    u => !u.approved && (u.role === 'landlord' || u.role === 'caretaker')
  );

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

      {countsUnavailable && (
        <div className="p-3 rounded-2xl bg-slate-800/60 border border-slate-700 text-[11px] text-slate-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Complaint counts could not be read, so no complaint badges are shown below.
            An account with complaints against it will look clean here until this loads.
          </span>
        </div>
      )}

      {awaitingApproval.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
          <span className="font-bold">
            {awaitingApproval.length} account{awaitingApproval.length === 1 ? '' : 's'} waiting for approval
          </span>
          {' — '}
          {awaitingApproval.map(u => `${u.name} (${u.role})`).join(', ')}.
          {' '}They can sign in and browse but cannot list anything until you approve them.
        </div>
      )}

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
            const complaints = complaintCounts.get(user.uid) ?? 0;
            return (
              <li
                key={user.uid}
                className={`p-4 rounded-2xl border space-y-3 ${
                  user.status === 'suspended'
                    ? 'bg-red-950/30 border-red-900/60'
                    : complaints >= COMPLAINT_THRESHOLD
                      ? 'bg-amber-950/20 border-amber-900/60'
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
                      {!user.approved && user.role !== 'tenant' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-300 text-[10px] font-black uppercase">
                          Awaiting approval
                        </span>
                      )}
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
                      {complaints > 0 && (
                        <span
                          title={`${complaints} open complaint${complaints === 1 ? '' : 's'}`}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1 ${
                            complaints >= COMPLAINT_THRESHOLD
                              ? 'bg-red-500/25 text-red-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                          {complaints} complaint{complaints === 1 ? '' : 's'}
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

                  {/* Approval and verification are different decisions:
                      approval lets them work, the badge says you have checked
                      their documents. */}
                  {user.role !== 'tenant' && (
                    <button
                      onClick={() => void toggleApproved(user)}
                      disabled={busy}
                      className={`px-3 py-2 rounded-xl font-bold disabled:opacity-50 ${
                        user.approved
                          ? 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {user.approved ? 'Withdraw approval' : 'Approve'}
                    </button>
                  )}

                  <button
                    onClick={() => void toggleVerified(user)}
                    disabled={busy}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold disabled:opacity-50"
                  >
                    {user.verified ? 'Unverify' : 'Verify'}
                  </button>

                  {/*
                    * Both of these reach the account's Firebase credential, so
                    * both go through the admin API — the Web SDK cannot touch
                    * another user's password or address at all.
                    *
                    * Not offered on your own row: changing your own password
                    * belongs on your profile, where the current one
                    * reauthenticates you, and moving your own number would
                    * sign you out of the screen you did it from.
                    */}
                  {!isSelf && (
                    <>
                      <button
                        onClick={() => void resetPassword(user)}
                        disabled={busy}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Reset password</span>
                      </button>
                      <button
                        onClick={() => void changePhone(user)}
                        disabled={busy}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Change number</span>
                      </button>
                    </>
                  )}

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
