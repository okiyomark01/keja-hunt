import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { UserRole } from '../types';
import type { UserDoc } from '../types/backend';
import { isFirebaseConfigured, getAuthOrThrow } from '../services/firebase/app';
import {
  watchAuthState, signOutUser, formatE164ForDisplay, toE164,
  registerWithPhone, signInWithPhone, loginEmailToPhone, changePassword,
  type FirebaseUser,
} from '../services/firebase/auth';
import {
  watchUser, createUser, updateUser, isPhoneRegistered,
  type ProfileDraft, type EditableProfile,
} from '../services/firebase/users';
// media.ts is NOT imported at the top on purpose. This provider wraps the
// whole app, so a static import here drags the Cloud Storage SDK into the
// bundle every visitor downloads before the first paint — for one call that
// only fires when somebody changes their profile photo. See setAvatar below.

/**
 * Where the session is.
 *
 *   loading    — Firebase has not said yet. This state is new to the app and
 *                load-bearing: auth resolves asynchronously on every page
 *                load, whereas localStorage answered synchronously. Without an
 *                explicit loading state every refresh flashes the logged-out
 *                view before the dashboard appears.
 *   signed-out — nobody is authenticated.
 *   incomplete — authenticated, but no users/{uid} document. Registration is
 *                two operations no browser can make atomic — the credential,
 *                then the profile — so a failure between them lands here and
 *                continues to profile completion.
 *   ready      — authenticated with a profile.
 */
export type AuthStatus = 'loading' | 'signed-out' | 'incomplete' | 'ready';

/*
 * AuthIntent is gone. It existed because phone OTP had no notion of sign-in
 * versus sign-up — verifying a number nobody had seen simply created it, so
 * the app had to remember which door you came through. signInWithPassword
 * never creates an account and createUser refuses an address that has one, so
 * the distinction is native now and nothing needs to record it.
 */

interface AuthContextValue {
  status: AuthStatus;
  fbUser: FirebaseUser | null;
  profile: UserDoc | null;
  role: UserRole;
  isSuspended: boolean;
  suspensionReason: string | null;
  /** Display-formatted phone, e.g. '+254 712 345 678'. */
  displayPhone: string;

  /**
   * The number the current credential signs in under, read off its address.
   *
   * Only useful on the 'incomplete' path, where the credential exists and the
   * profile does not: the number is already fixed, so the completion form
   * shows it rather than asking again.
   */
  credentialPhone: string | null;

  signIn: (phone: string, password: string) => Promise<void>;
  /**
   * The whole of registration — the free-number check, the credential and the
   * profile — so no screen can half-complete it.
   */
  register: (phone: string, password: string, draft: Omit<ProfileDraft, 'phone'>) => Promise<void>;

  /** Reauthenticates with the current password, then replaces it. */
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;

  completeProfile: (draft: ProfileDraft) => Promise<void>;
  updateProfile: (patch: EditableProfile) => Promise<void>;
  setAvatar: (file: File | null) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>(isFirebaseConfigured ? 'loading' : 'signed-out');
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserDoc | null>(null);

  const unsubProfile = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured) return;

    const unsub = watchAuthState(user => {
      // Drop any previous profile subscription before opening another, or
      // signing out and back in as someone else leaves the old listener
      // writing the previous person into state.
      unsubProfile.current?.();
      unsubProfile.current = null;

      setFbUser(user);

      if (!user) {
        setProfile(null);
        setStatus('signed-out');
        return;
      }

      // Live, so an admin suspending this person lands in their open tab
      // rather than waiting for a reload.
      unsubProfile.current = watchUser(user.uid, doc => {
        setProfile(doc);
        setStatus(doc ? 'ready' : 'incomplete');
      });
    });

    return () => {
      unsub();
      unsubProfile.current?.();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    status,
    fbUser,
    profile,
    // Defaults to tenant so the many components reading `role` never receive
    // undefined; nothing is authorised by this value on its own — the security
    // rules read the stored document, not this.
    role: profile?.role ?? 'tenant',
    isSuspended: profile?.status === 'suspended',
    suspensionReason: profile?.suspendedReason ?? null,
    displayPhone: profile?.phone ? formatE164ForDisplay(profile.phone) : '',
    credentialPhone: loginEmailToPhone(fbUser?.email),

    signIn: async (phone, password) => {
      await signInWithPhone(phone, password);
      // status is not set here: the auth listener fires and decides between
      // 'incomplete' and 'ready' based on whether a profile exists.
    },

    register: async (phone, password, draft) => {
      const e164 = toE164(phone);
      if (!e164) {
        throw Object.assign(
          new Error('Invalid phone'), { code: 'auth/invalid-phone-number' }
        );
      }

      /*
       * Ask before spending a credential on a number that is taken.
       *
       * This runs before anybody is signed in, which is why the phoneIndex get
       * rule stays open. It does not enforce uniqueness — two people
       * registering the same number at the same instant both pass it. The
       * batch below is what closes that race: phoneIndex allows create and not
       * update, so the second write is evaluated as an update and denied. This
       * check exists to turn the common case into a readable sentence instead
       * of a permission error.
       */
      if (await isPhoneRegistered(e164)) {
        throw Object.assign(new Error('Number taken'), { code: 'keja/phone-taken' });
      }

      const user = await registerWithPhone(phone, password);

      /*
       * From here the credential exists. If this throws, the auth listener
       * reports 'incomplete' and App routes to the completion form, which is
       * the same recovery path the OTP flow built — it needed rewired copy,
       * not new architecture.
       */
      await createUser(user, { ...draft, phone: e164 });
    },


    changePassword,

    completeProfile: async (draft) => {
      /*
       * Falls back to the SDK's own currentUser.
       *
       * Registration creates the credential and the profile in one handler. At
       * that moment React has not re-rendered, so `fbUser` in this closure is
       * still the pre-sign-in value — but Firebase updates auth.currentUser
       * synchronously when the credential resolves, so it is the reliable
       * source here.
       */
      const user = fbUser ?? getAuthOrThrow().currentUser;
      if (!user) throw new Error('Sign in first.');
      await createUser(user, draft);
    },

    updateProfile: async (patch) => {
      if (!fbUser) throw new Error('Sign in first.');
      await updateUser(fbUser.uid, patch);
    },

    setAvatar: async (file) => {
      if (!fbUser) throw new Error('Sign in first.');
      // Clearing a photo needs no upload code at all, so the chunk is only
      // fetched when there is actually a file to send.
      let photoURL: string | null = null;
      if (file) {
        const { uploadAvatar } = await import('../services/firebase/media');
        photoURL = await uploadAvatar(fbUser.uid, file);
      }
      await updateUser(fbUser.uid, { photoURL });
    },

    signOut: async () => {
      await signOutUser();
    },
  }), [status, fbUser, profile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
};
