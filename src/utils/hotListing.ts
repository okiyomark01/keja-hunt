import { Property } from '../types';

/** What a caretaker pays for one hot run. */
export const HOT_FEE_KSH = 2_000;

/** How long an approved slot runs before it lapses on its own. */
export const HOT_DURATION_DAYS = 30;

/**
 * A listing is only promoted while its paid slot is still running.
 *
 * `hot` alone is not enough: the flag stays on the record after the run ends
 * so the caretaker can see it lapsed, and nothing sweeps the data. Every
 * surface that shows a HOT badge, a hot deal or a match alert must go through
 * here, or they will disagree about the same listing.
 */
export const isHotActive = (property: Property, now: Date = new Date()): boolean => {
  if (!property.hot) return false;
  if (!property.hotUntil) return false;
  return new Date(property.hotUntil).getTime() > now.getTime();
};

/** The moment a slot approved right now would lapse. */
export const hotExpiryFrom = (start: Date = new Date()): string => {
  const end = new Date(start);
  end.setDate(end.getDate() + HOT_DURATION_DAYS);
  return end.toISOString();
};

/**
 * Where a newly approved run should end, given whatever is already running.
 *
 * A renewal stacks on top of the remaining days rather than restarting from
 * today — a caretaker who renews with a week left has paid for that week and
 * must not lose it by renewing early.
 */
export const nextHotExpiry = (currentUntil?: string, now: Date = new Date()): string => {
  const remaining = currentUntil ? new Date(currentUntil) : null;
  const startsFrom = remaining && remaining.getTime() > now.getTime() ? remaining : now;
  return hotExpiryFrom(startsFrom);
};

/** 'Expires in 9 days' / 'Expires today' / 'Expired'. */
export const hotExpiryLabel = (hotUntil?: string, now: Date = new Date()): string => {
  if (!hotUntil) return 'No hot slot';
  const msLeft = new Date(hotUntil).getTime() - now.getTime();
  if (msLeft <= 0) return 'Expired';
  const days = Math.ceil(msLeft / 86_400_000);
  if (days === 1) return 'Expires today';
  return `Expires in ${days} days`;
};

/**
 * Hot listings first, everything else in the order it came in.
 *
 * A stable sort keeps the caller's own ordering inside each group, so this can
 * be laid over a price or newest sort without scrambling it. It is what a
 * caretaker pays for: the top of the page, for as long as the slot runs.
 */
export const hotFirst = <T extends Property>(properties: T[], now: Date = new Date()): T[] =>
  properties
    .map((property, index) => ({ property, index }))
    .sort((a, b) => {
      const aHot = isHotActive(a.property, now) ? 1 : 0;
      const bHot = isHotActive(b.property, now) ? 1 : 0;
      return bHot - aHot || a.index - b.index;
    })
    .map(entry => entry.property);
