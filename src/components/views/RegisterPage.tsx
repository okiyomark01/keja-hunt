import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { toE164, formatE164ForDisplay, validatePassword } from '../../services/firebase/auth';
import { SelectDropdown } from '../common/SelectDropdown';
import { UserRole } from '../../types';
import { ShieldCheck, ArrowRight, Loader2, ShieldQuestion } from 'lucide-react';

/**
 * Registration: a screen of its own, reached from the login page.
 *
 * One form. Under phone OTP this was two — details, then a code from an SMS —
 * because the number had to be proved before an account could exist. A
 * password arrives in the same submit as everything else, so there is no
 * second step to wait through.
 *
 * Three situations, one component:
 *
 *   signup      not signed in, backend live. One form creates the credential
 *               and the profile.
 *   completing  authenticated with no profile — the credential was created and
 *               the profile write did not land. The number and password are
 *               already set, so it asks only for the rest.
 *   local       no Firebase configured. The original prototype form.
 */
export const RegisterPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, login } = useApp();
  const auth = useAuth();

  const [role, setRole] = useState<UserRole>('tenant');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  /** Authenticated but with no profile: the credential already exists. */
  const completing = backendLive && auth.status === 'incomplete';

  /*
   * On the completing path the number is not a form field.
   *
   * The credential exists and its address encodes the number, so the number is
   * already fixed — asking again could only produce a profile that disagrees
   * with the account it belongs to. It is read back and shown, not collected.
   */
  useEffect(() => {
    if (!auth.fbUser) return;
    setFullName(prev => prev || auth.fbUser?.displayName || '');
    setPhone(prev => prev || auth.credentialPhone || '');
  }, [auth.fbUser, auth.credentialPhone]);

  const validate = (): string | null => {
    if (!fullName.trim()) return 'Enter your full name.';
    if (!completing && !toE164(phone)) return 'Enter a Kenyan mobile number, e.g. 0712 345 678.';
    // The credential is what carries the password, and on this path it exists
    // already — there is nothing here to set.
    if (!completing && backendLive) {
      const problem = validatePassword(password);
      if (problem) return problem;
      if (password !== confirm) return 'The two passwords do not match.';
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const problem = validate();
    if (problem) { addToast('Check the form', problem, 'error'); return; }

    // Local prototype: no Firebase to create anything with.
    if (!backendLive) {
      login(role, { name: fullName, email, phone });
      addToast('Account Registered!', `Account created! Mode set to ${role.toUpperCase()}.`, 'success');
      setActivePage('home');
      return;
    }

    setBusy(true);
    try {
      if (completing) {
        // The number comes off the credential, not the field — see the effect
        // above. Passing it explicitly keeps createUser's contract unchanged.
        await auth.completeProfile({
          name: fullName,
          phone: auth.credentialPhone ?? phone,
          email: email || null,
          role,
        });
      } else {
        await auth.register(phone, password, { name: fullName, email: email || null, role });
      }
      addToast('Welcome to keja-hunt', `Your account is ready — you are set up as a ${role}.`, 'success');
      /*
       * Home, not the dashboard for the role just chosen. Somebody who has
       * finished a signup form has not yet said what they want to do — and a
       * landlord who lands on an empty listings manager learns less about this
       * product than one who lands on the houses it is full of. The dashboard
       * is a tap away in the header.
       */
      setActivePage('home');
    } catch (err) {
      /*
       * Signing up with a number that already has a profile is not an error
       * worth stopping for — the person has just come through the wrong door.
       * This is only reachable on the completing path now: register() checks
       * the index before it creates anything.
       */
      if ((err as { code?: string })?.code === 'keja/already-registered') {
        addToast('Welcome back', 'That number already has an account, so we signed you in.', 'success');
        setBusy(false);
        return;
      }

      console.error('[keja-hunt] registration failed:', err);
      addToast('Could not finish signing up', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-4 sm:py-8 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-5 sm:p-8 rounded-2xl sm:rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-4 sm:space-y-6">
        <div className="text-center space-y-1 sm:space-y-2">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            {completing ? 'Finish setting up' : 'Create your account'}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500">
            {completing
              ? 'You are signed in. Tell us who you are so we can set your account up.'
              : 'Join 50,000+ happy tenants and landlords in Kenya'}
          </p>
        </div>

        {/*
          * The completing path means the credential was created and the
          * profile write was not. Somebody who thought they had signed up
          * lands here on their next sign-in and needs to know why the form is
          * back — and that their password still works.
          */}
        {completing && (
          <div className="p-3 sm:p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
            <ShieldQuestion className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white">
                Your sign-in for{' '}
                {auth.credentialPhone
                  ? formatE164ForDisplay(auth.credentialPhone)
                  : 'that number'} works, but the account details were never saved.
              </span>{' '}
              Fill these in to finish. Your password is unchanged.
              Wrong number? Use <span className="font-bold">Not you? Sign out</span> below.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Select Role</label>
            <SelectDropdown
              value={role}
              onChange={(v) => setRole(v as UserRole)}
              options={[
                { value: 'tenant', label: 'Tenant (Looking for House)' },
                { value: 'landlord', label: 'Landlord (Listing Properties)' },
                { value: 'caretaker', label: 'Caretaker (On-Site Manager)' },
              ]}
              variant="sidebar"
              ariaLabel="Account type"
              className="mt-1"
            />
            {role === 'caretaker' && (
              <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
                A caretaker manages buildings they are assigned to. Your landlord can add you to
                theirs, or you can add a building yourself and enter their details.
              </p>
            )}
            {role === 'landlord' && (
              <p className="text-[10px] text-slate-500 mt-1.5 leading-relaxed">
                You will be able to add buildings and assign caretakers to manage them.
              </p>
            )}
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Full Name</label>
            <input
              type="text"
              required
              placeholder="Kevin Otieno"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Phone Number</label>
            <input
              type="tel"
              required={!completing}
              name="phone"
              id="register-phone"
              inputMode="tel"
              // The identifier being created, not a contact detail — so a
              // password manager saves this number against the new password
              // rather than offering an address from some older account.
              autoComplete="username"
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              // The number is half of the sign-in on the completing path, so
              // it cannot be edited here — changing it would mean changing the
              // credential, which is an admin operation.
              readOnly={completing}
              className="w-full mt-1 px-3 py-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs read-only:opacity-70 read-only:cursor-not-allowed"
            />
            <p className="text-[10px] text-slate-500 mt-1">
              {completing
                ? 'This is the number you sign in with. An admin can change it.'
                : 'This is the number you will sign in with, and the one tenants will call you on.'}
            </p>
          </div>

          {/* Absent while completing: the password was set with the credential
              and this form has no way to prove the old one to replace it. */}
          {!completing && backendLive && (
            <>
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  name="new-password"
                  id="register-password"
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Confirm Password</label>
                <input
                  type="password"
                  required
                  name="confirm-password"
                  id="register-confirm"
                  autoComplete="new-password"
                  placeholder="Type it again"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className="w-full mt-1 px-3 py-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                />
              </div>
            </>
          )}

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Email Address
              {backendLive && <span className="font-normal text-slate-400"> (optional)</span>}
            </label>
            <input
              type="email"
              /*
               * Optional, because the phone number is the identity and plenty
               * of tenants do not have an address to give. The local prototype
               * keeps it required; there is no number to sign in with there.
               */
              required={!backendLive}
              placeholder="kevin.otieno@example.co.ke"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 sm:p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
            {backendLive && (
              <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                Used to reach you, and to send a reset link if you forget your password.
                Without one, only an admin can reset it for you.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 sm:py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating…</span>
              </>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        {/*
          * While completing a profile the visitor is already authenticated, so
          * "sign in here" is a dead end — App renders this screen for as long
          * as the session has no profile, and sending them to the login page
          * just renders this again. The only useful escape is to sign out.
          */}
        {completing ? (
          <div className="text-center text-xs text-slate-400">
            Not you?{' '}
            <button
              onClick={() => void auth.signOut()}
              className="text-emerald-600 font-bold underline"
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="text-center text-xs text-slate-400">
            Already registered?{' '}
            <button onClick={() => setActivePage('login')} className="text-emerald-600 font-bold underline">
              Sign In Here
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
