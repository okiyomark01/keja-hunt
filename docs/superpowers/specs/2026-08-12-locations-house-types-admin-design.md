# Nairobi Locations & House Types — Full Catalogue + Admin CRUD

**Date:** 2026-08-12
**Status:** Approved

## Problem

The app ships 10 hardcoded Nairobi areas in `src/data/mockData.ts` (`LOCATIONS`) and 8 hardcoded house types spread across five files. Neither is editable without a code change. Renters browsing "Browse by location" on the landing page see ten chips where they expect the estate they actually live near.

## Goals

1. Every Nairobi estate/neighbourhood plus the metro satellite towns is listed and reachable from the landing page's "Browse by location" strip — not a curated subset.
2. An admin can add, edit and delete locations from the admin dashboard.
3. An admin can do the same for house types.
4. Changes survive a page reload.

## Non-goals

- No backend. Persistence is `localStorage`, matching the existing `siteContent` CMS pattern.
- No per-location property seeding. New locations legitimately show zero listings.
- No auth hardening. The admin dashboard's existing role gate is unchanged.

## Data model

### `LocationArea` (modified, `src/types/index.ts`)

```ts
export type LocationZoneId =
  | 'westlands' | 'kilimani' | 'central' | 'karen' | 'south'
  | 'eastlands' | 'embakasi' | 'kasarani' | 'ruaraka'
  | 'dagoretti' | 'satellite';

export interface LocationArea {
  id: string;
  name: string;
  county: string;
  zone: LocationZoneId;
  image?: string;          // was required; now optional with a lettered fallback tile
  popular?: boolean;       // gold star badge + sorts first within its zone
  active?: boolean;        // default true; false hides from public UI, stays in admin
  coordinates: { lat: number; lng: number };
}
```

`count` is **removed**. Listing counts are derived from `properties` at render time.

### `HouseTypeDef` (new)

```ts
export interface HouseTypeDef {
  id: string;
  name: string;
  icon: string;    // emoji
  image?: string;
  order: number;
  active?: boolean;
}
```

### `HouseType` (widened)

`HouseType` changes from the 8-value union to `string`. Admin-added types cannot exist in a compile-time union. All ~8 existing consumer files compile unchanged; the trade-off is losing typo-checking on house-type string literals.

## Seed data

### `src/data/nairobiLocations.ts` (new)

`DEFAULT_LOCATIONS: LocationArea[]` — ~140 entries with real approximate coordinates, across eleven zones:

