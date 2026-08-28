import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { UserRole } from '../types';
import type { UserDoc } from '../types/backend';
import { isFirebaseConfigured, getAuthOrThrow } from '../services/firebase/app';
import {
  watchAuthState, sendOtp as fbSendOtp, confirmOtp as fbConfirmOtp,
  signInWithGoogle as fbGoogle, signOutUser, formatE164ForDisplay,
  type ConfirmationResult, type FirebaseUser,
} from '../services/firebase/auth';
import { watchUser, createUser, updateUser, type ProfileDraft, type EditableProfile } from '../services/firebase/users';
import { uploadAvatar } from '../services/firebase/media';

/**
 * Where the session is.
 *
 *   loading    — Firebase has not said yet. This state is new to the app and
 *                load-bearing: auth resolves asynchronously on every page
 *                load, whereas localStorage answered synchronously. Without an
 *                explicit loading state every refresh flashes the logged-out
 *                view before the dashboard appears.
 *   signed-out — nobody is authenticated.
 *   incomplete — authenticated, but no users/{uid} document. Phone sign-in
 *                returns no name and Google returns no role, so a first-time
 *                user always lands here and continues to profile completion.
 *   ready      — authenticated with a profile.
 */
export type AuthStatus = 'loading' | 'signed-out' | 'incomplete' | 'ready';

/**
 * Which door someone came through.
 *
 * Firebase phone auth has no notion of sign-in versus sign-up: verifying a
 * number that has never been seen simply creates it. Left alone that turns the
 * login screen into a registration form without warning, which is not what
 * "log in" means to anybody. Recording the intent lets the app say "that
 * number is not registered" instead of quietly signing someone up.
 */
export type AuthIntent = 'login' | 'register' | null;

interface AuthContextValue {
  status: AuthStatus;
  /** Which screen started the current attempt. */
  intent: AuthIntent;
  setIntent: (intent: AuthIntent) => void;
  fbUser: FirebaseUser | null;
  profile: UserDoc | null;
  role: UserRole;
  isSuspended: boolean;
  suspensionReason: string | null;
  /** Display-formatted phone, e.g. '+254 712 345 678'. */
  displayPhone: string;

  sendOtp: (phone: string, recaptchaContainerId: string) => Promise<void>;
  confirmOtp: (code: string) => Promise<void>;
  /** True once an SMS is out and the code boxes should show. */
  awaitingOtp: boolean;
  cancelOtp: () => void;

  signInWithGoogle: () => Promise<void>;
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
  const [awaitingOtp, setAwaitingOtp] = useState(false);
  const [intent, setIntent] = useState<AuthIntent>(null);

  // Held between the two steps of the login screen rather than in state: it is
  // not rendered, and putting it in state would re-render the OTP boxes on
  // every keystroke for no reason.
  const confirmation = useRef<ConfirmationResult | null>(null);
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
    intent,
    setIntent,
    fbUser,
    profile,
    // Defaults to tenant so the many components reading `role` never receive
    // undefined; nothing is authorised by this value on its own — the security
    // rules read the stored document, not this.
    role: profile?.role ?? 'tenant',
    isSuspended: profile?.status === 'suspended',
    suspensionReason: profile?.suspendedReason ?? null,
    displayPhone: profile?.phone ? formatE164ForDisplay(profile.phone) : '',
    awaitingOtp,

    sendOtp: async (phone, recaptchaContainerId) => {
      confirmation.current = await fbSendOtp(phone, recaptchaContainerId);
      setAwaitingOtp(true);
    },

    confirmOtp: async (code) => {
      if (!confirmation.current) throw new Error('Request a code first.');
      await fbConfirmOtp(confirmation.current, code);
      confirmation.current = null;
      setAwaitingOtp(false);
      // status is not set here: the auth listener fires and decides between
      // 'incomplete' and 'ready' based on whether a profile exists.
    },

    cancelOtp: () => {
      confirmation.current = null;
      setAwaitingOtp(false);
    },

    signInWithGoogle: async () => {
      await fbGoogle();
    },

    completeProfile: async (draft) => {
      /*
       * Falls back to the SDK's own currentUser.
       *
       * The register page verifies a code and creates the profile in one
       * handler. At that moment React has not re-rendered, so `fbUser` in this
       * closure is still the pre-sign-in value — but Firebase updates
       * auth.currentUser synchronously when the credential resolves, so it is
       * the reliable source here.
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
      const photoURL = file ? await uploadAvatar(fbUser.uid, file) : null;
      await updateUser(fbUser.uid, { photoURL });
    },

    signOut: async () => {
      await signOutUser();
    },
  }), [status, fbUser, profile, awaitingOtp, intent]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside an AuthProvider');
  return ctx;
};
