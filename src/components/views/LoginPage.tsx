import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { friendlyError } from '../../services/firebase/errors';
import { toE164 } from '../../services/firebase/auth';
import { requestPasswordReset } from '../../services/api/account';
import { ShieldCheck, Lock, Smartphone, ArrowRight, Loader2, ArrowLeft } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { setActivePage, addToast, backendLive, login } = useApp();
  const auth = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  /*
   * The reset panel replaces the form rather than sitting beside it. Both ask
   * for the number and nothing else, so showing both at once would put two
   * phone fields on one screen with no way to tell which one submits.
   */
  const [forgot, setForgot] = useState(false);
  const [sent, setSent] = useState(false);

  /*
   * Keeps the form empty until somebody touches it.
   *
   * A password manager fills a login form the instant it renders, from
   * whatever credential it holds for the origin — and this project signed in
   * with an email address until recently, so what it holds is frequently an
   * old address, dropped into a field that now wants a phone number. Arriving
   * at a form already filled with the wrong thing is worse than arriving at an
   * empty one.
   *
   * readOnly is the lever, because browsers skip readonly fields when they
   * autofill on load, and `autocomplete="off"` is deliberately ignored on
   * login forms — Chrome treats honouring it as a bug, on the grounds that it
   * is usually a site trying to break password managers.
   *
   * Which is exactly what this must not do. The lock lifts on the first
   * focus, so clicking a field still opens the manager's own dropdown and a
   * saved credential is one click away. What is gone is only the filling
   * nobody asked for.
   */
  const [autofillLocked, setAutofillLocked] = useState(true);

  /*
   * Lifts the lock on the element itself, and on pointerdown rather than focus.
   *
   * A mobile browser decides whether to raise the keyboard at the moment focus
   * lands, and it does not raise it for a readonly field. Unlocking in onFocus
   * is too late twice over: the tap has already been judged, and the new value
   * only reaches the DOM on the next render. So the first field touched took a
   * tap to focus and a second tap to type in — which read as the phone box
   * being broken, because it is the one people touch first.
   *
   * pointerdown runs before the browser's default focus action, and assigning
   * readOnly here rather than waiting for the re-render means the field is
   * editable by the time focus arrives. The state still updates, to keep React
   * and the DOM agreeing. onFocus stays as the path for keyboard tabbing.
   */
  const unlockFields = (
    e: React.PointerEvent<HTMLInputElement> | React.FocusEvent<HTMLInputElement>,
  ) => {
    e.currentTarget.readOnly = false;
    setAutofillLocked(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Checked here as well as in the service: this is what turns a half-typed
    // number into a sentence about the number rather than about credentials.
    if (!toE164(phone)) {
      addToast('Check the number', 'Enter a Kenyan mobile number, e.g. 0712 345 678.', 'error');
      return;
    }

    // No Firebase project configured, so the app keeps working as the
    // prototype it was. Without this the local build cannot be signed into at
    // all, because getAuthOrThrow throws.
    if (!backendLive) {
      login(undefined, { phone });
      setActivePage('home');
      return;
    }

    setBusy(true);
    try {
      await auth.signIn(phone, password);
      /*
       * Nothing is routed from here. The role is not known yet — the profile
       * document has not been read — so deciding a destination now would land
       * every admin on the tenant dashboard. The effect below does it once the
       * role has actually arrived.
       */
    } catch (err) {
      console.error('[keja-hunt] sign-in failed:', err);
      addToast('Could not sign you in', friendlyError(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!toE164(phone)) {
      addToast('Check the number', 'Enter a Kenyan mobile number, e.g. 0712 345 678.', 'error');
      return;
    }

    setBusy(true);
    try {
      await requestPasswordReset(phone);
    } catch (err) {
      // A transport failure is worth reporting; the outcome of the lookup is
      // not, and the server does not tell us either way.
      console.error('[keja-hunt] reset request failed:', err);
      addToast('Could not send the reset link', friendlyError(err), 'error');
      setBusy(false);
      return;
    }
    setSent(true);
    setBusy(false);
  };

  /**
   * Leaves the login screen once the session is real.
   *
   * Everybody lands on the home page, whatever their role. Signing in is not
   * on its own a statement about what somebody came to do — a landlord may
   * well be here to look at listings — and the dashboards are one tap away in
   * the header for the times when it is.
   *
   * Still an effect rather than a line in the submit handler. The profile
   * document has not been read at the moment the credential resolves, so a
   * first-time account is still 'incomplete' then; waiting for 'ready' is what
   * keeps this from fighting App's own routing to the completion form.
   */
  useEffect(() => {
    if (!backendLive || auth.status !== 'ready') return;
    setActivePage('home');
  }, [backendLive, auth.status, setActivePage]);

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-4 sm:py-8 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-5 sm:p-8 rounded-2xl sm:rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-4 sm:space-y-6">
        <div className="text-center space-y-1 sm:space-y-2">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 dark:text-white">keja-hunt Login</h2>
          <p className="text-[11px] sm:text-xs text-slate-500">
            {forgot
              ? 'We will send a reset link to the contact email on your account'
              : 'Sign in with your phone number and password'}
          </p>
        </div>

        {forgot ? (
          sent ? (
            <div className="space-y-3 sm:space-y-4">
              {/*
                * Deliberately vague, and the server is too. Confirming that
                * this number has an account, or that it has a contact address,
                * would answer for an attacker exactly what the login form
                * refuses to answer.
                */}
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                If that number has an account with a contact email saved, a reset link is on
                its way to it. The link expires in an hour.
              </p>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                No contact email on the account? Passwords are reset by an admin — call or
                text the keja-hunt admin on the number you registered with, and they will set
                a temporary one for you.
              </p>
              <button
                type="button"
                onClick={() => { setForgot(false); setSent(false); }}
                className="w-full py-2.5 sm:py-3 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to sign in</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-3 sm:space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Kenyan Phone Number</label>
                <div className="relative mt-1">
                  <input
                    type="tel"
                    required
                    name="phone"
                    id="reset-phone"
                    inputMode="tel"
                    autoComplete="username"
                    readOnly={autofillLocked}
                    onPointerDown={unlockFields}
                    onFocus={unlockFields}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                  <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 sm:py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
              >
                {busy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending…</span>
                  </>
                ) : (
                  <span>Send reset link</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setForgot(false)}
                className="w-full text-xs font-bold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
              >
                Back to sign in
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Kenyan Phone Number</label>
              <div className="relative mt-1">
                <input
                  type="tel"
                  required
                  name="phone"
                  id="login-phone"
                  inputMode="tel"
                  /*
                   * 'username', not 'tel'. The number is the account
                   * identifier here, and 'tel' told the password manager this
                   * was a contact detail — so it skipped the field as a
                   * username, and filled it with whatever username it already
                   * had for this origin. On a site that used to sign in with
                   * an email, that is an email, in the phone box.
                   */
                  autoComplete="username"
                  readOnly={autofillLocked}
                  onPointerDown={unlockFields}
                  onFocus={unlockFields}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0712 345 678"
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
                <Smartphone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Password</label>
              <div className="relative mt-1">
                <input
                  type="password"
                  required
                  name="password"
                  id="login-password"
                  // Tells a password manager this is the sign-in field, not a
                  // new password, so it offers the saved one instead of
                  // proposing a fresh one.
                  autoComplete="current-password"
                  readOnly={autofillLocked}
                  onPointerDown={unlockFields}
                  onFocus={unlockFields}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Your password"
                  className="w-full pl-10 pr-4 py-2.5 sm:py-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 sm:py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in…</span>
                </>
              ) : (
                <>
                  <span>Sign in</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => { setForgot(true); setSent(false); }}
              className="w-full py-1 text-xs font-bold text-emerald-600 hover:text-emerald-700"
            >
              Forgot password?
            </button>
          </form>
        )}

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
