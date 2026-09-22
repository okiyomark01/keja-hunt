import { LocationArea, LocationZoneId } from '../types';

/**
 * Seed catalogue of Nairobi estates plus the metro satellite towns renters
 * commute from. This is only the starting point — the live list is `locations`
 * on AppContext, which an admin edits and which persists to localStorage.
 *
 * The ten ids that shipped in the original mockData (westlands, kilimani,
 * karen, ruaka, ruiru, south_b, south_c, kasarani, ngong, kitengela) are
 * preserved verbatim so existing property records and saved filter state keep
 * resolving.
 */

/** [id, name, zone, county, lat, lng, popular?, image?] */
type Seed = [string, string, LocationZoneId, string, number, number, boolean?, string?];

const NBI = 'Nairobi';
const KIA = 'Kiambu';
const KAJ = 'Kajiado';
const MCK = 'Machakos';

/**
 * The area photo, served from this origin.
 *
 * These were Unsplash URLs until the photos were pulled local — see
 * scripts/localiseImages.ts. The argument is still the Unsplash id because it
 * is what names the downloaded files, and because it is the only handle back
 * to the original if a crop ever needs redoing.
 *
 * 1024 is the widest encoded; src/utils/images.ts derives the narrower
 * candidates from this path, so a card on a phone never fetches this file.
 */
const U = (photo: string) => `/listings/${photo.replace(/^photo-/, '')}-1024.webp`;

