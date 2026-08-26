# Nairobi Locations & House Types Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 10 hardcoded Nairobi areas and 8 hardcoded house types with a ~140-entry zone-grouped catalogue and 8 seeded house types, all fully editable by an admin and persisted across reloads.

**Architecture:** Two new seed-data modules feed two new `AppContext` state slices, each hydrated from and written back to `localStorage` exactly the way the existing `siteContent` CMS slice works. Public pages read the slices instead of module-level consts. A new admin tab renders two focused CRUD managers. Listing counts stop being hand-entered numbers and become a `useMemo` over `properties`.

**Tech Stack:** React 19, TypeScript 5.8, Vite 6, Tailwind 4, `motion`, `lucide-react`. No backend, no test runner — `tsx` (already a devDependency) runs the data-invariant checks; `tsc --noEmit` and `vite build` gate the UI.

## Global Constraints

- **No new dependencies.** Everything ships with what `package.json` already has.
- **Persistence keys are exactly** `keja-hunt_locations` and `keja-hunt_house_types`. The existing `keja-hunt_site_content` key is untouched.
- **The 10 original location ids must survive verbatim:** `westlands`, `kilimani`, `karen`, `ruaka`, `ruiru`, `south_b`, `south_c`, `kasarani`, `ngong`, `kitengela`. Existing property records and saved filter state resolve through them.
- **`LocationArea.count` is deleted.** Any code reading `loc.count` must move to `locationCounts[loc.id]`.
- **Stored arrays replace defaults wholesale**, never merge — an admin's deletion must survive a reload.
- **Styling matches the existing dark admin panel:** `bg-slate-900`, `border-slate-800`, `rounded-3xl`, emerald accents, `text-xs` type scale.
- **All `localStorage` access is wrapped in `try/catch`** that `console.error`s, matching `updateSiteContent` at `src/context/AppContext.tsx:114`.

## File Structure

| File | Responsibility |
|---|---|
| `src/types/index.ts` *(modify)* | `LocationZoneId`, `ZONE_LABELS`, reshaped `LocationArea`, new `HouseTypeDef`, widened `HouseType` |
| `src/data/nairobiLocations.ts` *(create)* | `DEFAULT_LOCATIONS` — ~140 seed entries, compact tuple form |
| `src/data/houseTypes.ts` *(create)* | `DEFAULT_HOUSE_TYPES` — 8 seed entries |
| `src/data/mockData.ts` *(modify)* | Delete inline `LOCATIONS`; re-export for back-compat |
| `src/context/AppContext.tsx` *(modify)* | Two persisted slices + CRUD + `locationCounts` memo |
| `src/components/views/LocationsPage.tsx` *(modify)* | Zone-grouped, searchable, derived counts |
| `src/components/views/LandingPage.tsx` *(modify)* | Zone-segmented chip rows + context dropdowns |
| `src/components/views/HouseTypesPage.tsx` *(modify)* | Context-driven |
| `src/components/admin/LocationsManager.tsx` *(create)* | Location CRUD panel |
| `src/components/admin/HouseTypesManager.tsx` *(create)* | House-type CRUD panel |
| `src/components/views/AdminDashboard.tsx` *(modify)* | `taxonomy` tab |
| `src/components/common/{AddBuilding,EditBuilding}Modal.tsx`, `UnitInventoryManager.tsx`, `UnitUploadModal.tsx` *(modify)* | Drop the four duplicated `HOUSE_TYPES_OPTIONS` arrays |
| `scripts/checkTaxonomy.ts` *(create)* | Data-invariant assertions, run via `npx tsx` |

---

### Task 0: Initialize git so the work is committable

**Files:**
- Create: `.gitignore` entries (verify `node_modules`, `dist` already present)

- [ ] **Step 1: Confirm there is no repo**

Run: `cd /home/musumba/Desktop/websites/keja-hunt && git rev-parse --is-inside-work-tree`
Expected: FAIL — `fatal: not a git repository`

- [ ] **Step 2: Check .gitignore already excludes build output**

Run: `cat .gitignore`
Expected: contains `node_modules` and `dist`. If either is missing, append it.

- [ ] **Step 3: Initialize and make the baseline commit**

```bash
cd /home/musumba/Desktop/websites/keja-hunt
git init
git add -A
git commit -m "chore: baseline before locations and house types work"
```

- [ ] **Step 4: Verify the tree is clean**

Run: `git status --porcelain`
Expected: empty output

---

### Task 1: Reshape the types

**Files:**
- Modify: `src/types/index.ts:3-21`

**Interfaces:**
- Consumes: nothing
- Produces: `LocationZoneId`, `ZONE_LABELS: Record<LocationZoneId, string>`, `ZONE_ORDER: LocationZoneId[]`, `LocationArea`, `HouseTypeDef`, `HouseType = string`

- [ ] **Step 1: Replace the `HouseType` union and `LocationArea` interface**

Replace `src/types/index.ts` lines 3–21 with:

