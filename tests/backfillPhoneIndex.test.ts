/**
 * The plan a phoneIndex backfill would carry out.
 *
 * Every account that existed before phoneIndex did has no entry, and the login
 * screen now refuses any number it cannot find — so until this runs, every
 * current user is told they are not registered. That makes the decision of
 * what to write worth testing away from the network, which is why the planning
 * is a pure function and the script around it only does I/O.
 */
import { describe, it, expect } from 'vitest';
import { planPhoneIndexBackfill } from '../scripts/phoneIndexPlan';

const user = (uid: string, phone: string | null, createdAt?: Date) => ({ uid, phone, createdAt });

describe('planPhoneIndexBackfill', () => {
  it('claims a number for an account that has none', () => {
    const plan = planPhoneIndexBackfill([user('uid-a', '+254712345678')], new Set());
    expect(plan.writes).toEqual([{ phone: '+254712345678', uid: 'uid-a' }]);
  });

  it('leaves an account that is already indexed alone, so a re-run writes nothing', () => {
    const plan = planPhoneIndexBackfill(
      [user('uid-a', '+254712345678')],
      new Set(['+254712345678'])
    );
    expect(plan.writes).toEqual([]);
  });

  it('skips a profile with no phone rather than writing an entry keyed on nothing', () => {
    const plan = planPhoneIndexBackfill([user('uid-a', null)], new Set());
    expect(plan.writes).toEqual([]);
    expect(plan.skipped).toEqual([{ uid: 'uid-a', reason: 'no phone number' }]);
  });

  it('reports two accounts sharing a number instead of letting the last one win', () => {
    // Reachable in this project's data: deleting a Firebase test number
    // removes its auth account but leaves the profile behind, and signing up
    // again mints a second profile on the same number.
    const plan = planPhoneIndexBackfill(
      [
        user('uid-new', '+254712345678', new Date('2026-08-30')),
        user('uid-original', '+254712345678', new Date('2026-08-01')),
      ],
      new Set()
    );

    expect(plan.conflicts).toEqual([
      { phone: '+254712345678', uids: ['uid-original', 'uid-new'], chosen: 'uid-original' },
    ]);
  });

  it('gives a contested number to the account that had it first', () => {
    const plan = planPhoneIndexBackfill(
      [
        user('uid-new', '+254712345678', new Date('2026-08-30')),
        user('uid-original', '+254712345678', new Date('2026-08-01')),
      ],
      new Set()
    );

    expect(plan.writes).toEqual([{ phone: '+254712345678', uid: 'uid-original' }]);
  });

  it('plans one write per number across a mixed set', () => {
    const plan = planPhoneIndexBackfill(
      [
        user('uid-a', '+254712345678'),
        user('uid-b', '+254733111222'),
        user('uid-c', null),
        user('uid-d', '+254700000000'),
      ],
      new Set(['+254700000000'])
    );

    expect(plan.writes).toEqual([
      { phone: '+254712345678', uid: 'uid-a' },
      { phone: '+254733111222', uid: 'uid-b' },
    ]);
    expect(plan.skipped).toEqual([{ uid: 'uid-c', reason: 'no phone number' }]);
    expect(plan.conflicts).toEqual([]);
  });
});
