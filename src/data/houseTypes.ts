import { HouseTypeDef } from '../types';

/**
 * Seed house types. The live, admin-edited set is `houseTypes` on AppContext;
 * this is only what a fresh browser starts with.
 */
export const DEFAULT_HOUSE_TYPES: HouseTypeDef[] = [
  { id: 'studio', name: 'Studio', icon: '🛏️', order: 1, active: true, image: '/listings/1522708323590-d24dbb6b0267-1024.webp' },
  { id: 'bedsitter', name: 'Bedsitter', icon: '🏠', order: 0, active: true, image: '/listings/1502672260266-1c1ef2d93688-1024.webp' },
  { id: 'one_bedroom', name: 'One Bedroom', icon: '🔑', order: 2, active: true, image: '/listings/1560448204-e02f11c3d0e2-1024.webp' },
  { id: 'two_bedroom', name: 'Two Bedroom', icon: '🛋️', order: 3, active: true, image: '/listings/1512917774080-9991f1c4c750-1024.webp' },
  { id: 'three_bedroom', name: 'Three Bedroom', icon: '✨', order: 4, active: true, image: '/listings/1600585154340-be6161a56a0c-1024.webp' },
  { id: 'maisonette', name: 'Maisonette', icon: '🏡', order: 5, active: true, image: '/listings/1568605117036-5fe5e7bab0b7-1024.webp' },
  { id: 'villa', name: 'Villa', icon: '🏰', order: 6, active: true, image: '/listings/1600596542815-ffad4c1539a9-1024.webp' },
  { id: 'apartment', name: 'Apartment', icon: '🏢', order: 7, active: true, image: '/listings/1542314831-068cd1dbfeeb-1024.webp' }
];
