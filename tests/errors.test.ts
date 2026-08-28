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
    expect(msg).toMatch(/not enabled/i);
    expect(msg).not.toMatch(/auth\//);
  });

  it('tells the operator about SMS region policy, not to "use your phone" — the phone IS what failed', () => {
    const msg = friendlyError({
      code: 'auth/operation-not-allowed',
      message: 'Firebase: SMS unable to be sent until this region enabled by the app developer.',
    });
    expect(msg).toMatch(/SMS region policy/i);
    expect(msg).not.toMatch(/use your phone number instead/i);
  });

  it('still reports a genuinely disabled provider for the same code', () => {
    expect(friendlyError({ code: 'auth/operation-not-allowed', message: 'CONFIGURATION_NOT_FOUND' }))
      .toMatch(/Phone sign-in is not enabled/i);
  });

  it('explains a failed security check rather than showing the raw code', () => {
    expect(friendlyError({ code: 'auth/invalid-app-credential' })).toMatch(/security check/i);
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

describe('isPermissionDenied', () => {
  it('is true only for a rules rejection', () => {
    expect(isPermissionDenied({ code: 'permission-denied' })).toBe(true);
    expect(isPermissionDenied({ code: 'unavailable' })).toBe(false);
    expect(isPermissionDenied(null)).toBe(false);
  });
});
