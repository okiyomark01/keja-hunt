import React, { useEffect, useState, useCallback } from 'react';
import {
  Users, ShieldCheck, ShieldOff, Loader2, Search, BadgeCheck, AlertCircle, Flag,
  X,
  Smartphone,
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
import { SAMPLE_ACCOUNTS } from '../../data/sampleAdminData';
import { formatE164ForDisplay, toE164 } from '../../services/firebase/auth';
import { adminChangePhone } from '../../services/api/account';
import { SelectDropdown } from '../common/SelectDropdown';

/**
 * The roles this screen can set. No `admin`.
 *
 * Admin accounts are not listed here, so one made from this dropdown would
 * vanish from the directory the moment it was created — no way to see it, undo
 * it, or find out it exists. They are made deliberately, out of band, with
 * `npm run promote`.
 */
const ROLE_OPTIONS: UserRole[] = ['tenant', 'landlord', 'caretaker'];

const ROLE_STYLES: Record<UserRole, string> = {
  tenant: 'bg-sky-500/20 text-sky-700 dark:text-sky-300',
  landlord: 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
  caretaker: 'bg-amber-500/20 text-amber-700 dark:text-amber-300',
  admin: 'bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300',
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

  const [fetchedUsers, setUsers] = useState<UserDoc[]>([]);
  const [loading, setLoading] = useState(true);

  /**
   * Fixtures stand in for a directory with nobody in it.
   *
   * Only once the read has finished and genuinely come back empty. The states
   * this screen exists to act on — awaiting approval, suspended, warned — are
   * exactly the ones an empty table can never show.
   */
  const sampleMode = !loading && fetchedUsers.length === 0;

  /**
   * Admin accounts are filtered out entirely, not merely made read-only.
   *
   * They are operator accounts rather than people using the platform, and
   * listing them turns the directory into a map of who holds the keys — shown
   * to every other admin, and to anyone who ever reaches this screen without
   * meaning to. Filtered at the source so the heading's count excludes them
   * too; a directory that says 13 and shows 11 is its own kind of wrong.
   */
  const users = (sampleMode ? SAMPLE_ACCOUNTS : fetchedUsers).filter(u => u.role !== 'admin');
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
      <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-slate-900 dark:text-white mb-1">User management needs a backend</p>
          <p>Set the VITE_FIREBASE_* values in .env.local to manage real accounts here.</p>
        </div>
      </div>
    );
  }

  const changeRole = async (user: UserDoc, role: UserRole) => {
    if (user.role !== 'landlord' && user.role !== 'caretaker') {
      addToast(
        'Not applicable',
        'Only landlord and caretaker accounts are managed here — tenants and admins are listed only.',
        'info'
      );
      return;
    }
    // A sample row has no document behind it. Writing against a `sample-`
    // id would either be refused or, worse, create one.
    if (sampleMode) {
      addToast('Demo data', 'These are sample rows for the empty state \u2014 nothing is written.', 'info');
      return;
    }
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

  /**
   * Verify an account: approved and badged, in one decision.
   *
   * These were two buttons — "Approve" and "Verify" — sitting side by side
   * and asking the same question twice. Approval let them list; the badge said
   * an admin had checked they are who they claim. In practice nobody verifies
   * an account they would not approve, or approves one they have not checked,
   * so the pair produced states nobody wanted: approved-but-unbadged accounts
   * listing buildings that looked unvouched-for, and badged-but-unapproved
   * ones carrying a green tick they could not use.
   *
   * There is no undo here on purpose. Withdrawing the badge from someone who
   * has done something wrong is the weaker half of a decision an admin has
   * already made — it leaves them listing, uses no reason, and tells them
   * nothing. Suspension is the real action, and it is the one on the card.
   */
  const verifyAccount = async (user: UserDoc) => {
    if (user.role !== 'landlord' && user.role !== 'caretaker') {
      addToast(
        'Not applicable',
        'Only landlord and caretaker accounts are managed here — tenants and admins are listed only.',
        'info'
      );
      return;
    }
    // A sample row has no document behind it. Writing against a `sample-`
    // id would either be refused or, worse, create one.
    if (sampleMode) {
      addToast('Demo data', 'These are sample rows for the empty state — nothing is written.', 'info');
      return;
    }
    setBusyUid(user.uid);
    try {
      await setUserApproved(user.uid, true);
      await setUserVerified(user.uid, true);
      setUsers(prev =>
        prev.map(u => (u.uid === user.uid ? { ...u, approved: true, verified: true } : u)));
      addToast(
        'Account verified',
        `${user.name} is approved to list and now carries the verified badge.`,
        'success'
      );
    } catch (err) {
      addToast('Could not verify the account', friendlyError(err), 'error');
    } finally {
      setBusyUid(null);
    }
  };

  const suspend = async (user: UserDoc) => {
    if (user.role !== 'landlord' && user.role !== 'caretaker') {
      addToast(
        'Not applicable',
        'Only landlord and caretaker accounts are managed here — tenants and admins are listed only.',
        'info'
      );
      return;
    }
    if (user.uid === auth.fbUser?.uid) {
      addToast('That is your own account', 'You cannot suspend yourself.', 'info');
      return;
    }
    // A sample row has no document behind it. Writing against a `sample-`
    // id would either be refused or, worse, create one.
    if (sampleMode) {
      addToast('Demo data', 'These are sample rows for the empty state \u2014 nothing is written.', 'info');
      return;
    }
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
    // A sample row has no document behind it. Writing against a `sample-`
    // id would either be refused or, worse, create one.
    if (sampleMode) {
      addToast('Demo data', 'These are sample rows for the empty state \u2014 nothing is written.', 'info');
      return;
    }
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

  /*
   * No password control here, deliberately.
   *
   * A password is the one thing on an account that only its owner should ever
   * set: an admin who can choose it can sign in as that person, and the audit
   * trail would then show the user doing whatever followed. Everyone changes
   * their own from My Profile (`SignInMethodsCard`), and anyone locked out
   * uses the reset on the login page (`requestPasswordReset`), which goes to
   * their own number.
   */

  /**
   * Moves an account to a different number.
   *
   * Not a profile edit, and it cannot be one: the number is half of the
   * account's Firebase address, so this changes the credential. The server
   * moves the address, the index entry and the profile together.
   */
  const changePhone = async (user: UserDoc) => {
    if (user.role !== 'landlord' && user.role !== 'caretaker') {
      addToast(
        'Not applicable',
        'Only landlord and caretaker accounts are managed here — tenants and admins are listed only.',
        'info'
      );
      return;
    }
    // A sample row has no document behind it. Writing against a `sample-`
    // id would either be refused or, worse, create one.
    if (sampleMode) {
      addToast('Demo data', 'These are sample rows for the empty state \u2014 nothing is written.', 'info');
      return;
    }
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
  /**
   * Whoever needs a decision first.
   *
   * Landlords and caretakers are the only accounts this screen can act on, so
   * they go to the top; admins next, tenants last, because those two are
   * listed and nothing more. Within a role, anything waiting on the admin —
   * unapproved, suspended, complained about — rises above the accounts that
   * are simply fine, and the rest fall back to name so the order is stable
   * between reads rather than whatever Firestore returned.
   */
  const ROLE_ORDER: Record<UserRole, number> = {
    landlord: 0,
    caretaker: 1,
    admin: 2,
    tenant: 3,
  };

  const needsAttention = (u: UserDoc): number => {
    const managed = u.role === 'landlord' || u.role === 'caretaker';
    if (u.status === 'suspended') return 0;
    if (managed && !u.approved) return 1;
    if ((complaintCounts.get(u.uid) ?? 0) > 0) return 2;
    return 3;
  };

  const shown = (term
    ? users.filter(u =>
        u.name?.toLowerCase().includes(term) ||
        u.email?.toLowerCase().includes(term) ||
        u.phone?.includes(term))
    : users
  )
    .slice()
    .sort((a, b) =>
      ROLE_ORDER[a.role] - ROLE_ORDER[b.role]
      || needsAttention(a) - needsAttention(b)
      || (a.name ?? '').localeCompare(b.name ?? ''));

  return (
    <div className="p-3 sm:p-6 rounded-2xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs">
      {/* Heading and search share a row from `sm`. The field had one to
          itself, stretched the full width of the card for a term nobody types
          more than a name into — width it cannot use and a row the list
          wanted. */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
        <h3 className="text-[13px] sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 shrink-0">
          <Users className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>Platform users ({users.length})</span>
        </h3>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search name, email or phone"
            aria-label="Search accounts"
            className="w-full h-8 pl-8 pr-7 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 focus:bg-white dark:focus:bg-slate-900 transition-colors"
          />
          {/* Our own clear button, and `type="text"` rather than `search`:
              the native one is a different glyph and size in every browser,
              and in WebKit it sits on top of a `pr-2.5` field's own padding. */}
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {countsUnavailable && (
        <div className="p-3 rounded-2xl bg-slate-100/60 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <span>
            Complaint counts could not be read, so no complaint badges are shown below.
            An account with complaints against it will look clean here until this loads.
          </span>
        </div>
      )}

      {awaitingApproval.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-200 text-xs">
          <span className="font-bold">
            {awaitingApproval.length} account{awaitingApproval.length === 1 ? '' : 's'} waiting for approval
          </span>
          {' — '}
          {awaitingApproval.map(u => `${u.name} (${u.role})`).join(', ')}.
          {' '}They can sign in and browse but cannot list anything until you approve them.
        </div>
      )}

      {loading ? (
        <div className="py-10 flex items-center justify-center text-slate-500 dark:text-slate-400 gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading accounts…</span>
        </div>
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-slate-500 dark:text-slate-400">
          {users.length === 0 ? 'No accounts yet.' : 'No accounts match that search.'}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {shown.map(user => {
            const busy = busyUid === user.uid;
            const isSelf = user.uid === auth.fbUser?.uid;
            /**
             * Whose account this screen is actually for.
             *
             * Landlords and caretakers: they work on the platform, take money
             * and hold keys, so an admin approves them, vouches for them and
             * can stop them. Tenants and admins are listed and nothing more —
             * a tenant because there is nothing to approve or withdraw, an
             * admin because every control here would be an admin editing an
             * admin, which is how the last working account gets locked out.
             */
            const isManaged = user.role === 'landlord' || user.role === 'caretaker';
            /**
             * Nobody suspends an admin from this screen.
             *
             * `isSelf` already covered the obvious case, but it only holds
             * while the signed-in uid matches the row — a second admin account
             * is not `isSelf`, and suspending one is how the last working
             * admin gets locked out of the only screen that can undo it.
             * Reinstate stays available on a suspended row either way: the
             * unsafe direction is the one that takes access away.
             */
            const canSuspend = !isSelf && isManaged;
            const complaints = complaintCounts.get(user.uid) ?? 0;
            return (
              <li
                key={user.uid}
                className={`p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border space-y-3 ${
                  user.status === 'suspended'
                    ? 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60'
                    : complaints >= COMPLAINT_THRESHOLD
                      ? 'bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/60'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white truncate">{user.name || 'Unnamed'}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${ROLE_STYLES[user.role]}`}>
                        {user.role}
                      </span>
                      {!user.approved && user.role !== 'tenant' && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/25 text-amber-700 dark:text-amber-300 text-[10px] font-black uppercase">
                          Awaiting approval
                        </span>
                      )}
                      {/* Tenants are not verified — see `verifyAccount`. An
                          account switched down from landlord could still be
                          carrying the flag in its document, so the badge is
                          hidden by role rather than trusted from the data. */}
                      {user.verified && user.role !== 'tenant' && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1">
                          <BadgeCheck className="w-3 h-3" /> Verified
                        </span>
                      )}
                      {user.status === 'suspended' && (
                        <span className="px-2 py-0.5 rounded-full bg-red-500/25 text-red-700 dark:text-red-300 text-[10px] font-black uppercase">
                          Suspended
                        </span>
                      )}
                      {complaints > 0 && (
                        <span
                          title={`${complaints} open complaint${complaints === 1 ? '' : 's'}`}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase flex items-center gap-1 ${
                            complaints >= COMPLAINT_THRESHOLD
                              ? 'bg-red-500/25 text-red-700 dark:text-red-300'
                              : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          <Flag className="w-3 h-3" />
                          {complaints} complaint{complaints === 1 ? '' : 's'}
                        </span>
                      )}
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold">You</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {user.phone ? formatE164ForDisplay(user.phone) : 'No phone'}
                      {user.email ? ` • ${user.email}` : ''}
                    </p>
                    {user.status === 'suspended' && user.suspendedReason && (
                      <p className="text-[11px] text-red-700 dark:text-red-300 mt-1">Reason: {user.suspendedReason}</p>
                    )}
                  </div>

                  {busy && <Loader2 className="w-4 h-4 animate-spin text-slate-500 dark:text-slate-400 shrink-0" />}
                </div>

                {/* A tenant or admin row is a listing, not a control panel.
                    Nothing on it is the admin's to change: the role is the
                    person's own account type, the number is how they sign in,
                    and neither runs a building or takes money, so there is
                    nothing to withdraw, verify or suspend. Enforcement against
                    the people who do is the complaints queue's job, and
                    `ComplaintDoc.againstRole` already admits only landlords
                    and caretakers.

                    The one exception is undoing a suspension that predates
                    this rule. Without it, an account suspended before today
                    would have no way back in from any screen. */}
                {!isManaged ? (
                  user.status === 'suspended' && !isSelf && (
                    <div className="flex items-end gap-2 flex-wrap">
                      <button
                        onClick={() => void reinstate(user)}
                        disabled={busy}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Reinstate</span>
                      </button>
                    </div>
                  )
                ) : (
                /* Two fixed rows, not one wrapping one.
                   Every button here was a `flex-wrap` sibling, so the row
                   broke wherever the labels happened to run out of width —
                   and the labels change with state. "Unverify" is two
                   characters longer than "Verify", which was enough to push
                   Suspend onto a line of its own, so a verified landlord's
                   card stood a row taller than an unverified one directly
                   above it. A grid gives every card the same shape whatever
                   it says. */
                <div className="space-y-2">
                  <div className="flex items-end gap-2">
                    <div className="flex-1 min-w-0">
                      <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 mb-1">Role</label>
                      <SelectDropdown
                        value={user.role}
                        onChange={v => void changeRole(user, v as UserRole)}
                        options={ROLE_OPTIONS.map(r => ({ value: r, label: r }))}
                        variant="sidebar"
                        ariaLabel={`Role for ${user.name}`}
                      />
                    </div>

                    {/*
                      * Reaches the account's Firebase credential, so it goes
                      * through the admin API — the Web SDK cannot touch
                      * another user's address at all.
                      *
                      * Not offered on your own row: moving your own number
                      * would sign you out of the screen you did it from.
                      */}
                    <button
                      onClick={() => void changePhone(user)}
                      disabled={busy || isSelf}
                      className="h-9 shrink-0 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
                    >
                      <Smartphone className="w-3.5 h-3.5 shrink-0" />
                      <span>Change number</span>
                    </button>
                  </div>

                  {/* One decision at a time, full width.
                      An unverified account has exactly one question against
                      it — is this person who they say they are — and once
                      that is answered the only thing left an admin ever does
                      is stop them. Suspension is reversible from the same
                      spot, so the card never offers two ways to undo one
                      state. */}
                  {user.status === 'suspended' ? (
                    <button
                      onClick={() => void reinstate(user)}
                      disabled={busy || isSelf}
                      className="w-full h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Unsuspend account</span>
                    </button>
                  ) : user.verified ? (
                    <button
                      onClick={() => void suspend(user)}
                      disabled={busy || !canSuspend}
                      className="w-full h-9 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <ShieldOff className="w-3.5 h-3.5 shrink-0" />
                      <span>Suspend</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => void verifyAccount(user)}
                      disabled={busy}
                      className="w-full h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
                      <span>Verify account</span>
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
  );
};