```ts
/**
 * Widened from a fixed union to `string` so an admin can add house types at
 * runtime. The seeded set lives in src/data/houseTypes.ts.
 */
export type HouseType = string;

export type LocationZoneId =
  | 'westlands'
  | 'kilimani'
  | 'central'
  | 'karen'
  | 'south'
  | 'eastlands'
  | 'embakasi'
  | 'kasarani'
  | 'ruaraka'
  | 'dagoretti'
  | 'satellite';

/** Display order of zones everywhere they are listed. */
export const ZONE_ORDER: LocationZoneId[] = [
  'westlands', 'kilimani', 'central', 'karen', 'south', 'eastlands',
  'embakasi', 'kasarani', 'ruaraka', 'dagoretti', 'satellite'
];

export const ZONE_LABELS: Record<LocationZoneId, string> = {
  westlands: 'Westlands & Parklands',
  kilimani: 'Kilimani & Kileleshwa',
  central: 'Central & CBD',
  karen: 'Karen & Langata',
  south: 'South',
  eastlands: 'Eastlands',
  embakasi: 'Embakasi & Airport',
  kasarani: 'Kasarani & Roysambu',
  ruaraka: 'Ruaraka & Thika Road',
  dagoretti: 'Dagoretti & Ngong Road',
  satellite: 'Satellite Towns'
};

export interface LocationArea {
  id: string;
  name: string;
  county: string;
  zone: LocationZoneId;
  /** Optional — LocationsPage renders a lettered tile when absent. */
  image?: string;
  /** Sorts first within its zone and shows a gold star. */
  popular?: boolean;
  /** Defaults to true. False hides it from public UI but keeps it in admin. */
  active?: boolean;
  coordinates: { lat: number; lng: number };
}

export interface HouseTypeDef {
  id: string;
  name: string;
  /** Emoji. */
  icon: string;
  image?: string;
  order: number;
  active?: boolean;
}
```

- [ ] **Step 2: Run the type checker to see the expected breakage**

Run: `npm run lint`
Expected: FAIL. Errors point at `src/data/mockData.ts` (the `LOCATIONS` entries now carry an unknown `count` and lack `zone`) and `src/components/views/LocationsPage.tsx:62` (`loc.count`). These are fixed in Tasks 2 and 5.

- [ ] **Step 3: Commit**

```bash
git add src/types/index.ts
git commit -m "feat(types): add zones, HouseTypeDef, widen HouseType to string"
```

---

### Task 2: Seed the Nairobi location catalogue

**Files:**
- Create: `src/data/nairobiLocations.ts`
- Create: `scripts/checkTaxonomy.ts`
- Modify: `src/data/mockData.ts:1-93` (delete the inline `LOCATIONS` array, re-export instead)

**Interfaces:**
- Consumes: `LocationArea`, `LocationZoneId` from Task 1
- Produces: `DEFAULT_LOCATIONS: LocationArea[]`

- [ ] **Step 1: Write the failing invariant check**

Create `scripts/checkTaxonomy.ts`:

```ts
import { DEFAULT_LOCATIONS } from '../src/data/nairobiLocations';
import { DEFAULT_HOUSE_TYPES } from '../src/data/houseTypes';
import { ZONE_ORDER } from '../src/types';

let failures = 0;
const check = (label: string, ok: boolean) => {
  if (!ok) { failures++; console.error(`FAIL: ${label}`); }
  else console.log(`ok: ${label}`);
};

check('at least 130 locations', DEFAULT_LOCATIONS.length >= 130);

const ids = DEFAULT_LOCATIONS.map(l => l.id);
check('location ids unique', new Set(ids).size === ids.length);

const names = DEFAULT_LOCATIONS.map(l => l.name.toLowerCase());
check('location names unique', new Set(names).size === names.length);

const LEGACY = ['westlands','kilimani','karen','ruaka','ruiru','south_b','south_c','kasarani','ngong','kitengela'];
check('legacy ids preserved', LEGACY.every(id => ids.includes(id)));

check('every zone is populated',
  ZONE_ORDER.every(z => DEFAULT_LOCATIONS.some(l => l.zone === z)));

check('coordinates inside Kenya', DEFAULT_LOCATIONS.every(l =>
  l.coordinates.lat > -5 && l.coordinates.lat < 5 &&
  l.coordinates.lng > 33 && l.coordinates.lng < 42));

check('house type ids unique',
  new Set(DEFAULT_HOUSE_TYPES.map(t => t.id)).size === DEFAULT_HOUSE_TYPES.length);
check('house type order is 0..n-1',
  DEFAULT_HOUSE_TYPES.map(t => t.order).sort((a, b) => a - b)
    .every((o, i) => o === i));

if (failures > 0) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall taxonomy checks passed');
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx tsx scripts/checkTaxonomy.ts`
Expected: FAIL — `Cannot find module '../src/data/nairobiLocations'`

- [ ] **Step 3: Create the seed file**

Create `src/data/nairobiLocations.ts` using a compact tuple form so ~140 entries stay one line each:

```ts
import { LocationArea, LocationZoneId } from '../types';

/** [id, name, zone, county, lat, lng, popular?] */
type Seed = [string, string, LocationZoneId, string, number, number, boolean?];

const NBI = 'Nairobi';
const KIA = 'Kiambu';
const KAJ = 'Kajiado';
const MCK = 'Machakos';

const SEEDS: Seed[] = [
  // Westlands & Parklands
  ['westlands', 'Westlands', 'westlands', NBI, -1.2676, 36.8122, true],
  ['parklands', 'Parklands', 'westlands', NBI, -1.2620, 36.8180, true],
  // ... full list continues, see the zone table in the spec
];

export const DEFAULT_LOCATIONS: LocationArea[] = SEEDS.map(
  ([id, name, zone, county, lat, lng, popular]) => ({
    id, name, zone, county,
    coordinates: { lat, lng },
    popular: popular ?? false,
    active: true
  })
);
```

Populate `SEEDS` with every entry from the spec's zone table. Rules while transcribing:
- Reuse the legacy id verbatim where one exists: Westlands → `westlands`, Kilimani → `kilimani`, Karen → `karen`, Ruaka → `ruaka`, Ruiru → `ruiru`, South B → `south_b`, South C → `south_c`, Kasarani → `kasarani`, Ngong Road → `ngong`, Kitengela → `kitengela`.
- Every other id is the lowercased name with non-alphanumerics collapsed to `_` (`Githurai 44` → `githurai_44`, `Umoja I` → `umoja_i`).
- Mark `popular: true` on exactly the 10 legacy areas plus Lavington, Kileleshwa, Langata, Donholm, Buruburu, Embakasi, Roysambu, Syokimau — 18 total.
- `county` is `NBI` for everything except the `satellite` zone and Ruaka/Ruiru, which use `KIA`, `KAJ` (Kitengela, Ongata Rongai, Ngong Town) or `MCK` (Syokimau, Athi River, Mlolongo, Katani).
- No `image` — the lettered fallback tile from Task 5 covers it. Keep the four original Unsplash URLs only on Westlands, Kilimani, Karen and Ruaka so those keep their photos.