| Zone id | Label | Contents |
|---|---|---|
| `westlands` | Westlands & Parklands | Westlands, Parklands, Highridge, Spring Valley, Loresho, Kitisuru, Lavington, Riverside, Mountain View, Kangemi, Uthiru, Gigiri, Runda, Nyari, Brookside, Kyuna |
| `kilimani` | Kilimani & Kileleshwa | Kilimani, Kileleshwa, Hurlingham, Yaya, Milimani, Upper Hill, Valley Arcade, State House, Community |
| `central` | Central & CBD | Nairobi CBD, Ngara, Pangani, Muthaiga, Kariokor, Ziwani, Starehe, Gikomba, Kamukunji |
| `karen` | Karen & Langata | Karen, Karen C, Langata, Hardy, Bomas, Otiende, Southlands, Onyonka, Ayany, Olympic, Kibera |
| `south` | South | South B, South C, Nairobi West, Madaraka, Mugoya, Highrise, Hazina, Akiba, Plainsview, Bellevue, Golden Gate |
| `eastlands` | Eastlands | Buruburu, Umoja I, Umoja II, Umoja III, Donholm, Kaloleni, Jericho, Makadara, Eastleigh, Huruma, Mathare, Shauri Moyo, Bahati, Jerusalem, Kimathi, Harambee, Ofafa, Maringo, Hamza, Kariobangi, Kariobangi South, Dandora, Komarock, Kayole, Savannah, Tena, Mowlem, Njiru, Ruai, Soweto |
| `embakasi` | Embakasi & Airport | Embakasi, Pipeline, Fedha, Nyayo Estate, Utawala, Tassia, Imara Daima, Mihango, Kware, Mukuru, Greenfields, Villa Franca, Airport View |
| `kasarani` | Kasarani & Roysambu | Kasarani, Roysambu, Zimmerman, Githurai 44, Githurai 45, Mwiki, Sunton, Clay City, TRM, Hunters, Seasons, Lumumba Drive, Njathaini, Marurui, Ridgeways, Mirema, Sportsview |
| `ruaraka` | Ruaraka & Thika Road | Ruaraka, Baba Dogo, Kahawa West, Kahawa Sukari, Kahawa Wendani, Garden Estate, Thome, Utalii, Survey, Muthaiga North, Allsops, Roasters, Balozi |
| `dagoretti` | Dagoretti & Ngong Road | Ngong Road, Dagoretti, Kawangware, Riruta, Satellite, Waithaka, Kabiria, Ngando, Dagoretti Market, Congo, Gatina, Jamhuri, Woodley, Adams Arcade, Racecourse, Golf Course |
| `satellite` | Satellite Towns | Ruaka, Ruiru, Kitengela, Syokimau, Athi River, Kikuyu, Kiambu Town, Juja, Mlolongo, Ongata Rongai, Ngong Town, Thindigua, Membley, Kamakis, Limuru, Banana, Kinoo, Kabete, Wangige, Katani, Kamulu |

Each entry carries `county` (Nairobi, Kiambu, Kajiado, or Machakos). The 10 original ids (`westlands`, `kilimani`, `karen`, `ruaka`, `ruiru`, `south_b`, `south_c`, `kasarani`, `ngong`, `kitengela`) are preserved verbatim so existing property records and any saved filter state keep resolving.

Deduplication applied to the approved draft: **Nairobi West** belongs to `south` only (not also `karen`); **Ongata Rongai** belongs to `satellite` only (not also `karen`); **Madaraka** corrects the draft's "Madaracha".

### `src/data/houseTypes.ts` (new)

`DEFAULT_HOUSE_TYPES: HouseTypeDef[]` — the existing 8 (Studio, Bedsitter, One Bedroom, Two Bedroom, Three Bedroom, Maisonette, Villa, Apartment) with their current emoji and Unsplash images, `order` 0–7, `active: true`.

## Context

`src/context/AppContext.tsx` gains two slices, each hydrated from `localStorage` with a `DEFAULT_*` fallback, mirroring `siteContent` exactly:

| Key | State | Operations |
|---|---|---|
| `keja-hunt_locations` | `locations: LocationArea[]` | `addLocation`, `updateLocation`, `deleteLocation`, `resetLocations` |
| `keja-hunt_house_types` | `houseTypes: HouseTypeDef[]` | `addHouseType`, `updateHouseType`, `deleteHouseType`, `resetHouseTypes` |

Plus one derived value:

```ts
locationCounts: Record<string, number>   // useMemo over `properties`, keyed by location id
```

built by lowercasing and trimming each property's `location.area` and matching it against location names.

**Persistence semantics:** a stored array replaces the defaults wholesale rather than merging, so an admin's deletion survives reload. Each manager exposes a *Restore defaults* button as the escape hatch. Write failures `console.error` and raise an error toast, same as `updateSiteContent`.

## Public UI

### LandingPage — "Browse by location"

Replaces the single flat `ChipScroller` with **zone-segmented rows**, one `ChipScroller` per zone, so every estate is present and reachable:

```
Browse by location                                  [ All 140 areas → ]

Westlands & Parklands ──────────────────────────────────────────
( Westlands ★ )( Parklands )( Highridge )( Spring Valley )( … ) →

Kilimani & Kileleshwa ──────────────────────────────────────────
( Kilimani ★ )( Kileleshwa )( Hurlingham )( Yaya )( … ) →
```

