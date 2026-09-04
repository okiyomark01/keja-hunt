/**
 * The two pure helpers guarding the email/password door.
 *
 * Neither talks to Firebase, and both are the kind of thing that looks
 * obviously correct and is not: an address that differs only in case would
 * otherwise become a second account its owner cannot see.
 */
import { describe, it, expect } from 'vitest';
import {
  normalizeEmail, validatePassword, MIN_PASSWORD_LENGTH,
} from '../src/services/firebase/auth';

describe('normalizeEmail', () => {
  it('lowercases, so Mark@Example.com and mark@example.com are one account', () => {
    expect(normalizeEmail('Mark@Example.com')).toBe('mark@example.com');
  });

  it('trims the whitespace a phone keyboard adds after autocomplete', () => {
    expect(normalizeEmail('  mark@example.com ')).toBe('mark@example.com');
  });

  it('leaves an already-clean address alone', () => {
    expect(normalizeEmail('mark@example.com')).toBe('mark@example.com');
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