- [ ] **Step 4: Delete the inline array from mockData and re-export**

In `src/data/mockData.ts`, delete lines 3–93 (the whole `LOCATIONS` array literal) and drop `LocationArea` from the line-1 type import. Add immediately after the remaining imports:

```ts
import { DEFAULT_LOCATIONS } from './nairobiLocations';

/** @deprecated Read `locations` from AppContext — this is the unedited seed. */
export const LOCATIONS = DEFAULT_LOCATIONS;
```

- [ ] **Step 5: Run the check to verify location assertions pass**

Run: `npx tsx scripts/checkTaxonomy.ts`
Expected: still FAIL on `Cannot find module '../src/data/houseTypes'` (Task 3), but every `ok: ...` line for locations prints first. If any location line says FAIL, fix the seed before continuing.

- [ ] **Step 6: Commit**

```bash
git add src/data/nairobiLocations.ts src/data/mockData.ts scripts/checkTaxonomy.ts
git commit -m "feat(data): seed ~140 Nairobi estates across 11 zones"
```

---

### Task 3: Seed the house types

**Files:**
- Create: `src/data/houseTypes.ts`

**Interfaces:**
- Consumes: `HouseTypeDef` from Task 1
- Produces: `DEFAULT_HOUSE_TYPES: HouseTypeDef[]`

- [ ] **Step 1: Create the seed file**

Values are lifted verbatim from the array currently at `src/components/views/HouseTypesPage.tsx:6-15`, minus its invented `count`:

```ts
import { HouseTypeDef } from '../types';

export const DEFAULT_HOUSE_TYPES: HouseTypeDef[] = [
  { id: 'studio', name: 'Studio', icon: '🛏️', order: 0, active: true, image: 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80' },
  { id: 'bedsitter', name: 'Bedsitter', icon: '🏠', order: 1, active: true, image: 'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=600&q=80' },
  { id: 'one_bedroom', name: 'One Bedroom', icon: '🔑', order: 2, active: true, image: 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=600&q=80' },
  { id: 'two_bedroom', name: 'Two Bedroom', icon: '🛋️', order: 3, active: true, image: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=600&q=80' },
  { id: 'three_bedroom', name: 'Three Bedroom', icon: '✨', order: 4, active: true, image: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=600&q=80' },
  { id: 'maisonette', name: 'Maisonette', icon: '🏡', order: 5, active: true, image: 'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=600&q=80' },
  { id: 'villa', name: 'Villa', icon: '🏰', order: 6, active: true, image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=600&q=80' },
  { id: 'apartment', name: 'Apartment', icon: '🏢', order: 7, active: true, image: 'https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=600&q=80' }
];
```

- [ ] **Step 2: Run the full invariant check**

Run: `npx tsx scripts/checkTaxonomy.ts`
Expected: PASS — `all taxonomy checks passed`, exit code 0

- [ ] **Step 3: Commit**

```bash
git add src/data/houseTypes.ts
git commit -m "feat(data): seed house type definitions"
```

---

### Task 4: Persisted context slices

**Files:**
- Modify: `src/context/AppContext.tsx` — interface block at lines 19-82, state at 86-133, provider value at 311-353

**Interfaces:**
- Consumes: `DEFAULT_LOCATIONS`, `DEFAULT_HOUSE_TYPES`, `LocationArea`, `HouseTypeDef`
- Produces, on the `useApp()` return value:
  - `locations: LocationArea[]`
  - `addLocation(loc: LocationArea): void`
  - `updateLocation(id: string, patch: Partial<LocationArea>): void`
  - `deleteLocation(id: string): void`
  - `resetLocations(): void`
  - `houseTypes: HouseTypeDef[]`
  - `addHouseType(t: HouseTypeDef): void`
  - `updateHouseType(id: string, patch: Partial<HouseTypeDef>): void`
  - `deleteHouseType(id: string): void`
  - `resetHouseTypes(): void`
  - `locationCounts: Record<string, number>`

- [ ] **Step 1: Add the imports**

At `src/context/AppContext.tsx:1`, add `useMemo` to the React import. At line 2 add `LocationArea, HouseTypeDef` to the types import. After line 4 add:

```ts
import { DEFAULT_LOCATIONS } from '../data/nairobiLocations';
import { DEFAULT_HOUSE_TYPES } from '../data/houseTypes';
```

- [ ] **Step 2: Add a generic persisted-list helper above `AppContext`**

Insert immediately before `const AppContext = createContext...` (line 84):

```ts
const LOCATIONS_KEY = 'keja-hunt_locations';
const HOUSE_TYPES_KEY = 'keja-hunt_house_types';

/**
 * Stored value replaces the defaults wholesale rather than merging, so an
 * admin deleting a seeded entry does not get it back on the next reload.
 */
function loadList<T>(key: string, fallback: T[]): T[] {
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch (e) {
    console.error(`Failed to parse ${key} from localStorage:`, e);
  }
  return fallback;
}

function saveList<T>(key: string, value: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error(`Failed to save ${key} to localStorage:`, e);
  }
}
```

- [ ] **Step 3: Add the state and CRUD operations**

Insert after the `resetSiteContent` definition (after line 133):

