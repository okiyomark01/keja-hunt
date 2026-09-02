import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { toE164, formatE164ForDisplay } from '../../services/firebase/auth';
import { isPhoneRegistered } from '../../services/firebase/users';
import { SelectDropdown } from '../common/SelectDropdown';
import { UserRole } from '../../types';
import { ShieldCheck, User, Phone, Mail, ArrowRight, Loader2, ShieldQuestion } from 'lucide-react';

/** Digits in the SMS code — Firebase sends six and cannot be asked for fewer. */
const OTP_LENGTH = 6;

/** Its own reCAPTCHA mount, separate from the login screen's. */
const RECAPTCHA_CONTAINER_ID = 'keja-hunt-recaptcha-register';

/**
 * Registration: a screen of its own, reached from the login page.
 *
 * It carries the whole sign-up — details first, then the SMS verification —
 * rather than sending people to the login screen to be verified and bouncing
 * them back. Someone who has decided to create an account should be able to do
 * it in one place.
 *
 * Three situations, one component:
 *
 *   signup      not signed in, backend live. Collect details, verify the
 *               number here, then write the profile. Two steps, one page.
 *   completing  already authenticated with no profile — a Google sign-in, or
 *               a session that was interrupted after verification. The number
 *               is already proven, so it skips straight to the details.
 *   local       no Firebase configured. The original prototype form.
 */
