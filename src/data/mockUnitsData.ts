import { PropertyHouseUnit } from '../types';

export const INITIAL_PROPERTY_UNITS: Record<string, PropertyHouseUnit[]> = {
  'prop-1': [
    {
      id: 'u-101',
      propertyId: 'prop-1',
      unitNumber: 'Apt 101',
      houseType: 'Two Bedroom',
      rentKsh: 65000,
      depositKsh: 65000,
      status: 'Occupied',
      tenantName: 'Brian Omondi',
      tenantPhone: '+254 712 111 222',
      leaseEnd: '2026-12-15',
      floor: 1,
    },
    {
      id: 'u-102',
      propertyId: 'prop-1',
      unitNumber: 'Apt 102',
      houseType: 'Two Bedroom',
      rentKsh: 65000,
      depositKsh: 65000,
      status: 'Occupied',
      tenantName: 'Wanjiku Mwangi',
      tenantPhone: '+254 722 333 444',
      leaseEnd: '2026-10-30',
      floor: 1,
    },
    {
      id: 'u-103',
      propertyId: 'prop-1',
      unitNumber: 'Apt 103',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Vacant - Ready for Viewing',
      floor: 1,
      unitImages: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=800&q=80',
      ],
      unitVideoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-modern-apartment-living-room-tour-41581-large.mp4',
      unitVideoDurationSeconds: 85,
    },
    {
      id: 'u-201',
      propertyId: 'prop-1',
      unitNumber: 'Apt 201',
      houseType: 'Two Bedroom',
      rentKsh: 65000,
      depositKsh: 65000,
      status: 'Occupied',
      tenantName: 'Mary Njeri',
      tenantPhone: '+254 733 555 666',
      leaseEnd: '2027-01-20',
      floor: 2,
    },
    {
      id: 'u-202',
      propertyId: 'prop-1',
      unitNumber: 'Apt 202',
      houseType: 'One Bedroom',
      rentKsh: 50000,
      depositKsh: 50000,
      status: 'Occupied',
      tenantName: 'David Kimani',
      tenantPhone: '+254 701 777 888',
      leaseEnd: '2026-11-10',
      floor: 2,
    },
    {
      id: 'u-203',
      propertyId: 'prop-1',
      unitNumber: 'Apt 203',
      houseType: 'Two Bedroom',
      rentKsh: 65000,
      depositKsh: 65000,
      status: 'Vacant - Ready for Viewing',
      floor: 2,
    },
    {
      id: 'u-301',
      propertyId: 'prop-1',
      unitNumber: 'Apt 301',
      houseType: 'Two Bedroom',
      rentKsh: 68000,
      depositKsh: 68000,
      status: 'Occupied',
      tenantName: 'Grace Achieng',
      tenantPhone: '+254 714 999 000',
      leaseEnd: '2026-09-30',
      floor: 3,
    },
    {
      id: 'u-302',
      propertyId: 'prop-1',
      unitNumber: 'Apt 302',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Cleaning in Progress',
      floor: 3,
    },
    {
      id: 'u-401',
      propertyId: 'prop-1',
      unitNumber: 'Apt 401',
      houseType: 'Two Bedroom',
      rentKsh: 70000,
      depositKsh: 70000,
      status: 'Occupied',
      tenantName: 'Alex Mwangi',
      tenantPhone: '+254 725 123 456',
      leaseEnd: '2027-02-14',
      floor: 4,
    },
    {
      id: 'u-402',
      propertyId: 'prop-1',
      unitNumber: 'Apt 402',
      houseType: 'Three Bedroom',
      rentKsh: 85000,
      depositKsh: 85000,
      status: 'Occupied',
      tenantName: 'Fatuma Ali',
      tenantPhone: '+254 736 654 321',
      leaseEnd: '2026-08-31',
      floor: 4,
    },
  ],
  'prop-2': [
    {
      id: 'u-p6a',
      propertyId: 'prop-2',
      unitNumber: 'Penthouse 6A',
      houseType: 'Three Bedroom',
      rentKsh: 140000,
      depositKsh: 140000,
      status: 'Occupied',
      tenantName: 'Lord Edward Harrison',
      tenantPhone: '+254 700 888 999',
      leaseEnd: '2027-04-10',
      floor: 6,
    },
    {
      id: 'u-p6b',
      propertyId: 'prop-2',
      unitNumber: 'Penthouse 6B',
      houseType: 'Three Bedroom',
      rentKsh: 140000,
      depositKsh: 140000,
      status: 'Vacant - Ready for Viewing',
      floor: 6,
    },
    {
      id: 'u-p5a',
      propertyId: 'prop-2',
      unitNumber: 'Apt 5A',
      houseType: 'Three Bedroom',
      rentKsh: 120000,
      depositKsh: 120000,
      status: 'Occupied',
      tenantName: 'Standard Chartered Expat',
      tenantPhone: '+254 711 222 333',
      leaseEnd: '2027-03-15',
      floor: 5,
    },
    {
      id: 'u-p5b',
      propertyId: 'prop-2',
      unitNumber: 'Apt 5B',
      houseType: 'Three Bedroom',
      rentKsh: 120000,
      depositKsh: 120000,
      status: 'Occupied',
      tenantName: 'Safaricom Executive',
      tenantPhone: '+254 722 444 555',
      leaseEnd: '2026-12-01',
      floor: 5,
    },
    {
      id: 'u-p4a',
      propertyId: 'prop-2',
      unitNumber: 'Apt 4A',
      houseType: 'Two Bedroom',
      rentKsh: 95000,
      depositKsh: 95000,
      status: 'Occupied',
      tenantName: 'Dr. Peter Njoroge',
      tenantPhone: '+254 733 666 777',
      leaseEnd: '2026-10-15',
      floor: 4,
    },
    {
      id: 'u-p4b',
      propertyId: 'prop-2',
      unitNumber: 'Apt 4B',
      houseType: 'Two Bedroom',
      rentKsh: 95000,
      depositKsh: 95000,
      status: 'Maintenance / Repairs',
      floor: 4,
    },
  ],
  'prop-3': [
    {
      id: 'u-c1',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 1',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Occupied',
      tenantName: 'Lucy Mutua',
      tenantPhone: '+254 712 999 888',
      leaseEnd: '2026-11-20',
      floor: 1,
    },
    {
      id: 'u-c2',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 2',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Occupied',
      tenantName: 'Mark Kiptoo',
      tenantPhone: '+254 722 888 777',
      leaseEnd: '2026-12-30',
      floor: 1,
    },
    {
      id: 'u-c3',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 3',
      houseType: 'One Bedroom',
      rentKsh: 45000,
      depositKsh: 45000,
      status: 'Vacant - Ready for Viewing',
      floor: 1,
    },
    {
      id: 'u-c4',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 4',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Occupied',
      tenantName: 'Sarah Chebet',
      tenantPhone: '+254 733 777 666',
      leaseEnd: '2027-01-10',
      floor: 1,
    },
    {
      id: 'u-c5',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 5',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Vacant - Ready for Viewing',
      floor: 1,
    },
    {
      id: 'u-c6',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 6',
      houseType: 'One Bedroom',
      rentKsh: 45000,
      depositKsh: 45000,
      status: 'Occupied',
      tenantName: 'Samuel Otieno',
      tenantPhone: '+254 701 666 555',
      leaseEnd: '2026-09-15',
      floor: 1,
    },
    {
      id: 'u-c7',
      propertyId: 'prop-3',
      unitNumber: 'Cottage 7',
      houseType: 'Studio',
      rentKsh: 35000,
      depositKsh: 35000,
      status: 'Cleaning in Progress',
      floor: 1,
    },
  ],
};

