import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { SelectDropdown } from '../common/SelectDropdown';
import { UserRole } from '../../types';
import { ShieldCheck, User, Phone, Mail, ArrowRight, Loader2 } from 'lucide-react';

/**
 * Two jobs, depending on whether there is a backend.
 *
 * With Firebase this is **profile completion**, not registration: the person is
 * already authenticated, but phone sign-in returns no name and Google returns
 * no role, so the account cannot be used until this is filled in. App renders
 * it automatically whenever the session is 'incomplete', which is why there is
 * no longer a separate "register" link to reach it by.
 *
 * Without Firebase it is the original local registration form.
 */
export const RegisterPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, login } = useApp();
  const auth = useAuth();
  const [role, setRole] = useState<UserRole>('tenant');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const completing = backendLive && auth.status === 'incomplete';

  // Google hands over a name and email; the phone route hands over a number.
  // Pre-filling means most people only choose a role and continue.
  useEffect(() => {
    if (!auth.fbUser) return;
    setFullName(prev => prev || auth.fbUser?.displayName || '');
    setEmail(prev => prev || auth.fbUser?.email || '');
    setPhone(prev => prev || auth.fbUser?.phoneNumber || '');
  }, [auth.fbUser]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!backendLive) {
      login(role, { name: fullName, email, phone });
      addToast('Account Registered!', `Account created! Mode set to ${role.toUpperCase()}.`, 'success');
      if (role === 'tenant') setActivePage('tenant_dashboard');
      else if (role === 'landlord') setActivePage('landlord_dashboard');
      else if (role === 'caretaker') setActivePage('caretaker_dashboard');
      else setActivePage('admin_dashboard');
      return;
    }

    setBusy(true);
    try {
      await auth.completeProfile({ name: fullName, email: email || null, role });
      addToast('You are all set', `Account created as a ${role}.`, 'success');
      if (role === 'landlord') setActivePage('landlord_dashboard');
      else if (role === 'caretaker') setActivePage('caretaker_dashboard');
      else setActivePage('tenant_dashboard');
    } catch (err) {
      console.error('[keja-hunt] profile creation failed:', err);
      addToast('Could not create your account', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-8 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {completing ? 'Finish setting up' : 'Create Verified Account'}
          </h2>
          <p className="text-xs text-slate-500">
            {completing
              ? 'You are signed in. Tell us who you are so we can set your account up.'
              : 'Join 50,000+ happy tenants and landlords in Kenya'}
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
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
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Email Address
              {completing && <span className="font-normal text-slate-400"> (optional)</span>}
            </label>
            <input
              type="email"
              /*
               * Not required when completing a profile. Signing in by phone
               * proves a number, not an email, and demanding one here left a
               * phone-verified user unable to finish registering at all —
               * the account exists, the form refuses to submit, and there is
               * no way forward. Google sign-ins arrive with the field already
               * filled from the provider.
               */
              required={!completing}
              placeholder="kevin.otieno@example.co.ke"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Phone Number</label>
            <input
              type="tel"
              // Not required when completing a Google sign-in: that route has no
              // number, and demanding one here would block an account the
              // person has already proved they own.
              required={!backendLive}
              placeholder="0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              // A verified number is the identity the account was created with.
              // Letting it be retyped here would put an unverified number on a
              // verified account.
              readOnly={Boolean(auth.fbUser?.phoneNumber)}
              className="w-full mt-1 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs read-only:opacity-70 read-only:cursor-not-allowed"
            />
            {auth.fbUser?.phoneNumber && (
              <p className="text-[10px] text-emerald-600 font-bold mt-1">Verified by SMS</p>
            )}
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg transition-all"
          >
            Create Account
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