- First 4 zones render expanded; a **Show all zones** toggle reveals the remaining 7, keeping the hero card bounded on first paint.
- Within a zone, `popular` entries sort first and carry a gold star.
- Inactive locations are omitted.
- The `All N areas →` chip routes to the Locations page.
- Selecting a chip keeps today's behaviour: `resetFilters()`, then set `location`, then navigate to `property_list`.

### LocationsPage

All active locations under zone headings, with a search box filtering by name or county. Count comes from `locationCounts`; zero renders as `No listings yet` rather than `0 Houses`. A missing `image` renders a lettered emerald tile instead of a broken `<img>`.

### HouseTypesPage

Reads `houseTypes` from context instead of its local const, ordered by `order`, filtered to `active`.

### Hero dropdowns

The location `SelectDropdown` lists all active locations grouped by zone label. The property-type `SelectDropdown`'s hardcoded 7-item list is replaced by `houseTypes`.

## Admin UI

A seventh tab in `AdminDashboard` — id `taxonomy`, label **Locations & House Types**, icon `MapPin` — rendering two new components. `SiteCmsEditor.tsx` is already 1,308 lines and is deliberately left alone.

### `src/components/admin/LocationsManager.tsx`

- Search by name/county, filter by zone, showing `N of M`
- Row: name, county, zone label, derived listing count, popular star toggle, active toggle, Edit, Delete
- Add/Edit form fields: name, county, zone, latitude, longitude, image URL, popular, active
- Delete requires confirmation, and the confirmation states how many properties reference the location

### `src/components/admin/HouseTypesManager.tsx`

- Row: emoji icon, name, derived unit count, active toggle, up/down reorder, Edit, Delete
- Add/Edit form fields: name, emoji icon, image URL, active
- Delete requires confirmation stating how many properties use the type

Both match the existing dark admin styling: `bg-slate-900`, `border-slate-800`, `rounded-3xl`, emerald accents, `text-xs` scale.

## Validation & error handling

| Case | Behaviour |
|---|---|
| Empty name | Inline field error, save blocked |
| Duplicate name (case-insensitive, excluding self) | Inline field error, save blocked |
| Latitude/longitude not parseable as a number | Inline field error, save blocked |
| Latitude outside −5…5, longitude outside 33…42 | Inline warning, save allowed (Kenya sanity range) |
| Deleting a location/type referenced by properties | Confirmation names the reference count; deletion allowed |
| `localStorage` write failure | `console.error` + error toast; in-memory state still updates |

## Consumers to rewire

| File | Change |
|---|---|
| `src/data/mockData.ts` | Remove `LOCATIONS`; re-export from `nairobiLocations.ts` for back-compat |
| `src/components/views/LandingPage.tsx` | Zone-segmented chips; context-driven dropdowns |
| `src/components/views/LocationsPage.tsx` | Context + zones + search + derived counts |
| `src/components/views/HouseTypesPage.tsx` | Drop local `HOUSE_TYPES` const |
| `src/components/views/AdminDashboard.tsx` | New `taxonomy` tab |
| `src/components/common/AddBuildingModal.tsx` | Drop local `HOUSE_TYPES_OPTIONS` |
| `src/components/common/EditBuildingModal.tsx` | Drop local `HOUSE_TYPES_OPTIONS` |
| `src/components/common/UnitInventoryManager.tsx` | Drop local `HOUSE_TYPES_OPTIONS` |
| `src/components/common/UnitUploadModal.tsx` | Context-driven type select |

## Verification

The repo has no test runner and no git history, so verification is:

1. `npm run lint` (`tsc --noEmit`) — clean
2. `npm run build` — succeeds
3. Browser check: every zone row renders in the landing strip; Locations page lists ~140 grouped and searchable; admin can add a location, see it appear in the public strip, edit it, reload the page and still see the edit, then delete it
4. Same round-trip for a house type, including its appearance in the Add Building modal's type selector