export function getUnitsForProperty(propertyId: string, defaultBasePrice: number = 40000): PropertyHouseUnit[] {
  if (INITIAL_PROPERTY_UNITS[propertyId]) {
    return INITIAL_PROPERTY_UNITS[propertyId];
  }
  
  // Auto-generate consistent units for any other property
  const unitTypes: ('Studio' | 'One Bedroom' | 'Two Bedroom' | 'Three Bedroom')[] = ['Studio', 'One Bedroom', 'Two Bedroom', 'Three Bedroom'];
  const generated: PropertyHouseUnit[] = [];
  
  for (let i = 1; i <= 8; i++) {
    const isOccupied = i % 4 !== 0;
    const isCleaning = i === 4;
    const type = unitTypes[(i - 1) % unitTypes.length];
    const multiplier = type === 'Studio' ? 0.7 : type === 'One Bedroom' ? 1 : type === 'Two Bedroom' ? 1.4 : 1.8;
    const price = Math.round((defaultBasePrice * multiplier) / 1000) * 1000;
    
    generated.push({
      id: `u-gen-${propertyId}-${i}`,
      propertyId,
      unitNumber: `House ${100 + i}`,
      houseType: type,
      rentKsh: price,
      depositKsh: price,
      status: isOccupied ? 'Occupied' : isCleaning ? 'Cleaning in Progress' : 'Vacant - Ready for Viewing',
      tenantName: isOccupied ? `Tenant ${i} (${['Kipchoge', 'Nduku', 'Kamau', 'Amina', 'Omondi'][i % 5]})` : undefined,
      tenantPhone: isOccupied ? `+254 7${(10000000 + i * 333333).toString().substring(0, 8)}` : undefined,
      leaseEnd: isOccupied ? '2026-12-31' : undefined,
      floor: Math.ceil(i / 2),
      unitImages: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=800&q=80'
      ],
    });
  }
  
  return generated;
}

export function calculatePropertyStats(units: PropertyHouseUnit[]) {
  const total = units.length;
  const occupied = units.filter(u => u.status === 'Occupied').length;
  const vacantReady = units.filter(u => u.status === 'Vacant - Ready for Viewing').length;
  const cleaning = units.filter(u => u.status === 'Cleaning in Progress').length;
  const maintenance = units.filter(u => u.status === 'Maintenance / Repairs').length;
  /**
   * Units a hunter could actually be shown.
   *
   * Cleaning counts — it is lettable within days, and the unit filter in the
   * landlord console already groups it with vacant. Maintenance does not: a
   * unit under repair cannot be viewed, and counting it as vacant told a
   * caretaker they had a house to show that they did not. It is reported
   * separately as `maintenance`.
   */
  const vacantTotal = vacantReady + cleaning;
  const totalMonthlyRent = units.reduce((acc, u) => u.status === 'Occupied' ? acc + u.rentKsh : acc, 0);
  const potentialMonthlyRent = units.reduce((acc, u) => acc + u.rentKsh, 0);
  const occupancyPercentage = total > 0 ? Math.round((occupied / total) * 100) : 0;
  
  const prices = units.map(u => u.rentKsh);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  return {
    total,
    occupied,
    vacantReady,
    cleaning,
    maintenance,
    vacantTotal,
    totalMonthlyRent,
    potentialMonthlyRent,
    occupancyPercentage,
    minPrice,
    maxPrice
  };
}
