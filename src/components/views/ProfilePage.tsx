import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ProfilePhotoPicker } from '../common/ProfilePhotoPicker';
import { SignInMethodsCard } from '../common/SignInMethodsCard';
import { BackBar } from '../common/BackBar';
import { ShieldCheck, CheckCircle2, Edit3, X, Check, LogOut } from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const { userRole, addToast, currentUser, updateAccount, backendLive, logout } = useApp();

  // Draft state, so an abandoned edit leaves the account untouched.
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(currentUser.name);
  const [draftEmail, setDraftEmail] = useState(currentUser.email);

  const openEditor = () => {
    // Seeded on open, not on mount, so it reflects the current values
    // even after a previous save.
    setDraftName(currentUser.name);
    setDraftEmail(currentUser.email);
    setIsEditing(true);
  };

  const saveEdits = (e: React.FormEvent) => {
    e.preventDefault();
    const name = draftName.trim();
    const email = draftEmail.trim();
    if (!name) {
      addToast('Name required', 'Your account needs a name.', 'error');
      return;
    }
    // Deliberately loose: enough to catch a typo, not enough to reject
    // a valid address for being unusual.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      addToast('Check the email', `"${email}" does not look like an email address.`, 'error');
      return;
    }
    updateAccount({ name, email });
    setIsEditing(false);
    addToast('Profile updated', 'Your name and email have been saved.', 'success');
  };

  return (
    <div className="bg-slate-50 dark:bg-slate-950 py-6 transition-colors">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <BackBar to="home" />

        {/* Profile Card */}
        <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xl bg-white dark:bg-slate-900">
          <div className="h-36 bg-gradient-to-r from-emerald-800 via-emerald-600 to-amber-500 relative" />

          <div className="p-6 relative pt-0">
            <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 -mt-16 mb-6">
              <div className="flex items-end gap-4">
                <ProfilePhotoPicker />
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{currentUser.name}</span>
                    <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  </h2>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold capitalize">
                    {userRole} Account • Nairobi
                  </p>
                </div>
              </div>

              <button
                onClick={openEditor}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

            {/* `text-base` on phones is load-bearing, not a style choice: iOS
                zooms the page in whenever a focused input is under 16px, and
                the viewport allows scaling. These inherited 12px from the
                label and the form yanked the screen about on open. 12px is
                restored from `sm` up, where no browser does this. */}
            {isEditing && (
              <form onSubmit={saveEdits} className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-400 font-medium">Full name</span>
                    <input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="text-slate-400 font-medium">Email address</span>
                    <input
                      type="email"
                      value={draftEmail}
                      onChange={(e) => setDraftEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30"
                    />
                  </label>
                </div>
                {/* Phone is not editable here: it is the login identifier and
                    changing it would need the SMS code re-verified. */}
                <p className="text-[11px] text-slate-400">
                  Phone is used to sign in — contact support to change it.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save changes</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">Email Address</div>
                <div className="font-bold text-slate-900 dark:text-white">{currentUser.email}</div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">Phone Number</div>
                <div className="font-bold text-slate-900 dark:text-white">{currentUser.phone}</div>
                {backendLive && (
                  <div className="text-[10px] text-slate-400">You sign in with this. An admin can change it.</div>
                )}
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">Account Status</div>
                {/*
                  * This said "Verified User" while an SMS was proving the
                  * number. Nothing proves it now — the project cannot pay for
                  * SMS — so the badge would be claiming something no longer
                  * true of anybody. Active is a fact the document actually
                  * holds.
                  */}
                <div className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Active
                </div>
              </div>
              <div className="space-y-1 text-xs">
                <div className="text-slate-400 font-medium">M-Pesa Account</div>
                <div className="font-bold text-emerald-600 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Active & Linked
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* With a backend there is no password; the card lists linked sign-in
            methods instead. The local-mode prototype keeps the old one. */}
        <SignInMethodsCard />

        {/*
          * Signing out lives here as well as in the header menu.
          *
          * This is the account screen — it is where somebody goes to deal with
          * their account, and leaving it was the one thing they could not do
          * from here. On a phone the header control is behind the hamburger,
          * so the path was: open the menu you just navigated away from, find
          * the item, press it. A button on the page it belongs to is shorter.
          *
          * `logout` rather than the raw `auth.signOut`: it also clears the
          * wishlist and the inbox, both of which belong to the account and not
          * to the browser, and sends whoever is left back to the landing page.
          */}
        <div className="rounded-3xl glass-card border border-slate-200/80 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Sign out
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">
                Ends this session on this device. Your saved houses stay on your account.
              </p>
            </div>
            <button
              onClick={logout}
              className="shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