const SEEDS: Seed[] = [
  // ── Westlands & Parklands ────────────────────────────────────────────────
  ['westlands', 'Westlands', 'westlands', NBI, -1.2676, 36.8122, true, U('photo-1542314831-068cd1dbfeeb')],
  ['parklands', 'Parklands', 'westlands', NBI, -1.2620, 36.8180],
  ['highridge', 'Highridge', 'westlands', NBI, -1.2585, 36.8195],
  ['spring_valley', 'Spring Valley', 'westlands', NBI, -1.2555, 36.7930],
  ['loresho', 'Loresho', 'westlands', NBI, -1.2480, 36.7660],
  ['kitisuru', 'Kitisuru', 'westlands', NBI, -1.2320, 36.7880],
  ['lavington', 'Lavington', 'westlands', NBI, -1.2790, 36.7690, true],
  ['riverside', 'Riverside', 'westlands', NBI, -1.2720, 36.8000],
  ['mountain_view', 'Mountain View', 'westlands', NBI, -1.2570, 36.7480],
  ['kangemi', 'Kangemi', 'westlands', NBI, -1.2660, 36.7440],
  ['uthiru', 'Uthiru', 'westlands', NBI, -1.2720, 36.7130],
  ['gigiri', 'Gigiri', 'westlands', NBI, -1.2350, 36.8130],
  ['runda', 'Runda', 'westlands', NBI, -1.2200, 36.8080],
  ['nyari', 'Nyari', 'westlands', NBI, -1.2260, 36.7930],
  ['brookside', 'Brookside', 'westlands', NBI, -1.2620, 36.7960],
  ['kyuna', 'Kyuna', 'westlands', NBI, -1.2450, 36.7810],

  // ── Kilimani & Kileleshwa ────────────────────────────────────────────────
  ['kilimani', 'Kilimani', 'kilimani', NBI, -1.2901, 36.7865, true, U('photo-1570129477492-45c003edd2be')],
  ['kileleshwa', 'Kileleshwa', 'kilimani', NBI, -1.2790, 36.7830, true],
  ['hurlingham', 'Hurlingham', 'kilimani', NBI, -1.2960, 36.7880],
  ['yaya', 'Yaya', 'kilimani', NBI, -1.2930, 36.7830],
  ['milimani', 'Milimani', 'kilimani', NBI, -1.2900, 36.8130],
  ['upper_hill', 'Upper Hill', 'kilimani', NBI, -1.2980, 36.8150],
  ['valley_arcade', 'Valley Arcade', 'kilimani', NBI, -1.2870, 36.7690],
  ['state_house', 'State House', 'kilimani', NBI, -1.2930, 36.8020],
  ['community', 'Community', 'kilimani', NBI, -1.3000, 36.8180],

  // ── Central & CBD ────────────────────────────────────────────────────────
  ['cbd', 'Nairobi CBD', 'central', NBI, -1.2841, 36.8233],
  ['ngara', 'Ngara', 'central', NBI, -1.2740, 36.8290],
  ['pangani', 'Pangani', 'central', NBI, -1.2680, 36.8340],
  ['muthaiga', 'Muthaiga', 'central', NBI, -1.2510, 36.8300],
  ['kariokor', 'Kariokor', 'central', NBI, -1.2760, 36.8380],
  ['ziwani', 'Ziwani', 'central', NBI, -1.2720, 36.8380],
  ['starehe', 'Starehe', 'central', NBI, -1.2780, 36.8320],
  ['gikomba', 'Gikomba', 'central', NBI, -1.2810, 36.8420],
  ['kamukunji', 'Kamukunji', 'central', NBI, -1.2830, 36.8390],

  // ── Karen & Langata ──────────────────────────────────────────────────────
  ['karen', 'Karen', 'karen', NBI, -1.3204, 36.7029, true, U('photo-1600596542815-ffad4c1539a9')],
  ['karen_c', 'Karen C', 'karen', NBI, -1.3280, 36.7350],
  ['langata', 'Langata', 'karen', NBI, -1.3540, 36.7560, true],
  ['hardy', 'Hardy', 'karen', NBI, -1.3450, 36.7180],
  ['bomas', 'Bomas', 'karen', NBI, -1.3480, 36.7580],
  ['otiende', 'Otiende', 'karen', NBI, -1.3390, 36.7620],
  ['southlands', 'Southlands', 'karen', NBI, -1.3310, 36.7690],
  ['onyonka', 'Onyonka', 'karen', NBI, -1.3350, 36.7700],
  ['ayany', 'Ayany', 'karen', NBI, -1.3080, 36.7790],
  ['olympic', 'Olympic', 'karen', NBI, -1.3110, 36.7860],
  ['kibera', 'Kibera', 'karen', NBI, -1.3130, 36.7820],

  // ── South ────────────────────────────────────────────────────────────────
  ['south_b', 'South B', 'south', NBI, -1.3115, 36.8378, true, U('photo-1568605117036-5fe5e7bab0b7')],
  ['south_c', 'South C', 'south', NBI, -1.3190, 36.8300, true, U('photo-1600585154340-be6161a56a0c')],
  ['nairobi_west', 'Nairobi West', 'south', NBI, -1.3130, 36.8180],
  ['madaraka', 'Madaraka', 'south', NBI, -1.3060, 36.8180],
  ['mugoya', 'Mugoya', 'south', NBI, -1.3210, 36.8320],
  ['highrise', 'Highrise', 'south', NBI, -1.3110, 36.8250],
  ['hazina', 'Hazina', 'south', NBI, -1.3150, 36.8300],
  ['akiba', 'Akiba', 'south', NBI, -1.3190, 36.8350],
  ['plainsview', 'Plainsview', 'south', NBI, -1.3230, 36.8390],
  ['bellevue', 'Bellevue', 'south', NBI, -1.3170, 36.8360],
  ['golden_gate', 'Golden Gate', 'south', NBI, -1.3230, 36.8300],

  // ── Eastlands ────────────────────────────────────────────────────────────
  ['buruburu', 'Buruburu', 'eastlands', NBI, -1.2870, 36.8760, true],
  ['umoja_i', 'Umoja I', 'eastlands', NBI, -1.2790, 36.8890],
  ['umoja_ii', 'Umoja II', 'eastlands', NBI, -1.2820, 36.8960],
  ['umoja_iii', 'Umoja III', 'eastlands', NBI, -1.2830, 36.9020],
  ['donholm', 'Donholm', 'eastlands', NBI, -1.2930, 36.8830, true],
  ['kaloleni', 'Kaloleni', 'eastlands', NBI, -1.2890, 36.8480],
  ['jericho', 'Jericho', 'eastlands', NBI, -1.2880, 36.8560],
  ['makadara', 'Makadara', 'eastlands', NBI, -1.2960, 36.8570],
  ['eastleigh', 'Eastleigh', 'eastlands', NBI, -1.2740, 36.8480],
  ['huruma', 'Huruma', 'eastlands', NBI, -1.2650, 36.8620],
  ['mathare', 'Mathare', 'eastlands', NBI, -1.2620, 36.8570],
  ['shauri_moyo', 'Shauri Moyo', 'eastlands', NBI, -1.2900, 36.8440],
  ['bahati', 'Bahati', 'eastlands', NBI, -1.2870, 36.8520],
  ['jerusalem', 'Jerusalem', 'eastlands', NBI, -1.2900, 36.8620],
  ['kimathi', 'Kimathi', 'eastlands', NBI, -1.2880, 36.8650],
  ['harambee', 'Harambee', 'eastlands', NBI, -1.2910, 36.8600],
  ['ofafa', 'Ofafa', 'eastlands', NBI, -1.2930, 36.8520],
  ['maringo', 'Maringo', 'eastlands', NBI, -1.2940, 36.8590],
  ['hamza', 'Hamza', 'eastlands', NBI, -1.2900, 36.8680],
  ['kariobangi', 'Kariobangi', 'eastlands', NBI, -1.2560, 36.8770],
  ['kariobangi_south', 'Kariobangi South', 'eastlands', NBI, -1.2680, 36.8760],
  ['dandora', 'Dandora', 'eastlands', NBI, -1.2500, 36.8930],
  ['komarock', 'Komarock', 'eastlands', NBI, -1.2650, 36.9080],
  ['kayole', 'Kayole', 'eastlands', NBI, -1.2760, 36.9130],
  ['savannah', 'Savannah', 'eastlands', NBI, -1.2860, 36.9050],
  ['tena', 'Tena', 'eastlands', NBI, -1.2870, 36.8880],
  ['mowlem', 'Mowlem', 'eastlands', NBI, -1.2700, 36.9020],
  ['njiru', 'Njiru', 'eastlands', NBI, -1.2540, 36.9250],
  ['ruai', 'Ruai', 'eastlands', NBI, -1.2700, 36.9760],
  ['soweto', 'Soweto', 'eastlands', NBI, -1.2790, 36.9160],

  // ── Embakasi & Airport ───────────────────────────────────────────────────
  ['embakasi', 'Embakasi', 'embakasi', NBI, -1.3130, 36.8940, true],
  ['pipeline', 'Pipeline', 'embakasi', NBI, -1.3160, 36.8890],
  ['fedha', 'Fedha', 'embakasi', NBI, -1.3080, 36.8880],
  ['nyayo_estate', 'Nyayo Estate', 'embakasi', NBI, -1.3060, 36.8830],
  ['utawala', 'Utawala', 'embakasi', NBI, -1.2900, 36.9540],
  ['tassia', 'Tassia', 'embakasi', NBI, -1.3160, 36.8790],
  ['imara_daima', 'Imara Daima', 'embakasi', NBI, -1.3260, 36.8720],
  ['mihango', 'Mihango', 'embakasi', NBI, -1.2870, 36.9370],
  ['kware', 'Kware', 'embakasi', NBI, -1.3230, 36.8930],
  ['mukuru', 'Mukuru', 'embakasi', NBI, -1.3110, 36.8620],
  ['greenfields', 'Greenfields', 'embakasi', NBI, -1.3200, 36.8800],
  ['villa_franca', 'Villa Franca', 'embakasi', NBI, -1.3130, 36.8840],
  ['airport_view', 'Airport View', 'embakasi', NBI, -1.3290, 36.9020],

  // ── Kasarani & Roysambu ──────────────────────────────────────────────────
  ['kasarani', 'Kasarani', 'kasarani', NBI, -1.2222, 36.8973, true, U('photo-1513694203232-719a280e022f')],
  ['roysambu', 'Roysambu', 'kasarani', NBI, -1.2190, 36.8890, true],
  ['zimmerman', 'Zimmerman', 'kasarani', NBI, -1.2130, 36.8890],
  ['githurai_44', 'Githurai 44', 'kasarani', NBI, -1.2030, 36.9200],
  ['githurai_45', 'Githurai 45', 'kasarani', NBI, -1.1980, 36.9150],
  ['mwiki', 'Mwiki', 'kasarani', NBI, -1.2200, 36.9230],
  ['sunton', 'Sunton', 'kasarani', NBI, -1.2160, 36.9030],
  ['clay_city', 'Clay City', 'kasarani', NBI, -1.2100, 36.9080],
  ['trm', 'TRM', 'kasarani', NBI, -1.2260, 36.8880],
  ['hunters', 'Hunters', 'kasarani', NBI, -1.2230, 36.9060],
  ['seasons', 'Seasons', 'kasarani', NBI, -1.2260, 36.8940],
  ['lumumba_drive', 'Lumumba Drive', 'kasarani', NBI, -1.2270, 36.8850],
  ['njathaini', 'Njathaini', 'kasarani', NBI, -1.2050, 36.8850],
  ['marurui', 'Marurui', 'kasarani', NBI, -1.2280, 36.8720],
  ['ridgeways', 'Ridgeways', 'kasarani', NBI, -1.2280, 36.8590],
  ['mirema', 'Mirema', 'kasarani', NBI, -1.2130, 36.8950],
  ['sportsview', 'Sportsview', 'kasarani', NBI, -1.2240, 36.8990],

  // ── Ruaraka & Thika Road ─────────────────────────────────────────────────
  ['ruaraka', 'Ruaraka', 'ruaraka', NBI, -1.2410, 36.8720],
  ['baba_dogo', 'Baba Dogo', 'ruaraka', NBI, -1.2440, 36.8790],
  ['kahawa_west', 'Kahawa West', 'ruaraka', NBI, -1.1950, 36.9080],
  ['kahawa_sukari', 'Kahawa Sukari', 'ruaraka', KIA, -1.1830, 36.9270],
  ['kahawa_wendani', 'Kahawa Wendani', 'ruaraka', KIA, -1.1900, 36.9200],
  ['garden_estate', 'Garden Estate', 'ruaraka', NBI, -1.2270, 36.8630],
  ['thome', 'Thome', 'ruaraka', NBI, -1.2200, 36.8710],
  ['utalii', 'Utalii', 'ruaraka', NBI, -1.2410, 36.8620],
  ['survey', 'Survey', 'ruaraka', NBI, -1.2350, 36.8580],
  ['muthaiga_north', 'Muthaiga North', 'ruaraka', NBI, -1.2530, 36.8500],
  ['allsops', 'Allsops', 'ruaraka', NBI, -1.2470, 36.8700],
  ['roasters', 'Roasters', 'ruaraka', NBI, -1.2320, 36.8700],
  ['balozi', 'Balozi', 'ruaraka', NBI, -1.2380, 36.8770],

  // ── Dagoretti & Ngong Road ───────────────────────────────────────────────
  ['ngong', 'Ngong Road', 'dagoretti', NBI, -1.3005, 36.7621, true, U('photo-1600607687939-ce8a6c25118c')],
  ['dagoretti', 'Dagoretti', 'dagoretti', NBI, -1.2950, 36.7280],
  ['kawangware', 'Kawangware', 'dagoretti', NBI, -1.2860, 36.7460],
  ['riruta', 'Riruta', 'dagoretti', NBI, -1.2960, 36.7420],
  ['satellite', 'Satellite', 'dagoretti', NBI, -1.2900, 36.7370],
  ['waithaka', 'Waithaka', 'dagoretti', NBI, -1.2960, 36.7180],
  ['kabiria', 'Kabiria', 'dagoretti', NBI, -1.2920, 36.7330],
  ['ngando', 'Ngando', 'dagoretti', NBI, -1.3210, 36.7420],
  ['dagoretti_market', 'Dagoretti Market', 'dagoretti', NBI, -1.2930, 36.7250],
  ['congo', 'Congo', 'dagoretti', NBI, -1.2880, 36.7500],
  ['gatina', 'Gatina', 'dagoretti', NBI, -1.2830, 36.7530],
  ['jamhuri', 'Jamhuri', 'dagoretti', NBI, -1.2990, 36.7760],
  ['woodley', 'Woodley', 'dagoretti', NBI, -1.3010, 36.7810],
  ['adams_arcade', 'Adams Arcade', 'dagoretti', NBI, -1.3010, 36.7830],
  ['racecourse', 'Racecourse', 'dagoretti', NBI, -1.3060, 36.7720],
  ['golf_course', 'Golf Course', 'dagoretti', NBI, -1.3080, 36.7830],

  // ── Satellite Towns ──────────────────────────────────────────────────────
  ['ruaka', 'Ruaka', 'satellite', KIA, -1.2064, 36.7788, true, U('photo-1580587771525-78b9dba3b914')],
  ['ruiru', 'Ruiru', 'satellite', KIA, -1.1462, 36.9602, true, U('photo-1512917774080-9991f1c4c750')],
  ['kitengela', 'Kitengela', 'satellite', KAJ, -1.4800, 36.9583, true, U('photo-1600566753376-12c8ab7fb75b')],
  ['syokimau', 'Syokimau', 'satellite', MCK, -1.3640, 36.9370, true],
  ['athi_river', 'Athi River', 'satellite', MCK, -1.4580, 36.9780],
  ['kikuyu', 'Kikuyu', 'satellite', KIA, -1.2460, 36.6630],
  ['kiambu_town', 'Kiambu Town', 'satellite', KIA, -1.1710, 36.8350],
  ['juja', 'Juja', 'satellite', KIA, -1.1030, 37.0140],
  ['mlolongo', 'Mlolongo', 'satellite', MCK, -1.3900, 36.9350],
  ['ongata_rongai', 'Ongata Rongai', 'satellite', KAJ, -1.3960, 36.7460],
  ['ngong_town', 'Ngong Town', 'satellite', KAJ, -1.3590, 36.6560],
  ['thindigua', 'Thindigua', 'satellite', KIA, -1.2050, 36.8280],
  ['membley', 'Membley', 'satellite', KIA, -1.1600, 36.9420],
  ['kamakis', 'Kamakis', 'satellite', KIA, -1.1780, 36.9660],
  ['limuru', 'Limuru', 'satellite', KIA, -1.1140, 36.6420],
  ['banana', 'Banana', 'satellite', KIA, -1.1810, 36.7580],
  ['kinoo', 'Kinoo', 'satellite', KIA, -1.2570, 36.6970],
  ['kabete', 'Kabete', 'satellite', KIA, -1.2450, 36.7130],
  ['wangige', 'Wangige', 'satellite', KIA, -1.2280, 36.7130],
  ['katani', 'Katani', 'satellite', MCK, -1.4090, 36.9720],
  ['kamulu', 'Kamulu', 'satellite', MCK, -1.2610, 37.0080]
];

export const DEFAULT_LOCATIONS: LocationArea[] = SEEDS.map(
  ([id, name, zone, county, lat, lng, popular, image]) => ({
    id,
    name,
    zone,
    county,
    coordinates: { lat, lng },
    popular: popular ?? false,
    active: true,
    ...(image ? { image } : {})
  })
);