```ts
const [locations, setLocations] = useState<LocationArea[]>(
  () => loadList(LOCATIONS_KEY, DEFAULT_LOCATIONS)
);
const [houseTypes, setHouseTypes] = useState<HouseTypeDef[]>(
  () => loadList(HOUSE_TYPES_KEY, DEFAULT_HOUSE_TYPES)
);

const persistLocations = (next: LocationArea[]) => {
  setLocations(next);
  saveList(LOCATIONS_KEY, next);
};

const addLocation = (loc: LocationArea) => persistLocations([...locations, loc]);

const updateLocation = (id: string, patch: Partial<LocationArea>) =>
  persistLocations(locations.map(l => (l.id === id ? { ...l, ...patch } : l)));

const deleteLocation = (id: string) =>
  persistLocations(locations.filter(l => l.id !== id));

const resetLocations = () => {
  setLocations(DEFAULT_LOCATIONS);
  try { localStorage.removeItem(LOCATIONS_KEY); }
  catch (e) { console.error('Failed to reset locations:', e); }
};

const persistHouseTypes = (next: HouseTypeDef[]) => {
  setHouseTypes(next);
  saveList(HOUSE_TYPES_KEY, next);
};

const addHouseType = (t: HouseTypeDef) => persistHouseTypes([...houseTypes, t]);

const updateHouseType = (id: string, patch: Partial<HouseTypeDef>) =>
  persistHouseTypes(houseTypes.map(t => (t.id === id ? { ...t, ...patch } : t)));

const deleteHouseType = (id: string) =>
  persistHouseTypes(houseTypes.filter(t => t.id !== id));

const resetHouseTypes = () => {
  setHouseTypes(DEFAULT_HOUSE_TYPES);
  try { localStorage.removeItem(HOUSE_TYPES_KEY); }
  catch (e) { console.error('Failed to reset house types:', e); }
};

/** Listing counts are derived, never stored — no invented numbers to drift. */
const locationCounts = useMemo(() => {
  const byName = new Map<string, string>();
  locations.forEach(l => byName.set(l.name.trim().toLowerCase(), l.id));

  const counts: Record<string, number> = {};
  locations.forEach(l => { counts[l.id] = 0; });

  properties.forEach(p => {
    const id = byName.get((p.location?.area || '').trim().toLowerCase());
    if (id) counts[id] = (counts[id] || 0) + 1;
  });
  return counts;
}, [locations, properties]);
```

- [ ] **Step 4: Extend the context interface and the provider value**

Add the eleven entries from the **Produces** block above to the `AppContextType` interface (after line 70, next to `resetSiteContent`), then add the same eleven names to the object passed to `AppContext.Provider` (after `resetSiteContent` at line 352).

- [ ] **Step 5: Type-check**

Run: `npm run lint`
Expected: the two errors from Task 1 Step 2 remain (`LocationsPage.tsx` still reads `loc.count`), but **no new errors** in `AppContext.tsx`.

- [ ] **Step 6: Commit**

```bash
git add src/context/AppContext.tsx
git commit -m "feat(context): persisted locations and house types with derived counts"
```

---

### Task 5: Rewrite LocationsPage

**Files:**
- Modify: `src/components/views/LocationsPage.tsx` (full rewrite, currently 70 lines)

**Interfaces:**
- Consumes: `locations`, `locationCounts` from Task 4; `ZONE_ORDER`, `ZONE_LABELS` from Task 1
- Produces: nothing consumed by later tasks

- [ ] **Step 1: Replace the file body**

Keep the existing `openArea` behaviour verbatim (`resetFilters()`, set `location`, navigate, scroll). Replace the import of `LOCATIONS` with context, add a `useState` search box, and group:

```tsx
const { setActivePage, setFilterState, resetFilters, locations, locationCounts } = useApp();
const [query, setQuery] = useState('');

const visible = locations.filter(l => l.active !== false);
const term = query.trim().toLowerCase();
const matched = term
  ? visible.filter(l =>
      l.name.toLowerCase().includes(term) || l.county.toLowerCase().includes(term))
  : visible;

const grouped = ZONE_ORDER
  .map(zone => ({
    zone,
    label: ZONE_LABELS[zone],
    items: matched
      .filter(l => l.zone === zone)
      .sort((a, b) => Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name))
  }))
  .filter(g => g.items.length > 0);
```

Render a search `<input>` above the groups, then one `<section>` per group: an `<h2>` with the zone label and an `items.length` pill, followed by the existing responsive grid of `motion.div` cards. Show `No areas match "<query>"` when `grouped.length === 0`.

- [ ] **Step 2: Fix the two per-card changes**

Replace the count line (was `src/components/views/LocationsPage.tsx:61-63`):

```tsx
<span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
  {locationCounts[loc.id] > 0
    ? `${locationCounts[loc.id].toLocaleString()} Houses`
    : 'No listings yet'}
</span>
```

Replace the unconditional `<img>` with a fallback tile:

```tsx
{loc.image ? (
  <img src={loc.image} alt={loc.name}
    className="w-full h-full object-cover rounded-full group-hover:scale-110 transition-transform duration-500" />
) : (
  <div className="w-full h-full rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center text-white text-xl font-extrabold">
    {loc.name.charAt(0).toUpperCase()}
  </div>
)}
```

- [ ] **Step 3: Type-check**

Run: `npm run lint`
Expected: PASS, zero errors — this clears the last of the Task 1 breakage.

- [ ] **Step 4: Build**

Run: `npm run build`
Expected: succeeds

- [ ] **Step 5: Commit**

```bash
git add src/components/views/LocationsPage.tsx
git commit -m "feat(locations): zone-grouped searchable page with derived counts"
```

---

### Task 6: Zone-segmented landing chips

**Files:**
- Modify: `src/components/views/LandingPage.tsx:40-49` (delete `houseTypesList`), `:135-138` (location dropdown), `:145-158` (type dropdown), `:176-207` (chip block)

