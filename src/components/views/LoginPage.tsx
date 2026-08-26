import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { UserRole } from '../../types';
import { ShieldCheck, Lock, Smartphone, ArrowRight, Sparkles } from 'lucide-react';

/** Digits in the SMS code — one input box each. */
const OTP_LENGTH = 4;

export const LoginPage: React.FC = () => {
  const { userRole, setUserRole, setActivePage, addToast, login } = useApp();
  const [phone, setPhone] = useState('0712345678');
  const [otpDigits, setOtpDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [selectedRole, setSelectedRole] = useState<UserRole>(userRole);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isOtpComplete = otpDigits.every(Boolean);

  // The code arrives by SMS and the next thing the user does is type it, so the
  // caret is waiting in the first box the moment the step swaps — no tap
  // required. Focus after paint, otherwise the input is not in the DOM yet.
  useEffect(() => {
    if (step === 'otp') otpRefs.current[0]?.focus();
  }, [step]);

  const focusBox = (index: number) => {
    const box = otpRefs.current[Math.max(0, Math.min(index, OTP_LENGTH - 1))];
    box?.focus();
    box?.select();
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

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setOtpDigits(Array(OTP_LENGTH).fill(''));
    setStep('otp');
    addToast('SMS OTP Sent', 'Simulated OTP code is 1234', 'info');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    login(selectedRole, { phone });

    if (selectedRole === 'tenant') setActivePage('tenant_dashboard');
    else if (selectedRole === 'landlord') setActivePage('landlord_dashboard');
    else if (selectedRole === 'caretaker') setActivePage('caretaker_dashboard');
    else setActivePage('admin_dashboard');
  };

  return (
    <div className="flex-1 bg-slate-50 dark:bg-slate-950 py-6 flex items-center justify-center transition-colors px-4">
      <div className="max-w-md w-full p-8 rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-2xl bg-white dark:bg-slate-900 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">keja-hunt Login</h2>
          <p className="text-xs text-slate-500">Fast login via Kenyan phone number SMS OTP</p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl text-[10px] font-bold">
          {(['tenant', 'landlord', 'caretaker', 'admin'] as UserRole[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRole(r)}
              className={`py-2 rounded-xl capitalize transition-all ${
                selectedRole === r ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {r}
            </button>
          ))}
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
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <span>Send SMS OTP Code</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300" id="otp-label">
                Enter 4-Digit SMS OTP Code
              </label>

              {/* One box per digit. The group is labelled once rather than each
                  box, so a screen reader announces the field, not four fields. */}
              <div role="group" aria-labelledby="otp-label" className="flex justify-center gap-2.5 mt-2">
                {otpDigits.map((digit, index) => (
                  <input
                    key={index}
                    ref={(el) => { otpRefs.current[index] = el; }}
                    type="text"
                    // A 4-digit code: phones open the number pad, and iOS and
                    // Android offer the code straight from the SMS. Only the
                    // first box claims the autofill, which then pastes across.
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    // maxLength 1 would swallow a pasted code; the handler
                    // takes what it needs and spreads the rest.
                    value={digit}
                    aria-label={`Digit ${index + 1} of ${OTP_LENGTH}`}
                    onChange={(e) => writeDigits(index, e.target.value)}
                    onKeyDown={handleOtpKeyDown(index)}
                    onFocus={(e) => e.target.select()}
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
              <p className="text-[10px] text-emerald-600 font-bold text-center mt-1">Tip: Enter 1234 for instant demo login</p>
            </div>

            <button
              type="submit"
              disabled={!isOtpComplete}
              className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-extrabold shadow-lg transition-all"
            >
              Verify OTP & Sign In
            </button>
          </form>
        )}

        <div className="text-center text-xs text-slate-400">
          Don't have an account?{' '}
          <button onClick={() => setActivePage('register')} className="text-emerald-600 font-bold underline">
            Register Here
          </button>
        </div>
      </div>
    </div>
  );
};
