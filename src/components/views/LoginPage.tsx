import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { toE164 } from '../../services/firebase/auth';
import { isPhoneRegistered } from '../../services/firebase/users';
import { ShieldCheck, Lock, Smartphone, ArrowRight, Sparkles, Loader2 } from 'lucide-react';

/**
 * Digits in the SMS code — one input box each.
 *
 * Six, not the four the demo used: Firebase Phone Auth sends a six-digit code
 * and there is no way to ask it for a shorter one.
 */
const OTP_LENGTH = 6;

/** Where the invisible reCAPTCHA widget mounts. Firebase requires one to send. */
const RECAPTCHA_CONTAINER_ID = 'keja-hunt-recaptcha';

export const LoginPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, currentUser, login } = useApp();
  const auth = useAuth();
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
  const [otpDigits, setOtpDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isOtpComplete = otpDigits.every(Boolean);

  // The code arrives by SMS and the next thing the user does is type it, so the
  // caret is waiting in the first box the moment the step swaps — no tap
  // required. Focus after paint, otherwise the input is not in the DOM yet.
  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  /**
   * Focus a box and park the caret after its digit. Deliberately not
   * `select()`: selecting the character makes mobile browsers raise the native
   * selection callout — the "paste" bubble that sat over the last digit and
   * hid it. A collapsed caret at the end behaves the same for typing without
   * summoning that UI.
   */
  const focusBox = (index: number) => {
    const box = otpRefs.current[Math.max(0, Math.min(index, OTP_LENGTH - 1))];
    if (!box) return;
    box.focus();
    const end = box.value.length;
    box.setSelectionRange(end, end);
  };

  /** Writes `value` from `start` onwards, so a pasted code fills every box. */
  const writeDigits = (start: number, value: string) => {
    const incoming = value.replace(/\D/g, '');
    if (!incoming) return;

    setOtpDigits(prev => {
      const next = prev.slice();
      for (let i = 0; i < incoming.length && start + i < OTP_LENGTH; i++) {
        next[start + i] = incoming[i];
      }
      return next;
    });
    focusBox(start + incoming.length);
  };

  const handleOtpKeyDown = (index: number) => (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      // Clear this box first; a second press then steps back. Deleting and
      // jumping in one press makes it impossible to retype a single digit.
      const target = otpDigits[index] ? index : index - 1;
      if (target < 0) return;
      setOtpDigits(prev => prev.map((d, i) => (i === target ? '' : d)));
      if (target !== index) focusBox(target);
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      focusBox(index - 1);
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    // Checked here as well as in the service, because an invalid number is the
    // one failure worth catching before it costs an SMS.
    const e164 = toE164(phone);
    if (!e164) {
      addToast('Check the number', 'Enter a Kenyan mobile number, e.g. 0712 345 678.', 'error');
      return;
    }

    // No Firebase project configured: there is nothing to send an SMS with, so
    // the step advances and any code is accepted. Without this guard the local
    // prototype cannot be signed into at all, because getAuthOrThrow throws.
    if (!backendLive) {
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      setStep('otp');
      addToast('Demo mode', 'No SMS gateway is configured — enter any 6 digits to continue.', 'info');
      return;
    }

    setBusy(true);
    try {
      /*
       * Ask whether the number has an account before spending an SMS on it.
       *
       * Firebase phone auth has no notion of sign-in versus sign-up: it would
       * happily verify a number nobody has registered, create the auth record,
       * and leave the app to discover afterwards that there is no profile
       * behind it. That costs a Kenyan SMS to tell somebody their number is
       * not registered — a fact that was knowable before the send.
       *
       * A lookup that throws lands in the catch below, so a failed check
       * cannot fall through into a send.
       */
      if (!(await isPhoneRegistered(e164))) {
        addToast(
          'That number is not registered',
          'No account uses this number yet. Use "Register Here" below to create one.',
          'error'
        );
        return;
      }

      // Marks this attempt as a sign-in, so verifying a number we have never
      // seen produces "not registered" rather than a registration form.
      auth.setIntent('login');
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


  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    // Local mode: no Firebase project configured, so the old behaviour stands
    // and the app keeps working as the prototype it was.
    if (!backendLive) {
      const role = currentUser.role;
      login(undefined, { phone });
      if (role === 'tenant') setActivePage('tenant_dashboard');
      else if (role === 'landlord') setActivePage('landlord_dashboard');
      else if (role === 'caretaker') setActivePage('caretaker_dashboard');
      else setActivePage('admin_dashboard');
      return;
    }

    setBusy(true);
    try {
      await auth.confirmOtp(otpDigits.join(''));
      // Where to land is not decided here: a first-time caller has no profile
      // yet and App routes them to completion. Returning users are routed by
      // the effect below, once the role has actually arrived.
    } catch (err) {
      console.error('[keja-hunt] OTP verification failed:', err);
      addToast('That code did not work', friendlyError(err), 'error');
      setOtpDigits(Array(OTP_LENGTH).fill(''));
      otpRefs.current[0]?.focus();
    } finally {
      setBusy(false);
    }
  };

  /**
   * Sends a returning user to their dashboard once the profile has loaded.
   *
   * This cannot happen in the verify handler: at that moment the user document
   * has not been read yet, so the role is not known and every sign-in would
   * land on the tenant dashboard.
   */
  useEffect(() => {
    if (!backendLive || auth.status !== 'ready') return;
    if (auth.role === 'landlord') setActivePage('landlord_dashboard');
    else if (auth.role === 'caretaker') setActivePage('caretaker_dashboard');
    else if (auth.role === 'admin') setActivePage('admin_dashboard');
    else setActivePage('tenant_dashboard');
  }, [backendLive, auth.status, auth.role, setActivePage]);

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-8 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">keja-hunt Login</h2>
          <p className="text-xs text-slate-500">Sign in with your Kenyan phone number</p>
        </div>

        {step === 'phone' ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Kenyan Phone Number</label>
              <div className="relative mt-1">
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712 345 678"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white"
                />
                <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Sending…</span>
                </>
              ) : (
                <>
                  <span>Send SMS Code</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300" id="otp-label">
                Enter the 6-digit SMS code
              </label>

              {/* One box per digit. The group is labelled once rather than each
                  box, so a screen reader announces the field, not four fields. */}
              <div role="group" aria-labelledby="otp-label" className="flex justify-center gap-2.5 mt-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    // A 6-digit code: phones open the number pad, and iOS and
                    // Android offer the code straight from the SMS. Only the
                    // first box claims the autofill, which then pastes across.
                    inputMode="numeric"
                    pattern="[0-9]*"
                    // Opts out of the global 16px phone minimum in index.css:
                    // these are meant to be large, and the floor would shrink
                    // them from 20px.
                    data-font-size="keep"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    // maxLength 1 would swallow a pasted code; the handler
                    // takes what it needs and spreads the rest.
                    value={digit}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '');
                      if (!raw) return;
                      // Nothing is selected for new input to overwrite now, so
                      // a box that already holds a digit reports "old+new" —
                      // the caret is parked after the digit, so the old one is
                      // always the prefix. Drop it and keep the rest, which
                      // leaves a single keystroke as one digit and an SMS
                      // autofill as the whole code, still spread across boxes.
                      const typed = digit && raw.startsWith(digit) ? raw.slice(digit.length) : raw;
                      writeDigits(index, typed || raw.slice(-1));
                    }}
                    onKeyDown={handleOtpKeyDown(index)}
                    onFocus={(e) => { const end = e.target.value.length; e.target.setSelectionRange(end, end); }}
                    onPaste={(e) => {
                      e.preventDefault();
                      writeDigits(0, e.clipboardData.getData('text'));
                    }}
                    className={`w-12 h-14 text-center text-xl rounded-2xl bg-slate-50 dark:bg-slate-800 border font-extrabold text-slate-900 dark:text-white transition-colors focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 ${
                      digit ? 'border-emerald-500' : 'border-slate-200 dark:border-slate-700'
                    }`}
                  />
                ))}
              </div>
              <p className="text-[10px] text-slate-400 font-bold text-center mt-1">
                Sent to {phone}.{' '}
                <button
                  type="button"
                  onClick={() => { auth.cancelOtp(); setStep('phone'); }}
                  className="text-emerald-600 underline"
                >
                  Change number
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
                  <span>Verifying…</span>
                </>
              ) : (
                <span>Verify &amp; sign in</span>
              )}
            </button>
          </form>
        )}

        {/* Firebase mounts its invisible reCAPTCHA here. It must exist in the
            DOM before the first send, and must not be unmounted between
            attempts — a consumed widget cannot be reused, and tearing it down
            makes the retry fail for a reason the user cannot act on. */}
        <div key={recaptchaNonce} id={RECAPTCHA_CONTAINER_ID} />

        {/* Registration is a page of its own again, and it carries its own
            verification — so this is a real link, not a sentence describing
            what to do instead of one. */}
        <div className="text-center text-xs text-slate-400">
          Don't have an account?{' '}
          <button
            onClick={() => setActivePage('register')}
            className="text-emerald-600 font-bold underline"
          >
            Register Here
          </button>
        </div>
      </div>
    </div>
  );
};
