/**
 * Data-invariant checks for the location and house-type seed catalogues.
 * Run: npx tsx scripts/checkTaxonomy.ts
 */
import { DEFAULT_LOCATIONS } from '../src/data/nairobiLocations';
import { DEFAULT_HOUSE_TYPES } from '../src/data/houseTypes';
import { ZONE_ORDER } from '../src/types';

let failures = 0;
const check = (label: string, ok: boolean, detail?: string) => {
  if (!ok) {
    failures++;
    console.error(`FAIL: ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    console.log(`ok: ${label}`);
  }
};

const dupes = (values: string[]) => {
  const seen = new Set<string>();
  const found = new Set<string>();
  values.forEach(v => (seen.has(v) ? found.add(v) : seen.add(v)));
  return [...found];
};

check(`at least 130 locations (have ${DEFAULT_LOCATIONS.length})`, DEFAULT_LOCATIONS.length >= 130);

const ids = DEFAULT_LOCATIONS.map(l => l.id);
check('location ids unique', dupes(ids).length === 0, dupes(ids).join(', '));

const names = DEFAULT_LOCATIONS.map(l => l.name.toLowerCase());
check('location names unique', dupes(names).length === 0, dupes(names).join(', '));

const LEGACY = ['westlands', 'kilimani', 'karen', 'ruaka', 'ruiru', 'south_b', 'south_c', 'kasarani', 'ngong', 'kitengela'];
const missingLegacy = LEGACY.filter(id => !ids.includes(id));
check('legacy ids preserved', missingLegacy.length === 0, missingLegacy.join(', '));

const emptyZones = ZONE_ORDER.filter(z => !DEFAULT_LOCATIONS.some(l => l.zone === z));
check('every zone is populated', emptyZones.length === 0, emptyZones.join(', '));

const badCoords = DEFAULT_LOCATIONS.filter(l =>
  !(l.coordinates.lat > -5 && l.coordinates.lat < 5 &&
    l.coordinates.lng > 33 && l.coordinates.lng < 42));
check('coordinates inside Kenya', badCoords.length === 0, badCoords.map(l => l.name).join(', '));

const badCounty = DEFAULT_LOCATIONS.filter(l => !l.county.trim());
check('every location has a county', badCounty.length === 0, badCounty.map(l => l.name).join(', '));

const typeIds = DEFAULT_HOUSE_TYPES.map(t => t.id);
check('house type ids unique', dupes(typeIds).length === 0, dupes(typeIds).join(', '));

const orders = DEFAULT_HOUSE_TYPES.map(t => t.order).sort((a, b) => a - b);
check('house type order is 0..n-1', orders.every((o, i) => o === i), orders.join(', '));

console.log(`\n${DEFAULT_LOCATIONS.length} locations across ${ZONE_ORDER.length} zones, ${DEFAULT_HOUSE_TYPES.length} house types`);

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('all taxonomy checks passed');
