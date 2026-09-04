/**
 * The error map is the only thing standing between a Firebase error code and
 * what a house hunter reads in a toast. These are cheap to get wrong — a code
 * added to the SDK, a typo in a key — and the failure is invisible until
 * someone hits that exact case.
 */
import { describe, it, expect } from 'vitest';
import { friendlyError, isPermissionDenied } from '../src/services/firebase/errors';

describe('friendlyError', () => {
  it('explains a provider that is not switched on, rather than showing the code', () => {
    const msg = friendlyError({ code: 'auth/operation-not-allowed' });
    expect(msg).toMatch(/email sign-in is not enabled/i);
    expect(msg).not.toMatch(/auth\//);
  });

  it('explains an unauthorised domain', () => {
    expect(friendlyError({ code: 'auth/unauthorized-domain' })).toMatch(/authorised domains/i);
  });

  it('tells a Kenyan user the phone format when the number is rejected', () => {
    expect(friendlyError({ code: 'auth/invalid-phone-number' })).toMatch(/0712 345 678/);
  });

  it('tells the user to wait when SMS quota is exhausted, not to use a method that no longer exists', () => {
    const msg = friendlyError({ code: 'auth/quota-exceeded' });
    expect(msg).toMatch(/try again/i);
    expect(msg).not.toMatch(/Google/i);
  });

  it('handles a bare Firestore code with no service prefix', () => {
    expect(friendlyError({ code: 'permission-denied' })).toMatch(/do not have permission/i);
  });

  it('shows the raw code for an unknown error, so it can be acted on', () => {
    const msg = friendlyError({ code: 'auth/some-future-code' }, 'Custom fallback.');
    expect(msg).toContain('Custom fallback.');
    expect(msg).toContain('auth/some-future-code');
  });

  it('omits the parenthetical when there is no code at all', () => {
    expect(friendlyError(undefined, 'Plain fallback.')).toBe('Plain fallback.');
  });

  it('handles a non-error value without throwing', () => {
    expect(friendlyError(undefined)).toMatch(/went wrong/i);
    expect(friendlyError('a string')).toMatch(/went wrong/i);
  });
});

describe('friendlyError: email and password', () => {
  it('tells somebody the address is taken, and where to go instead', () => {
    const msg = friendlyError({ code: 'auth/email-already-in-use' });
    expect(msg).toMatch(/already has an account/i);
    expect(msg).toMatch(/log in/i);
  });

  it('names the length when the password is too short', () => {
    expect(friendlyError({ code: 'auth/weak-password' })).toMatch(/8 characters/);
  });

  it('rejects a malformed address without showing the code', () => {
    const msg = friendlyError({ code: 'auth/invalid-email' });
    expect(msg).toMatch(/email address/i);
    expect(msg).not.toMatch(/auth\//);
  });

  /*
   * The three codes below are the same event as far as a user is concerned and
   * must stay indistinguishable: separate messages would tell an attacker
   * which addresses have accounts. Recent Firebase projects collapse the first
   * two into invalid-credential anyway, so mapping all three keeps the message
   * stable whether or not email-enumeration protection is on.
   */
  it.each([
    'auth/user-not-found',
    'auth/wrong-password',
    'auth/invalid-credential',
  ])('gives %s the same message, so it cannot be used to enumerate accounts', (code) => {
    expect(friendlyError({ code })).toBe('Email or password is incorrect.');
  });

  it('no longer claims SMS is unavailable — there is no SMS', () => {
    const msg = friendlyError({ code: 'auth/billing-not-enabled' });
    expect(msg).not.toMatch(/SMS/i);
    expect(msg).toMatch(/auth\/billing-not-enabled/);
  });
});

describe('isPermissionDenied', () => {
  it('is true only for a rules rejection', () => {
    expect(isPermissionDenied({ code: 'permission-denied' })).toBe(true);
    expect(isPermissionDenied({ code: 'unavailable' })).toBe(false);
    expect(isPermissionDenied(null)).toBe(false);
  });
});