export const RegisterPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, login } = useApp();
  const auth = useAuth();

  const [role, setRole] = useState<UserRole>('tenant');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  /*
   * Bumped after every failed send. It is the React key on the reCAPTCHA
   * container, so a failure unmounts that div and mounts a new one —
   * grecaptcha tracks widgets by element, and will not render into one it has
   * already used. Without this the first failure makes every retry fail with
   * "reCAPTCHA has already been rendered in this element" until the page is
   * reloaded.
   */
  const [recaptchaNonce, setRecaptchaNonce] = useState(0);

  const [step, setStep] = useState<'details' | 'otp'>('details');
  const [otpDigits, setOtpDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const isOtpComplete = otpDigits.every(Boolean);

  /** Authenticated but with no profile: the number is already verified. */
  const completing = backendLive && auth.status === 'incomplete';

  // Google hands over a name and email; the phone route hands over a number.
  // Pre-filling means most people only choose a role and continue.
  useEffect(() => {
    if (!auth.fbUser) return;
    setFullName(prev => prev || auth.fbUser?.displayName || '');
    setEmail(prev => prev || auth.fbUser?.email || '');
    setPhone(prev => prev || auth.fbUser?.phoneNumber || '');
  }, [auth.fbUser]);

  // The code arrives by SMS and typing it is the next thing that happens, so
  // the caret is already waiting. After paint, or the input does not exist yet.
  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  const writeDigits = (start: number, text: string) => {
    const incoming = text.replace(/\D/g, '');
    if (!incoming) return;
    setOtpDigits(prev => {
      const next = [...prev];
      for (let i = 0; i < incoming.length && start + i < OTP_LENGTH; i++) {
        next[start + i] = incoming[i];
      }
      return next;
    });
    otpRefs.current[Math.min(start + incoming.length, OTP_LENGTH - 1)]?.focus();
  };

  const handleOtpKeyDown = (index: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const target = otpDigits[index] ? index : index - 1;
      if (target < 0) return;
      setOtpDigits(prev => { const n = [...prev]; n[target] = ''; return n; });
      otpRefs.current[target]?.focus();
    }
  };

  /** Everything the profile needs, validated before a single SMS is spent. */
  const validateDetails = (): string | null => {
    if (!fullName.trim()) return 'Enter your full name.';
    if (!completing && !toE164(phone)) return 'Enter a Kenyan mobile number, e.g. 0712 345 678.';
    return null;
  };

  const writeProfile = async () => {
    await auth.completeProfile({ name: fullName, email: email || null, role });
    addToast('Welcome to keja-hunt', `Your account is ready — you are set up as a ${role}.`, 'success');
    if (role === 'landlord') setActivePage('landlord_dashboard');
    else if (role === 'caretaker') setActivePage('caretaker_dashboard');
    else setActivePage('tenant_dashboard');
  };

  const handleSubmitDetails = async (e: React.FormEvent) => {
    e.preventDefault();

    // Marks this attempt as a sign-up, so an unknown number continues here
    // rather than being told it is not registered.
    if (backendLive) auth.setIntent('register');

    const problem = validateDetails();
    if (problem) { addToast('Check the form', problem, 'error'); return; }

    // Local prototype: no verification to do.
    if (!backendLive) {
      login(role, { name: fullName, email, phone });
      addToast('Account Registered!', `Account created! Mode set to ${role.toUpperCase()}.`, 'success');
      if (role === 'tenant') setActivePage('tenant_dashboard');
      else if (role === 'landlord') setActivePage('landlord_dashboard');
      else if (role === 'caretaker') setActivePage('caretaker_dashboard');
      else setActivePage('admin_dashboard');
      return;
    }

    // Already verified — only the profile is missing.
    if (completing) {
      setBusy(true);
      try { await writeProfile(); }
      catch (err) {
        console.error('[keja-hunt] profile creation failed:', err);
        addToast('Could not create your account', friendlyError(err), 'error');
      } finally { setBusy(false); }
      return;
    }

    setBusy(true);
    try {
      /*
       * The mirror of the login screen's check, and the same reason: a number
       * that already has an account should learn so before an SMS is spent,
       * not after verifying a code.
       *
       * The post-verification recovery in handleVerifyAndCreate stays — it is
       * still reachable when an account is created between this check and the
       * code being entered, and it handles that case more kindly than an error
       * would.
       */
      const e164 = toE164(phone);
      if (e164 && (await isPhoneRegistered(e164))) {
        addToast(
          'That number already has an account',
          'No code was sent. Use "Sign In Here" below to get into it.',
          'error'
        );
        return;
      }

      await auth.sendOtp(phone, RECAPTCHA_CONTAINER_ID);
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setStep('otp');
      addToast('Code sent', `We sent a ${OTP_LENGTH}-digit code to ${phone}.`, 'success');
    } catch (err) {
      console.error('[keja-hunt] OTP send failed:', err);
      addToast('Could not send the code', friendlyError(err), 'error');
      // Fresh container for the retry — see recaptchaNonce.
      setRecaptchaNonce(n => n + 1);
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyAndCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      // Verifying and writing the profile happen together, so a verified
      // number can never be left without an account attached to it.
      await auth.confirmOtp(otpDigits.join(''));
      await writeProfile();
    } catch (err) {
      /*
       * Signing up with a number that already has an account is not an error
       * worth stopping for — the person is who they say they are, they have
       * just come through the wrong door. Sign them in rather than making them
       * start again on the other screen.
       */
      if ((err as { code?: string })?.code === 'keja/already-registered') {
        addToast('Welcome back', 'That number already has an account, so we signed you in.', 'success');
        auth.setIntent('login');
        setBusy(false);
        return;
      }

      console.error('[keja-hunt] registration failed:', err);
      addToast('Could not finish signing up', friendlyError(err), 'error');
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      otpRefs.current[0]?.focus();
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
            {completing ? 'Finish setting up'
              : step === 'otp' ? 'Verify your number'
              : 'Create Verified Account'}
          </h2>
          <p className="text-xs text-slate-500">
            {completing
              ? 'You are signed in. Tell us who you are so we can set your account up.'
              : step === 'otp'
                ? `Enter the ${OTP_LENGTH}-digit code we sent to ${phone}.`
                : 'Join 50,000+ happy tenants and landlords in Kenya'}
          </p>
        </div>

        {/* Someone who pressed "log in" and landed on a sign-up form will
            assume login is broken unless told otherwise. This is the sentence
            the old interstitial existed to deliver, kept without the extra
            click — and it names the number, because the usual reason to see
            this is a digit typed wrong. */}
        {completing && auth.intent === 'login' && (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5">
            <ShieldQuestion className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              <span className="font-bold text-slate-900 dark:text-white">
                No keja-hunt account uses{' '}
                {auth.fbUser?.phoneNumber
                  ? formatE164ForDisplay(auth.fbUser.phoneNumber)
                  : 'that number'} yet.
              </span>{' '}
              The number is verified, so finishing here creates the account — no second SMS.
              Wrong number? Use <span className="font-bold">Not you? Sign out</span> below.
            </p>
          </div>
        )}

        {step === 'details' && (
        <form onSubmit={handleSubmitDetails} className="space-y-4">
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
              {backendLive && <span className="font-normal text-slate-400"> (optional)</span>}
            </label>
            <input
              type="email"
              /*
               * Optional wherever the phone number is the identity, which is
               * every backend path — signing up and completing a profile
               * alike. Requiring it once left a phone-verified user unable to
               * register at all: the account existed, the form would not
               * submit, and there was no way forward. Google sign-ins arrive
               * with it already filled from the provider.
               *
               * The local prototype keeps it required; there is no verified
               * number there, so the email is the only identity on offer.
               */
              required={!backendLive}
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
            disabled={busy}
            className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{completing ? 'Creating…' : 'Sending code…'}</span>
              </>
            ) : (
              <>
                <span>{completing || !backendLive ? 'Create Account' : 'Send verification code'}</span>
                {!completing && backendLive && <ArrowRight className="w-4 h-4" />}
              </>
            )}
          </button>
        </form>
        )}

        {/* Step two: the code, verified and turned into an account without
            leaving this page. */}
        {step === 'otp' && (
          <form onSubmit={handleVerifyAndCreate} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300" id="reg-otp-label">
                Enter the {OTP_LENGTH}-digit SMS code
              </label>

              <div role="group" aria-labelledby="reg-otp-label" className="flex justify-center gap-2.5 mt-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    data-font-size="keep"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    value={digit}
                    onChange={(e) => writeDigits(index, e.target.value)}
                    onKeyDown={handleOtpKeyDown(index)}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    className="w-11 h-12 text-center text-xl font-extrabold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                  />
                ))}
              </div>

              <p className="text-[10px] text-slate-400 font-bold text-center mt-2">
                Signing up as <span className="text-emerald-600">{fullName || 'you'}</span> ({role}).{' '}
                <button
                  type="button"
                  onClick={() => { auth.cancelOtp(); setStep('details'); }}
                  className="text-emerald-600 underline"
                >
                  Change details
                </button>
              </p>
            </div>

            <button
              type="submit"
              disabled={!isOtpComplete || busy}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Creating your account…</span>
                </>
              ) : (
                <span>Verify &amp; create account</span>
              )}
            </button>
          </form>
        )}

        {/* Firebase mounts its invisible reCAPTCHA here. It must exist before
            the first send and must not be torn down between attempts. */}
        <div key={recaptchaNonce} id={RECAPTCHA_CONTAINER_ID} />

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
