/**
 * The pure helpers guarding the phone/password door.
 *
 * None of them talk to Firebase, and phoneToLoginEmail is the kind of thing
 * that looks obviously correct and is not: it is half of every account's key,
 * so a number that produced two different addresses on two screens would be
 * two accounts its owner cannot tell apart.
 */
import { describe, it, expect } from 'vitest';
import {
  phoneToLoginEmail, loginEmailToPhone, validatePassword, MIN_PASSWORD_LENGTH,
} from '../src/services/firebase/auth';

describe('phoneToLoginEmail', () => {
  it('derives the account address from an E164 number', () => {
    expect(phoneToLoginEmail('+254712345678')).toBe('254712345678@users.keja-hunt.app');
  });

  it('gives the same address for every form of the same number', () => {
    const canonical = phoneToLoginEmail('+254712345678');
    for (const written of ['0712345678', '254712345678', '+254 712 345 678', '0712 345 678']) {
      expect(phoneToLoginEmail(written)).toBe(canonical);
    }
  });

  it('drops the plus, which is not legal in the local part of an address', () => {
    expect(phoneToLoginEmail('0712345678')).not.toMatch(/\+/);
  });

  it('refuses a half-typed number rather than minting an address for it', () => {
    expect(phoneToLoginEmail('071234')).toBeNull();
    expect(phoneToLoginEmail('')).toBeNull();
    // 2xx is not a Kenyan mobile prefix; toE164 is what rejects it.
    expect(phoneToLoginEmail('0212345678')).toBeNull();
  });
});

describe('loginEmailToPhone', () => {
  it('reads the number back out, so the completion form can show it', () => {
    expect(loginEmailToPhone('254712345678@users.keja-hunt.app')).toBe('+254712345678');
  });

  it('round-trips every accepted way of writing a number', () => {
    const email = phoneToLoginEmail('0712345678');
    expect(loginEmailToPhone(email)).toBe('+254712345678');
  });

  it('returns null for a real address, which is never a sign-in address', () => {
    expect(loginEmailToPhone('mark@example.com')).toBeNull();
  });

  it('returns null when there is no address at all', () => {
    expect(loginEmailToPhone(null)).toBeNull();
    expect(loginEmailToPhone(undefined)).toBeNull();
  });
});

describe('validatePassword', () => {
  it('accepts a password at the minimum length', () => {
    expect(validatePassword('a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull();
  });

  it('rejects one character short, and says the number', () => {
    const msg = validatePassword('a'.repeat(MIN_PASSWORD_LENGTH - 1));
    expect(msg).toMatch(new RegExp(String(MIN_PASSWORD_LENGTH)));
  });

  it('rejects an empty password with its own message rather than a length complaint', () => {
    expect(validatePassword('')).toMatch(/enter a password/i);
  });

  it('holds the floor at 8 — Firebase accepts 6, this app does not', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(8);
  });
});