**Interfaces:**
- Consumes: `locations`, `houseTypes` from Task 4; `ZONE_ORDER`, `ZONE_LABELS` from Task 1; `ChipScroller` (`items: {id,label}[]`, `onSelect: (label) => void`, `ariaLabel: string`), `SelectDropdown` (`options: {value,label}[]`)
- Produces: nothing consumed by later tasks

- [ ] **Step 1: Delete the local house-type array**

Remove lines 40–49 (`houseTypesList`). Pull `locations` and `houseTypes` off `useApp()` instead.

- [ ] **Step 2: Add zone grouping and the expand toggle**

```tsx
const [showAllZones, setShowAllZones] = useState(false);

const activeLocations = locations.filter(l => l.active !== false);
const activeTypes = houseTypes.filter(t => t.active !== false)
  .sort((a, b) => a.order - b.order);

const zoneRows = ZONE_ORDER
  .map(zone => ({
    zone,
    label: ZONE_LABELS[zone],
    items: activeLocations
      .filter(l => l.zone === zone)
      .sort((a, b) => Number(b.popular) - Number(a.popular) || a.name.localeCompare(b.name))
  }))
  .filter(r => r.items.length > 0);

const shownRows = showAllZones ? zoneRows : zoneRows.slice(0, 4);
```

- [ ] **Step 3: Replace the "Browse by location" block**

Replace the single `ChipScroller` at lines 176–190 with one scroller per zone plus the header link and the toggle:

```tsx
<div>
  <div className="flex items-center justify-between mb-2">
    <p className="text-xs font-medium text-slate-400">Browse by location</p>
    <button
      type="button"
      onClick={() => { setActivePage('locations'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
      className="text-xs font-bold text-emerald-400 hover:text-emerald-300"
    >
      All {activeLocations.length} areas →
    </button>
  </div>

  <div className="space-y-2.5">
    {shownRows.map(row => (
      <div key={row.zone}>
        <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
          {row.label}
        </p>
        <ChipScroller
          ariaLabel={`Browse ${row.label}`}
          items={row.items.map(loc => ({
            id: loc.id,
            label: loc.popular ? `${loc.name} ★` : loc.name
          }))}
          onSelect={(label) => {
            const name = label.replace(/ ★$/, '');
            setHeroLocation(name);
            resetFilters();
            setFilterState(prev => ({ ...prev, location: name }));
            setActivePage('property_list');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </div>
    ))}
  </div>

  {zoneRows.length > 4 && (
    <button
      type="button"
      onClick={() => setShowAllZones(v => !v)}
      className="mt-2 text-xs font-bold text-emerald-400 hover:text-emerald-300"
    >
      {showAllZones ? 'Show fewer zones' : `Show all ${zoneRows.length} zones`}
    </button>
  )}
</div>
```

The `★` is stripped before the label reaches the filter because `ChipScroller.onSelect` hands back the label, not the id, and `filterState.location` matches on the plain name.

Confirm `'locations'` is a member of the `ViewPage` union in `src/types/index.ts`; if the page id differs, use the id `App.tsx` routes the Locations page under.

- [ ] **Step 4: Point both dropdowns and the type chips at context**

Location dropdown options (was line 135):

```tsx
options={activeLocations.map((loc) => ({
  value: loc.name,
  label: `${loc.name}, ${loc.county}`,
}))}
```

Property-type dropdown options (replacing the hardcoded 8-item literal at lines 148–157):

```tsx
options={[
  { value: 'All', label: 'All House Types' },
  ...activeTypes.map(t => ({ value: t.name, label: t.name }))
]}
```

Type chips (was line 198): `items={activeTypes.map((t) => ({ id: t.id, label: t.name }))}`

- [ ] **Step 5: Type-check and build**

Run: `npm run lint && npm run build`
Expected: both PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/views/LandingPage.tsx
git commit -m "feat(landing): zone-segmented location chips covering every estate"
```

---

### Task 7: Point the five house-type consumers at context

**Files:**
- Modify: `src/components/views/HouseTypesPage.tsx:6-15` and its `.map`
- Modify: `src/components/common/AddBuildingModal.tsx:20-28`, `:474`
- Modify: `src/components/common/EditBuildingModal.tsx:10-18`, `:440`
- Modify: `src/components/common/UnitInventoryManager.tsx:9-18`
- Modify: `src/components/common/UnitUploadModal.tsx:328`

**Interfaces:**
- Consumes: `houseTypes` from Task 4
- Produces: nothing consumed by later tasks

- [ ] **Step 1: HouseTypesPage — delete the const, read context**

Delete lines 6–15. Change the destructure to `const { setActivePage, setFilterState, resetFilters, houseTypes } = useApp();` and add above the return:

```tsx
const activeTypes = houseTypes
  .filter(t => t.active !== false)
  .sort((a, b) => a.order - b.order);
