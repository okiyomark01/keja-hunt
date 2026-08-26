/**
 * One ordering for every list a searcher reads, so an area sits in the same
 * place whichever dropdown, chip row or browse page they reach it from.
 */

/** Areas read A–Z. Nothing is promoted ahead of the alphabet. */
export const byName = <T extends { name: string }>(list: T[]): T[] =>
  [...list].sort((a, b) => a.name.localeCompare(b.name));

/**
 * House types read smallest-first rather than alphabetically, because size is
 * what a renter is actually scanning for. Anything an admin adds later is not
 * in this list, so it falls to the end in name order.
 */
export const HOUSE_TYPE_SIZE_ORDER = [
  'Bedsitter',
  'Studio',
  'One Bedroom',
  'Two Bedroom',
  'Three Bedroom',
  'Maisonette',
  'Villa',
  'Apartment',
];

const sizeIndex = (name: string) => {
  const index = HOUSE_TYPE_SIZE_ORDER.indexOf(name);
  return index === -1 ? HOUSE_TYPE_SIZE_ORDER.length : index;
};

export const bySize = <T extends { name: string }>(list: T[]): T[] =>
  [...list].sort(
    (a, b) => sizeIndex(a.name) - sizeIndex(b.name) || a.name.localeCompare(b.name)
  );
