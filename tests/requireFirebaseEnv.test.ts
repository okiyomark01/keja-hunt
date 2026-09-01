/**
 * The guard that stops an unconfigured bundle from shipping.
 *
 * This exists because of a real failure: `.gitignore` excludes `.env*`, so
 * .env.local never reached the Vercel build. Vite inlined every
 * VITE_FIREBASE_* var as `undefined`, isFirebaseConfigured went false, and the
 * deployed app quietly fell back to localStorage — phone OTP could never send,
 * and the only evidence was a console warning nobody was looking at.
 *
 * The app is *meant* to run unconfigured (it was a localStorage prototype
 * first), so the runtime cannot treat missing config as fatal. The build can,
 * and that is the last point where a human is still watching.
 */
import { describe, it, expect } from 'vitest';
import { missingFirebaseEnv, assertFirebaseEnv } from '../scripts/requireFirebaseEnv';

const COMPLETE = {
  VITE_FIREBASE_API_KEY: 'AIzaSyExample',
  VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
  VITE_FIREBASE_PROJECT_ID: 'example',
  VITE_FIREBASE_STORAGE_BUCKET: 'example.firebasestorage.app',
  VITE_FIREBASE_MESSAGING_SENDER_ID: '1234567890',
  VITE_FIREBASE_APP_ID: '1:1234567890:web:abc',
};

describe('missingFirebaseEnv', () => {
  it('names every variable the config object reads, not just the two the runtime checks', () => {
    // isFirebaseConfigured only tests apiKey and projectId, so a build missing
    // just the appId would pass that check and still break at sign-in.
    expect(missingFirebaseEnv({})).toEqual(Object.keys(COMPLETE));
  });

  it('passes a fully populated environment', () => {
    expect(missingFirebaseEnv(COMPLETE)).toEqual([]);
  });

  it('counts a variable that exists but is blank as missing', () => {
    // Adding the key in a hosting dashboard and leaving the value empty is the
    // likeliest way to half-fix this, and it inlines as '' — falsy, so the app
    // degrades exactly as if the key were absent.
    expect(missingFirebaseEnv({ ...COMPLETE, VITE_FIREBASE_API_KEY: '' })).toEqual([
      'VITE_FIREBASE_API_KEY',
    ]);
  });

  it('counts a whitespace-only value as missing', () => {
    expect(missingFirebaseEnv({ ...COMPLETE, VITE_FIREBASE_APP_ID: '   ' })).toEqual([
      'VITE_FIREBASE_APP_ID',
    ]);
  });
});

describe('assertFirebaseEnv', () => {
  it('throws naming each missing variable, so the build log says what to set', () => {
    let thrown: Error | null = null;
    try {
      assertFirebaseEnv({ VITE_FIREBASE_API_KEY: 'AIzaSyExample' });
    } catch (e) {
      thrown = e as Error;
    }
    expect(thrown).not.toBeNull();
    expect(thrown!.message).toContain('VITE_FIREBASE_PROJECT_ID');
    expect(thrown!.message).toContain('VITE_FIREBASE_APP_ID');
    expect(thrown!.message).not.toContain('VITE_FIREBASE_API_KEY:');
  });

  it('says where to set them, since the fix is in the host and not the repo', () => {
    expect(() => assertFirebaseEnv({})).toThrow(/environment variables/i);
  });

  it('is silent when the environment is complete', () => {
    expect(() => assertFirebaseEnv(COMPLETE)).not.toThrow();
  });

  it('lets a deliberate prototype build through when the escape hatch is set', () => {
    // The localStorage-only mode is a supported way to run keja-hunt; the guard
    // must be refusable on purpose, or someone will delete it instead.
    expect(() => assertFirebaseEnv({}, { allowUnconfigured: true })).not.toThrow();
  });
});