```

Map over `activeTypes` instead of `HOUSE_TYPES`, key on `item.id`. The card's count line has no derived source, so replace `{item.count.toLocaleString()} Listings` with a real count computed the same way as locations:

```tsx
const { properties } = useApp();  // add to the same destructure
const typeCounts = useMemo(() => {
  const counts: Record<string, number> = {};
  properties.forEach(p => {
    const key = (p.type || '').trim().toLowerCase();
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}, [properties]);
```

then render `{(typeCounts[item.name.toLowerCase()] || 0).toLocaleString()} Listings`. Guard the image the same way LocationsPage does — `item.image ? <img …/> : <div>{item.icon}</div>`.

- [ ] **Step 2: AddBuildingModal — drop the local array**

Delete `HOUSE_TYPES_OPTIONS` at lines 20–28. Add `houseTypes` to the existing `useApp()` destructure and define, above the return:

```tsx
const typeOptions = houseTypes
  .filter(t => t.active !== false)
  .sort((a, b) => a.order - b.order)
  .map(t => t.name);
```

Change the `.map` at line 474 to iterate `typeOptions`. Line 121's fallback `inventoryList[0]?.houseType || 'One Bedroom'` becomes `inventoryList[0]?.houseType || typeOptions[0] || 'One Bedroom'`.

- [ ] **Step 3: EditBuildingModal — identical treatment**

Delete lines 10–18, add the same `typeOptions` derivation, change the `.map` at line 440. Line 63's `property.type || 'One Bedroom'` becomes `property.type || typeOptions[0] || 'One Bedroom'`.

- [ ] **Step 4: UnitInventoryManager — identical treatment**

Delete lines 9–18 and add the same `typeOptions` derivation; the component already calls `useApp()`. Replace every `HOUSE_TYPES_OPTIONS` reference with `typeOptions`.

- [ ] **Step 5: UnitUploadModal — context-driven select**

Add `houseTypes` to its `useApp()` destructure, derive `typeOptions` the same way, and render the `<option>`s at line 328 from it rather than any hardcoded list. Line 61's default `useState<HouseType>(initialUnit?.houseType || 'Two Bedroom')` becomes `initialUnit?.houseType || 'Two Bedroom'` unchanged — the seeded set still contains it.

- [ ] **Step 6: Confirm no duplicated arrays survive**

Run: `grep -rn "HOUSE_TYPES_OPTIONS\|houseTypesList\|const HOUSE_TYPES" src/`
Expected: no output

- [ ] **Step 7: Type-check and build**

Run: `npm run lint && npm run build`
Expected: both PASS

- [ ] **Step 8: Commit**

```bash
git add src/components/views/HouseTypesPage.tsx src/components/common/
git commit -m "refactor(house-types): single context-driven source for all five consumers"
```

---

### Task 8: LocationsManager admin panel

**Files:**
- Create: `src/components/admin/LocationsManager.tsx`

**Interfaces:**
- Consumes: `locations`, `locationCounts`, `addLocation`, `updateLocation`, `deleteLocation`, `resetLocations`, `properties`, `addToast` from context; `ZONE_ORDER`, `ZONE_LABELS`, `LocationArea`, `LocationZoneId`
- Produces: `export const LocationsManager: React.FC` — no props

- [ ] **Step 1: Build the component shell with search and zone filter**

```tsx
export const LocationsManager: React.FC = () => {
  const {
    locations, locationCounts, addLocation, updateLocation,
    deleteLocation, resetLocations, addToast
  } = useApp();

  const [query, setQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<LocationZoneId | 'all'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const term = query.trim().toLowerCase();
  const shown = locations
    .filter(l => zoneFilter === 'all' || l.zone === zoneFilter)
    .filter(l => !term ||
      l.name.toLowerCase().includes(term) || l.county.toLowerCase().includes(term));
  // ...
};
```

Header reads `Showing {shown.length} of {locations.length} areas` with an `Add location` button and a `Restore defaults` button.

- [ ] **Step 2: Add the shared form state and validation**

```tsx
interface FormState {
  name: string; county: string; zone: LocationZoneId;
  lat: string; lng: string; image: string;
  popular: boolean; active: boolean;
}

const EMPTY_FORM: FormState = {
  name: '', county: 'Nairobi', zone: 'westlands',
  lat: '', lng: '', image: '', popular: false, active: true
};

/** Returns a field->message map; empty means valid. */
function validate(
  form: FormState,
  all: LocationArea[],
  selfId: string | null
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = form.name.trim();

  if (!name) errors.name = 'Name is required';
  else if (all.some(l => l.id !== selfId && l.name.trim().toLowerCase() === name.toLowerCase()))
    errors.name = 'Another area already uses this name';

  if (!form.county.trim()) errors.county = 'County is required';

  const lat = Number(form.lat);
  const lng = Number(form.lng);
  if (form.lat.trim() === '' || Number.isNaN(lat)) errors.lat = 'Latitude must be a number';
  else if (lat < -5 || lat > 5) errors.lat = 'Warning: outside Kenya (-5 to 5)';
  if (form.lng.trim() === '' || Number.isNaN(lng)) errors.lng = 'Longitude must be a number';
  else if (lng < 33 || lng > 42) errors.lng = 'Warning: outside Kenya (33 to 42)';

  return errors;
}

/** Only the "must be a number"/"required" errors block a save. */
const isBlocking = (errors: Record<string, string>) =>
  Object.values(errors).some(m => !m.startsWith('Warning:'));
```

- [ ] **Step 3: Add the id generator and the save handler**

```tsx
const slugify = (name: string) =>
  name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

const uniqueId = (name: string) => {
  const base = slugify(name) || 'area';
  if (!locations.some(l => l.id === base)) return base;
  let n = 2;
  while (locations.some(l => l.id === `${base}_${n}`)) n++;
  return `${base}_${n}`;
};

const handleSave = (form: FormState, id: string | null) => {
  const errors = validate(form, locations, id);
  if (isBlocking(errors)) return errors;

  const payload = {
    name: form.name.trim(),
    county: form.county.trim(),
    zone: form.zone,
    image: form.image.trim() || undefined,
    popular: form.popular,
    active: form.active,
    coordinates: { lat: Number(form.lat), lng: Number(form.lng) }
  };

  if (id) {
    updateLocation(id, payload);
    addToast('Location updated', `${payload.name} saved.`, 'success');
  } else {
    addLocation({ id: uniqueId(form.name), ...payload });
    addToast('Location added', `${payload.name} is now live on the site.`, 'success');
  }
  setEditingId(null);
  setIsAdding(false);
  return {};
};
```

- [ ] **Step 4: Add delete with a reference-aware confirmation**

```tsx
const handleDelete = (loc: LocationArea) => {
  const used = locationCounts[loc.id] || 0;
  const message = used > 0
    ? `Delete "${loc.name}"? ${used} listing(s) reference this area and will no longer match a location filter.`
    : `Delete "${loc.name}"? This cannot be undone.`;
  if (!window.confirm(message)) return;
  deleteLocation(loc.id);
  addToast('Location deleted', `${loc.name} removed from the site.`, 'info');
};
```

- [ ] **Step 5: Render the rows and forms**

Each row is a `flex` card: name (bold white), `county · ZONE_LABELS[zone]` beneath in `text-slate-400`, a right-hand cluster of the derived count pill, a `Star` toggle calling `updateLocation(l.id, { popular: !l.popular })`, an eye toggle for `active`, `Edit` and `Trash2` buttons. The add form and the inline edit form share one `LocationForm` sub-component defined in the same file, taking `{ initial, onSave, onCancel }` and holding its own `errors` state from the `handleSave` return.

`Restore defaults` calls `window.confirm` first, then `resetLocations()` and a toast.

- [ ] **Step 6: Type-check and build**

Run: `npm run lint && npm run build`
Expected: both PASS (component compiles even though nothing renders it yet)

- [ ] **Step 7: Commit**

```bash
git add src/components/admin/LocationsManager.tsx
git commit -m "feat(admin): locations CRUD panel"
```

---

### Task 9: HouseTypesManager admin panel

**Files:**
- Create: `src/components/admin/HouseTypesManager.tsx`

**Interfaces:**
- Consumes: `houseTypes`, `addHouseType`, `updateHouseType`, `deleteHouseType`, `resetHouseTypes`, `properties`, `addToast`; `HouseTypeDef`
- Produces: `export const HouseTypesManager: React.FC` — no props

- [ ] **Step 1: Derive usage counts for the delete guard**

```tsx
const usageByName = useMemo(() => {
  const counts: Record<string, number> = {};
  properties.forEach(p => {
    const key = (p.type || '').trim().toLowerCase();
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}, [properties]);
```

- [ ] **Step 2: Add validation mirroring Task 8**

```tsx
interface TypeFormState { name: string; icon: string; image: string; active: boolean; }

const EMPTY_TYPE_FORM: TypeFormState = { name: '', icon: '🏠', image: '', active: true };

function validateType(
  form: TypeFormState,
  all: HouseTypeDef[],
  selfId: string | null
): Record<string, string> {
  const errors: Record<string, string> = {};
  const name = form.name.trim();
  if (!name) errors.name = 'Name is required';
  else if (all.some(t => t.id !== selfId && t.name.trim().toLowerCase() === name.toLowerCase()))
    errors.name = 'Another house type already uses this name';
  if (!form.icon.trim()) errors.icon = 'Pick an emoji icon';
  return errors;
}
```

- [ ] **Step 3: Add save, reorder and delete**

```tsx
const sorted = [...houseTypes].sort((a, b) => a.order - b.order);

const move = (id: string, direction: -1 | 1) => {
  const idx = sorted.findIndex(t => t.id === id);
  const swapIdx = idx + direction;
  if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
  updateHouseType(sorted[idx].id, { order: sorted[swapIdx].order });
  updateHouseType(sorted[swapIdx].id, { order: sorted[idx].order });
};

const handleSaveType = (form: TypeFormState, id: string | null) => {
  const errors = validateType(form, houseTypes, id);
  if (Object.keys(errors).length > 0) return errors;

  const payload = {
    name: form.name.trim(),
    icon: form.icon.trim(),
    image: form.image.trim() || undefined,
    active: form.active
  };

  if (id) {
    updateHouseType(id, payload);
    addToast('House type updated', `${payload.name} saved.`, 'success');
  } else {
    const base = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'type';
    let id2 = base, n = 2;
    while (houseTypes.some(t => t.id === id2)) { id2 = `${base}_${n}`; n++; }
    const nextOrder = houseTypes.reduce((max, t) => Math.max(max, t.order), -1) + 1;
    addHouseType({ id: id2, order: nextOrder, ...payload });
    addToast('House type added', `${payload.name} is now selectable site-wide.`, 'success');
  }
  return {};
};

const handleDeleteType = (t: HouseTypeDef) => {
  const used = usageByName[t.name.toLowerCase()] || 0;
  const message = used > 0
    ? `Delete "${t.name}"? ${used} listing(s) use this type and will keep the label but lose its icon and image.`
    : `Delete "${t.name}"? This cannot be undone.`;
  if (!window.confirm(message)) return;
  deleteHouseType(t.id);
  addToast('House type deleted', `${t.name} removed.`, 'info');
};
```

**Note on `move`:** the two `updateHouseType` calls each read `houseTypes` from the render closure, so the second would overwrite the first's write. Implement the swap as a single write instead — add nothing to context, just call `updateHouseType` once per id inside a `setHouseTypes`-style batch by giving `move` its own combined patch:

```tsx
const move = (id: string, direction: -1 | 1) => {
  const idx = sorted.findIndex(t => t.id === id);
  const swapIdx = idx + direction;
  if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
  const reordered = [...sorted];
  [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];
  reordered.forEach((t, i) => { if (t.order !== i) updateHouseType(t.id, { order: i }); });
};
```

This still issues multiple `updateHouseType` calls against a stale closure. To make it correct, change `updateLocation`/`updateHouseType` in Task 4 to use the functional form — `setHouseTypes(prev => ...)` — and have `persistHouseTypes` accept an updater. **Apply that change to Task 4's helpers before implementing this step**, so every CRUD op reads the latest state.

- [ ] **Step 4: Render rows and form**

Row: emoji, name, usage-count pill, active toggle, `ChevronUp`/`ChevronDown` calling `move`, `Edit`, `Trash2`. Same `LocationForm`-style shared sub-component pattern as Task 8, plus a `Restore defaults` button gated behind `window.confirm`.

- [ ] **Step 5: Type-check and build**

Run: `npm run lint && npm run build`
Expected: both PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/admin/HouseTypesManager.tsx src/context/AppContext.tsx
git commit -m "feat(admin): house types CRUD panel with functional-update context ops"
```

---

### Task 10: Wire the admin tab

**Files:**
- Modify: `src/components/views/AdminDashboard.tsx:15` (tab union), `:3` (imports), `:123-129` (tab list), `:381` (render)

**Interfaces:**
- Consumes: `LocationsManager`, `HouseTypesManager`
- Produces: nothing

- [ ] **Step 1: Extend the tab union**

Line 15 becomes:

```ts
type AdminTab = 'overview' | 'verifications' | 'units' | 'users' | 'system' | 'cms' | 'taxonomy';
```

- [ ] **Step 2: Import the managers and drop the stale LOCATIONS import**

Line 3 currently imports `LOCATIONS` but never uses it — `grep -n "LOCATIONS" src/components/views/AdminDashboard.tsx` shows only the import. Remove it. Add:

```ts
import { LocationsManager } from '../admin/LocationsManager';
import { HouseTypesManager } from '../admin/HouseTypesManager';
```

- [ ] **Step 3: Add the sidebar entry**

In the array at lines 123–129, insert after the `cms` entry:

```ts
{ id: 'taxonomy' as AdminTab, label: 'Locations & House Types', icon: MapPin, badge: 'Edit' },
```

`MapPin` is already imported at line 10.

- [ ] **Step 4: Render the panel**

After line 381 (`{activeTab === 'cms' && <SiteCmsEditor />}`) add:

```tsx
{activeTab === 'taxonomy' && (
  <div className="space-y-6">
    <LocationsManager />
    <HouseTypesManager />
  </div>
)}
```

- [ ] **Step 5: Type-check and build**

Run: `npm run lint && npm run build`
Expected: both PASS

- [ ] **Step 6: Commit**

```bash
git add src/components/views/AdminDashboard.tsx
git commit -m "feat(admin): Locations & House Types tab"
```

---

### Task 11: End-to-end verification

**Files:** none modified unless a defect is found

- [ ] **Step 1: Run every static gate**

```bash
cd /home/musumba/Desktop/websites/keja-hunt
npx tsx scripts/checkTaxonomy.ts && npm run lint && npm run build
```
Expected: all three PASS

- [ ] **Step 2: Start the dev server**

Run: `npm run dev` (background; serves on `http://localhost:3000`)

- [ ] **Step 3: Verify the landing strip**

Load `http://localhost:3000`. Confirm: 4 zone rows visible under "Browse by location"; the `All 140 areas →` link is present; `Show all 11 zones` reveals the remaining 7; each row scrolls horizontally; clicking `Buruburu` lands on the property list with the location filter set to Buruburu.

- [ ] **Step 4: Verify the Locations page**

Navigate to it via `All N areas →`. Confirm ~140 cards under 11 zone headings, that searching `kah` narrows to the Kahawa entries, and that areas with no listings read `No listings yet`.

- [ ] **Step 5: Round-trip a location through admin**

Log in as admin, open **Locations & House Types**. Add `Kilimani Extension` / Nairobi / Kilimani & Kileleshwa / `-1.2910` / `36.7880`. Confirm the success toast, then check it appears in the landing strip's Kilimani row. Edit its name to `Kilimani East`, **reload the page**, and confirm the edit persisted. Delete it and confirm it leaves both the admin list and the landing strip.

- [ ] **Step 6: Confirm validation actually blocks**

In the add form, submit an empty name → `Name is required`. Enter `Westlands` → `Another area already uses this name`. Enter `abc` as latitude → `Latitude must be a number`. None of the three should save.

- [ ] **Step 7: Round-trip a house type**

Add `Four Bedroom` with icon `🏘️`. Confirm it appears on the Home page's type chips, on the House Types page, and in the Add Building modal's type selector. Reorder it up one slot, reload, confirm the order held. Delete it.

- [ ] **Step 8: Confirm Restore defaults works**

Delete three seeded locations, click `Restore defaults`, confirm the count returns to the full seed and that a reload keeps it there.

- [ ] **Step 9: Commit any fixes and tag the milestone**

```bash
git add -A
git commit -m "fix: address verification findings"   # skip if nothing changed
```

---

## Self-Review

**Spec coverage:** Every spec section maps to a task — data model → Task 1; seed data → Tasks 2–3; context → Task 4; public UI (LocationsPage / LandingPage / HouseTypesPage / dropdowns) → Tasks 5–7; admin UI → Tasks 8–10; validation table → Tasks 8–9 Step 2; verification → Task 11. The spec's "Consumers to rewire" table is fully covered across Tasks 2, 5, 6, 7 and 10.

**Type consistency:** `locationCounts` is keyed by location **id** in Task 4 and read by id in Tasks 5 and 8. `HouseTypeDef.order` is a number in Tasks 1, 3 and 9. `validate` returns `Record<string,string>` in Task 8 and `validateType` matches in Task 9.

**Known correction folded in:** Task 9 Step 3 identifies that sequential `updateHouseType` calls read a stale closure, and instructs the implementer to convert Task 4's `persistLocations`/`persistHouseTypes` to the functional-updater form. Task 9's commit includes `AppContext.tsx` for that reason.

**Adaptation note:** this repo has no test runner, so the TDD cycle applies literally only to the data layer (`scripts/checkTaxonomy.ts` in Task 2, written and failing before the seed exists). UI tasks substitute `tsc --noEmit` + `vite build` + the scripted browser walkthrough in Task 11.
