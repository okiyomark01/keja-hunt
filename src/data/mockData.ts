import { Property, CaretakerInfo, LandlordInfo, ChatMessage, ChatConversation, HotRequest, SiteReview } from '../types';

import { DEFAULT_LOCATIONS } from './nairobiLocations';

/** @deprecated Read `locations` from AppContext — this is the unedited seed. */
export const LOCATIONS = DEFAULT_LOCATIONS;

export const CARETAKERS: CaretakerInfo[] = [
  {
    id: 'c1',
    name: 'Juma Omondi',
    phone: '+254 712 345 678',
    whatsapp: '254712345678',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    rating: 4.9,
    reviewsCount: 42,
    propertiesManaged: 8,
    verified: true,
    joinedYear: '2021',
    responseTime: '< 15 mins'
  },
  {
    id: 'c2',
    name: 'Samuel Mwangi',
    phone: '+254 722 987 654',
    whatsapp: '254722987654',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    rating: 4.8,
    reviewsCount: 38,
    propertiesManaged: 5,
    verified: true,
    joinedYear: '2020',
    responseTime: '< 30 mins'
  },
  {
    id: 'c3',
    name: 'Faith Wanjiku',
    phone: '+254 733 456 789',
    whatsapp: '254733456789',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
    rating: 4.95,
    reviewsCount: 64,
    propertiesManaged: 12,
    verified: true,
    joinedYear: '2019',
    responseTime: '< 10 mins'
  }
];

export const LANDLORDS: LandlordInfo[] = [
  {
    id: 'l1',
    name: 'Dr. James Kariuki',
    phone: '+254 720 111 222',
    companyName: 'Kariuki Heights Ltd',
    avatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    verified: true,
    propertiesListed: 14,
    rating: 4.9,
    joinedYear: '2018'
  },
  {
    id: 'l2',
    name: 'Amina Hassan',
    phone: '+254 711 333 444',
    companyName: 'Safari Residency Homes',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=200&q=80',
    verified: true,
    propertiesListed: 9,
    rating: 4.85,
    joinedYear: '2019'
  }
];

export const PROPERTIES: Property[] = [
  {
    id: 'prop-1',
    title: 'Modern 2 Bedroom Master En-Suite Apartment with Balcony',
    description: 'Ultra-modern 2 bedroom apartment located in the heart of Kilimani along Rose Avenue. Features expansive floor-to-ceiling windows, high-speed lifts, continuous borehole water supply, backup generator for full apartment, rooftop lounge, and 24/7 manned security with CCTV.',
    priceKsh: 65000,
    depositKsh: 65000,
    serviceChargeKsh: 5000,
    location: {
      area: 'Kilimani',
      county: 'Nairobi',
      street: 'Rose Avenue, off Denis Pritt Rd',
      coordinates: { lat: -1.2901, lng: 36.7865 },
      nearbyLandmarks: [
        { name: 'Yaya Centre Mall', distance: '400 meters (5 min walk)', category: 'Shopping' },
        { name: 'Nairobi Women Hospital', distance: '1.2 km', category: 'Health' },
        { name: 'Kilimani Primary Matatu Stage', distance: '200 meters', category: 'Transport' }
      ]
    },
    type: 'Two Bedroom',
    bedrooms: 2,
    bathrooms: 2,
    squareMeters: 110,
    buildingName: 'Rosewood Heights Tower',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 6,
    totalUnitsInBuilding: 24,
    unitInventory: [
      { houseType: 'Two Bedroom', totalUnits: 10, availableUnits: 3, rentKsh: 65000 },
      { houseType: 'One Bedroom', totalUnits: 8, availableUnits: 2, rentKsh: 45000 },
      { houseType: 'Studio', totalUnits: 6, availableUnits: 1, rentKsh: 30000 }
    ],
    images: [
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1512918728675-ed5a9ecdebfd?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1560185127-6ed189bf02f4?auto=format&fit=crop&w=1200&q=80'
    ],
    virtualTour360Url: 'https://my.matterport.com/show/?m=example360',
    videoTourUrl: 'https://assets.mixkit.co/videos/4029/4029-720.mp4',
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Backup Generator',
      'High Speed Lift',
      'Swimming Pool',
      'Gym',
      'Fibre Internet Ready',
      'CCTV & 24/7 Security',
      'Balcony',
      'Solar Water Heater',
      'DSTV / Cable Ready'
    ],
    houseDetails: {
      floorNumber: 4,
      totalFloors: 12,
      furnishing: 'Unfurnished',
      parkingSpaces: 2,
      petsAllowed: true,
      availableFrom: '2026-08-15'
    },
    unitLayout: [
      'Master bedroom with en-suite',
      'Second bedroom with built-in wardrobe',
      'Living & dining area',
      'Fitted kitchen with pantry',
      'Guest bathroom',
      'Balcony overlooking the courtyard'
    ],
    floorPlans: [
      {
        title: '2 Bed En-Suite Layout',
        image: 'https://images.unsplash.com/photo-1600585154526-990dced4db0d?auto=format&fit=crop&w=800&q=80',
        size: '110 Sq. Meters'
      }
    ],
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-07-28'
  },
  {
    id: 'prop-2',
    title: 'Luxury 3 Bedroom Penthouse + SQ in Westlands',
    description: 'Exquisite penthouse apartment in Westlands overlooking the Nairobi skyline. Features private elevator entrance, expansive balcony with panoramic views, smart lock keyless entry, fully fitted open-plan kitchen with cooker & oven, separate Servant Quarter (SQ), swimming pool, and heated sauna.',
    priceKsh: 140000,
    depositKsh: 140000,
    serviceChargeKsh: 10000,
    location: {
      area: 'Westlands',
      county: 'Nairobi',
      street: 'Muthangari Drive, off Wayaki Way',
      coordinates: { lat: -1.2676, lng: 36.8122 },
      nearbyLandmarks: [
        { name: 'Sarit Centre', distance: '700 meters', category: 'Shopping' },
        { name: 'Westgate Shopping Mall', distance: '1.1 km', category: 'Shopping' },
        { name: 'Mwai Kibaki Way Highway Entry', distance: '300 meters', category: 'Transport' }
      ]
    },
    type: 'Three Bedroom',
    bedrooms: 3,
    bathrooms: 3.5,
    squareMeters: 220,
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80'
    ],
    videoTourUrl: 'https://assets.mixkit.co/videos/3111/3111-720.mp4',
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Backup Generator',
      'SQ Included',
      'Swimming Pool',
      'Gym & Sauna',
      'Fibre Internet Ready',
      'Electric Fence',
      'Intercom & CCTV',
      'Barbecue Rooftop'
    ],
    houseDetails: {
      floorNumber: 10,
      totalFloors: 10,
      furnishing: 'Semi-Furnished',
      parkingSpaces: 2,
      petsAllowed: true,
      availableFrom: '2026-08-01'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[1],
    createdAt: '2026-07-20'
  },
  {
    id: 'prop-3',
    title: 'Spacious Studio Apartment in Ruaka Town',
    buildingName: 'Ruaka Court Studios',
    description: 'Charming and bright studio unit ideal for young professionals or students. Located 5 minutes drive from Two Rivers Mall. Includes fitted wardrobe, instant shower, private balcony, security guarding, and unlimited fiber internet connection.',
    priceKsh: 18000,
    depositKsh: 18000,
    serviceChargeKsh: 2000,
    location: {
      area: 'Ruaka',
      county: 'Kiambu',
      street: 'Limuru Road, Near Joyland',
      coordinates: { lat: -1.2064, lng: 36.7788 },
      nearbyLandmarks: [
        { name: 'Two Rivers Mall', distance: '1.5 km', category: 'Shopping' },
        { name: 'Ruaka Stage / Bypass', distance: '250 meters', category: 'Transport' },
        { name: 'Gertrudes Children Hospital', distance: '1.8 km', category: 'Health' }
      ]
    },
    type: 'Studio',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 38,
    images: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Borehole',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Fibre Internet Ready',
      'CCTV & Guard',
      'Instant Shower',
      'Token Electricity',
      'Balcony'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-01'
  },
  {
    id: 'prop-4',
    title: '5 Bedroom Luxury Villa in Karen Estate with Swimming Pool',
    description: 'Serene standalone double-story villa situated on 0.5 acres in Karen. Features double height ceiling lounge, manicured lawn, gazebo, servant quarters for two, solar water heating, biometric security system, and perimeter electric fence.',
    priceKsh: 280000,
    depositKsh: 280000,
    serviceChargeKsh: 15000,
    location: {
      area: 'Karen',
      county: 'Nairobi',
      street: 'Dagoretti Road, Near Karen Hub',
      coordinates: { lat: -1.3204, lng: 36.7029 },
      nearbyLandmarks: [
        { name: 'The Hub Karen', distance: '1.0 km', category: 'Shopping' },
        { name: 'Karen Hospital', distance: '2.5 km', category: 'Health' },
        { name: 'Brookhouse School', distance: '3.2 km', category: 'Education' }
      ]
    },
    type: 'Villa',
    bedrooms: 5,
    bathrooms: 5.5,
    squareMeters: 450,
    images: [
      'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Postpaid',
    amenities: [
      'Private Garden',
      'Swimming Pool',
      'Double SQ',
      'Solar Heating',
      'Electric Fence',
      'Generator',
      'Borehole Water',
      'Carport for 4'
    ],
    houseDetails: {
      floorNumber: 0,
      totalFloors: 2,
      furnishing: 'Unfurnished',
      parkingSpaces: 4,
      petsAllowed: true,
      availableFrom: '2026-09-01'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[1],
    createdAt: '2026-07-15'
  },
  {
    id: 'prop-5',
    title: 'Affordable 1 Bedroom Apartment in South B',
    buildingName: 'Mariakani View Apartments',
    description: 'Clean and secure 1 bedroom unit in South B near Mariakani Estate. Tile flooring, spacious living area, ample water storage tanks, secure compound with night security guard. Walking distance to South B Shopping Centre.',
    priceKsh: 26000,
    depositKsh: 26000,
    serviceChargeKsh: 1500,
    location: {
      area: 'South B',
      county: 'Nairobi',
      street: 'Kapiti Road, near Mater Hospital',
      coordinates: { lat: -1.3115, lng: 36.8378 },
      nearbyLandmarks: [
        { name: 'Mater Misericordiae Hospital', distance: '300 meters', category: 'Health' },
        { name: 'Capital Centre Mall', distance: '900 meters', category: 'Shopping' }
      ]
    },
    type: 'One Bedroom',
    bedrooms: 1,
    bathrooms: 1,
    squareMeters: 55,
    images: [
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Water Tank',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Prepaid Token',
      'Water Tank Storage',
      'Fibre Internet Ready',
      '24/7 Security Guard',
      'CCTV'
    ],
    houseDetails: {
      floorNumber: 3,
      totalFloors: 6,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[0],
    createdAt: '2026-07-30'
  },
  {
    id: 'prop-6',
    title: 'Newly Built 4 Bedroom Maisonette in Ruiru (Kimbo)',
    description: 'Gorgeous 4 bedroom maisonette inside a gated community in Ruiru. Master en-suite, separate dining room, modern kitchen cabinets, private perimeter wall, solar water heater, and 10,000L water tank storage.',
    priceKsh: 55000,
    depositKsh: 55000,
    serviceChargeKsh: 3000,
    location: {
      area: 'Ruiru',
      county: 'Kiambu',
      street: 'Thika Superhighway, Kimbo exit',
      coordinates: { lat: -1.1462, lng: 36.9602 },
      nearbyLandmarks: [
        { name: 'Kenyatta University', distance: '3.5 km', category: 'Education' },
        { name: 'Unicity Mall', distance: '2.8 km', category: 'Shopping' }
      ]
    },
    type: 'Maisonette',
    bedrooms: 4,
    bathrooms: 3.5,
    squareMeters: 180,
    images: [
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Borehole',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Gated Community',
      'Borehole Water',
      'Solar Water Heating',
      'Private Compound',
      'Token Meter',
      'Cabro Paved Driveway'
    ],
    houseDetails: {
      floorNumber: 0,
      totalFloors: 2,
      furnishing: 'Unfurnished',
      parkingSpaces: 3,
      petsAllowed: true,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-02'
  },
  {
    id: 'prop-7',
    title: 'Budget Single Room for Students in Roysambu',
    description: 'Affordable, clean single room located in Roysambu near USIU & TRM. Features tiled floor, constant borehole water supply, prepaid token electricity meter, shared modern washrooms, and 24/7 caretaker security.',
    priceKsh: 2500,
    depositKsh: 2500,
    serviceChargeKsh: 300,
    location: {
      area: 'Roysambu',
      county: 'Nairobi',
      street: 'Lumumba Drive, near TRM Stage',
      coordinates: { lat: -1.2185, lng: 36.8872 },
      nearbyLandmarks: [
        { name: 'TRM Mall', distance: '300 meters', category: 'Shopping' },
        { name: 'USIU Africa', distance: '1.2 km', category: 'Education' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 18,
    images: [
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Borehole',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Token Electricity',
      'Catering / Wifi Ready',
      'Caretaker Onsite'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 0,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-03'
  },
  {
    id: 'prop-8',
    title: 'Cozy Self-Contained Bedsitter in Kahawa West',
    description: 'Spacious self-contained bedsitter unit with private balcony, fitted kitchenette with sink, hot instant shower, and reliable borehole water. Located 2 minutes walk from Kahawa West stage.',
    priceKsh: 4500,
    depositKsh: 4500,
    serviceChargeKsh: 500,
    location: {
      area: 'Kahawa West',
      county: 'Nairobi',
      street: 'Kamiti Road, near Farmers Choice Stage',
      coordinates: { lat: -1.1852, lng: 36.8920 },
      nearbyLandmarks: [
        { name: 'Kenyatta University', distance: '2.5 km', category: 'Education' },
        { name: 'Kahawa West Bus Park', distance: '150 meters', category: 'Transport' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 25,
    images: [
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Instant Shower',
      'Private Balcony',
      'Borehole Water',
      'Token Electricity',
      'CCTV'
    ],
    houseDetails: {
      floorNumber: 1,
      totalFloors: 4,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-04'
  },
  {
    id: 'prop-9',
    title: 'Modern Self-Contained Bedsitter in Kasarani (Seasons Stage)',
    description: 'Spacious self-contained bedsitter in Kasarani near Seasons Stage. Features continuous 24/7 borehole water, private instant shower, kitchen sink with cabinets, prepaid token meter, fiber internet connection, and 24/7 CCTV security.',
    priceKsh: 7000,
    depositKsh: 7000,
    serviceChargeKsh: 500,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'Kasarani - Mwiki Road, near Seasons',
      coordinates: { lat: -1.2222, lng: 36.8973 },
      nearbyLandmarks: [
        { name: 'Kasarani Sports Stadium', distance: '1.0 km', category: 'Sports' },
        { name: 'Seasons Matatu Stage', distance: '150 meters', category: 'Transport' },
        { name: 'PAC University', distance: '800 meters', category: 'Education' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 28,
    buildingName: 'Seasons Plaza Court',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 2,
    totalUnitsInBuilding: 20,
    images: [
      'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Fibre Internet Ready',
      'CCTV & 24/7 Security',
      'Balcony'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-05'
  },
  {
    id: 'prop-10',
    title: 'Affordable Executive Bedsitter in Kasarani Hunters',
    description: 'Neat and cozy self-contained bedsitter in Kasarani Hunters estate. Tiled floor, private balcony, secure compound, continuous borehole water supply, and token meter.',
    priceKsh: 6500,
    depositKsh: 6500,
    serviceChargeKsh: 500,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'Hunters Estate, off Kasarani Road',
      coordinates: { lat: -1.2210, lng: 36.8990 },
      nearbyLandmarks: [
        { name: 'Kasarani Police Station', distance: '500 meters', category: 'Services' },
        { name: 'Thika Road Mall (TRM)', distance: '2.5 km', category: 'Shopping' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 24,
    images: [
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Fibre Internet Ready'
    ],
    houseDetails: {
      floorNumber: 1,
      totalFloors: 4,
      furnishing: 'Unfurnished',
      parkingSpaces: 0,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-06'
  },
  {
    id: 'prop-11',
    title: 'Modern 1 Bedroom Apartment in Kasarani Clay City',
    description: 'Charming 1 bedroom apartment in Kasarani Clay City. Features large living space, tiled floors, balcony with great views, borehole water 24/7, token meter, and ample parking space.',
    priceKsh: 14000,
    depositKsh: 14000,
    serviceChargeKsh: 1000,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'Clay City, Kasarani',
      coordinates: { lat: -1.2235, lng: 36.8950 },
      nearbyLandmarks: [
        { name: 'Sportsview Hotel Kasarani', distance: '600 meters', category: 'Hospitality' }
      ]
    },
    type: 'One Bedroom',
    bedrooms: 1,
    bathrooms: 1,
    squareMeters: 45,
    images: [
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Token Electricity',
      'Fibre Internet Ready',
      'Balcony',
      'Parking'
    ],
    houseDetails: {
      floorNumber: 3,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-04'
  },
  {
    id: 'prop-12',
    title: 'Spacious 2 Bedroom Apartment in Kasarani Sunton',
    description: 'Comfortable 2 bedroom apartment in Kasarani Sunton. Master en-suite, spacious kitchen with pantry, high security with CCTV and night guard, continuous water, and paved driveway.',
    priceKsh: 22000,
    depositKsh: 22000,
    serviceChargeKsh: 1500,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'Sunton Road, Kasarani',
      coordinates: { lat: -1.2250, lng: 36.8980 },
      nearbyLandmarks: [
        { name: 'St. Francis Community Hospital', distance: '900 meters', category: 'Health' }
      ]
    },
    type: 'Two Bedroom',
    bedrooms: 2,
    bathrooms: 2,
    squareMeters: 80,
    images: [
      'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Token Electricity',
      'CCTV & 24/7 Security',
      'Balcony',
      'Parking'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 4,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: true,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-03'
  },
  {
    id: 'prop-13',
    title: 'Modern 1 Bedroom Apartment on Ngong Road',
    description: 'Bright and airy 1 bedroom apartment along Ngong Road near Adams Arcade. High-speed lift, backup generator, rooftop lounge, continuous water, and token electricity.',
    priceKsh: 32000,
    depositKsh: 32000,
    serviceChargeKsh: 2500,
    location: {
      area: 'Ngong Road',
      county: 'Nairobi',
      street: 'Ngong Road, near Adams Arcade',
      coordinates: { lat: -1.3005, lng: 36.7621 },
      nearbyLandmarks: [
        { name: 'Adams Arcade Shopping Centre', distance: '300 meters', category: 'Shopping' }
      ]
    },
    type: 'One Bedroom',
    bedrooms: 1,
    bathrooms: 1,
    squareMeters: 52,
    images: [
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'High Speed Lift',
      'Borehole Water',
      'Backup Generator',
      'CCTV & 24/7 Security'
    ],
    houseDetails: {
      floorNumber: 5,
      totalFloors: 8,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-02'
  },
  {
    id: 'prop-14',
    title: 'Gated Community 2 Bedroom House in Kitengela',
    description: 'Lovely 2 bedroom bungalow in a gated community in Kitengela. Private compound, solar water heating, borehole water, and 24-hour manned gate.',
    priceKsh: 20000,
    depositKsh: 20000,
    serviceChargeKsh: 1500,
    location: {
      area: 'Kitengela',
      county: 'Kajiado',
      street: 'Namanga Highway, Kitengela',
      coordinates: { lat: -1.4800, lng: 36.9583 },
      nearbyLandmarks: [
        { name: 'Kitengela Mall', distance: '1.2 km', category: 'Shopping' }
      ]
    },
    type: 'Two Bedroom',
    bedrooms: 2,
    bathrooms: 2,
    squareMeters: 85,
    images: [
      'https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Borehole',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Gated Community',
      'Solar Water Heater',
      'Borehole Water',
      'Private Compound'
    ],
    houseDetails: {
      floorNumber: 0,
      totalFloors: 1,
      furnishing: 'Unfurnished',
      parkingSpaces: 2,
      petsAllowed: true,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-01'
  },
  {
    id: 'prop-15',
    title: 'Executive 2 Bedroom En-Suite Apartment in South C',
    description: 'Luxurious 2 bedroom apartment in South C near Bellevue. Master en-suite, spacious balcony, continuous borehole water, high-speed lift, and backup generator.',
    priceKsh: 45000,
    depositKsh: 45000,
    serviceChargeKsh: 3000,
    location: {
      area: 'South C',
      county: 'Nairobi',
      street: 'Popo Road, South C',
      coordinates: { lat: -1.3190, lng: 36.8300 },
      nearbyLandmarks: [
        { name: 'The Ole Sereni Hotel', distance: '1.0 km', category: 'Hospitality' }
      ]
    },
    type: 'Two Bedroom',
    bedrooms: 2,
    bathrooms: 2,
    squareMeters: 95,
    images: [
      'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-09-12T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'High Speed Lift',
      'Borehole Water',
      'Backup Generator',
      'CCTV & 24/7 Security'
    ],
    houseDetails: {
      floorNumber: 4,
      totalFloors: 7,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-07-31'
  },
  {
    id: 'prop-16',
    title: 'Spacious Self-Contained Bedsitter in Kasarani Santon',
    description: 'Very clean bedsitter in Kasarani Santon estate. Includes tiled floor, kitchen cabinet, private instant hot shower, token electricity meter, and uninterrupted borehole water.',
    priceKsh: 6000,
    depositKsh: 6000,
    serviceChargeKsh: 400,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'Santon Road, Kasarani',
      coordinates: { lat: -1.2230, lng: 36.9010 },
      nearbyLandmarks: [
        { name: 'Santon Matatu Stage', distance: '100 meters', category: 'Transport' },
        { name: 'Kasarani Market', distance: '600 meters', category: 'Shopping' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 22,
    buildingName: 'Santon Comfort Apartments (5-Storey Blue & Grey Building)',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 2,
    totalUnitsInBuilding: 18,
    images: [
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'CCTV'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 0,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-07'
  },
  {
    id: 'prop-17',
    title: 'Executive Bedsitter near PAC University Kasarani',
    description: 'Modern bedsitter located 3 minutes walk to PAC University Kasarani. High security compound, tiled floor, instant shower, free internet connection, and prepaid token meter.',
    priceKsh: 7000,
    depositKsh: 7000,
    serviceChargeKsh: 500,
    location: {
      area: 'Kasarani',
      county: 'Nairobi',
      street: 'PAC University Way, Kasarani',
      coordinates: { lat: -1.2200, lng: 36.8960 },
      nearbyLandmarks: [
        { name: 'PAC University', distance: '200 meters', category: 'Education' },
        { name: 'Thika Road Mall', distance: '2.0 km', category: 'Shopping' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 26,
    buildingName: 'PAC Vista Residency (5-Storey Yellow/White Building)',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 4,
    totalUnitsInBuilding: 25,
    images: [
      'https://images.unsplash.com/photo-1570129477492-45c003edd2be?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: true,
    hotUntil: '2026-08-10T09:00:00Z',
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Fibre Internet Ready',
      'Balcony'
    ],
    houseDetails: {
      floorNumber: 3,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[1],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-08'
  },
  {
    id: 'prop-18',
    title: 'Self-Contained Student Bedsitter in Ruiru Town',
    description: 'Cozy and quiet student bedsitter in Ruiru town near Zetech University. Constant borehole water, instant shower, prepaid token meter, and 24-hour guard.',
    priceKsh: 5500,
    depositKsh: 5500,
    serviceChargeKsh: 300,
    location: {
      area: 'Ruiru',
      county: 'Kiambu',
      street: 'Station Road, Ruiru Town',
      coordinates: { lat: -1.1462, lng: 36.9602 },
      nearbyLandmarks: [
        { name: 'Zetech University Ruiru Campus', distance: '400 meters', category: 'Education' },
        { name: 'Ruiru Railway Station', distance: '300 meters', category: 'Transport' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 20,
    buildingName: 'Zetech Scholars Haven (4-Storey Maroon Building)',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 1,
    totalUnitsInBuilding: 16,
    images: [
      'https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Borehole',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Security Guard'
    ],
    houseDetails: {
      floorNumber: 1,
      totalFloors: 4,
      furnishing: 'Unfurnished',
      parkingSpaces: 0,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-08'
  },
  {
    id: 'prop-19',
    title: 'Modern Bedsitter in Ruaka (Joyland Stage)',
    description: 'Sleek self-contained bedsitter in Ruaka near Joyland. Tiled floor, private balcony, instant shower, token meter, and borehole water.',
    priceKsh: 7000,
    depositKsh: 7000,
    serviceChargeKsh: 500,
    location: {
      area: 'Ruaka',
      county: 'Kiambu',
      street: 'Joyland Road, Ruaka',
      coordinates: { lat: -1.2064, lng: 36.7788 },
      nearbyLandmarks: [
        { name: 'Two Rivers Mall', distance: '1.2 km', category: 'Shopping' },
        { name: 'Ruaka Stage', distance: '200 meters', category: 'Transport' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 24,
    buildingName: 'Joyland Heights (5-Storey Beige Building)',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 3,
    totalUnitsInBuilding: 22,
    images: [
      'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Fibre Internet Ready'
    ],
    houseDetails: {
      floorNumber: 2,
      totalFloors: 5,
      furnishing: 'Unfurnished',
      parkingSpaces: 1,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[2],
    landlord: LANDLORDS[1],
    createdAt: '2026-08-09'
  },
  {
    id: 'prop-20',
    title: 'Cozy Bedsitter in Roysambu Lumumba Drive',
    description: 'Neat bedsitter on Lumumba Drive Roysambu. Tiled floor, kitchen sink, instant shower, token meter, 24/7 borehole water, and high security.',
    priceKsh: 6500,
    depositKsh: 6500,
    serviceChargeKsh: 500,
    location: {
      area: 'Roysambu',
      county: 'Nairobi',
      street: 'Lumumba Drive, Roysambu',
      coordinates: { lat: -1.2185, lng: 36.8872 },
      nearbyLandmarks: [
        { name: 'TRM Mall', distance: '400 meters', category: 'Shopping' },
        { name: 'USIU Africa', distance: '1.0 km', category: 'Education' }
      ]
    },
    type: 'Bedsitter',
    bedrooms: 0,
    bathrooms: 1,
    squareMeters: 23,
    buildingName: 'Lumumba Heights Apartment (6-Storey Orange & White Building)',
    buildingExteriorImage: 'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
    availableUnitsCount: 2,
    totalUnitsInBuilding: 30,
    images: [
      'https://images.unsplash.com/photo-1567496898669-ee935f5f647a?auto=format&fit=crop&w=1200&q=80',
      'https://images.unsplash.com/photo-1554995207-c18c203602cb?auto=format&fit=crop&w=1200&q=80'
    ],
    verified: true,
    hot: false,
    waterSupply: 'Continuous 24/7',
    electricityMeter: 'Prepaid Token',
    amenities: [
      'Borehole Water',
      'Instant Shower',
      'Token Electricity',
      'Fibre Internet Ready'
    ],
    houseDetails: {
      floorNumber: 3,
      totalFloors: 6,
      furnishing: 'Unfurnished',
      parkingSpaces: 0,
      petsAllowed: false,
      availableFrom: 'Immediate'
    },
    caretaker: CARETAKERS[0],
    landlord: LANDLORDS[0],
    createdAt: '2026-08-09'
  }
];

export const MOCK_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'm1',
    senderId: 'c1',
    senderName: 'Juma Omondi (Caretaker)',
    senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    senderRole: 'caretaker',
    text: 'Jambo! Thanks for reaching out about Rose Avenue Kilimani. I am on site daily, so come through whenever suits you.',
    timestamp: '10:14 AM',
    seen: true
  },
  {
    id: 'm2',
    senderId: 'user-me',
    senderName: 'You',
    senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    senderRole: 'tenant',
    text: 'Habari Juma! Asante. Before I come, is the borehole water connected to the 4th floor unit?',
    timestamp: '10:16 AM',
    seen: true
  },
  {
    id: 'm3',
    senderId: 'c1',
    senderName: 'Juma Omondi (Caretaker)',
    senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    senderRole: 'caretaker',
    text: 'Ndiyo! We have a high-pressure booster pump system so 24/7 water is guaranteed. Just call when you are at the gate.',
    timestamp: '10:20 AM',
    seen: true
  }
];

export const MOCK_CONVERSATIONS: ChatConversation[] = [
  // --- TENANT CONVERSATIONS ---
  {
    id: 'conv-c1',
    participantId: 'c1',
    participantName: 'Juma Omondi',
    participantAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    participantRole: 'caretaker',
    participantPhone: '+254 712 345 678',
    propertyTitle: 'Rosewood Heights 2BR Kilimani',
    propertyId: 'prop-1',
    unreadCount: 1,
    lastMessageText: 'Ndiyo! Water is guaranteed 24/7. Just call when you are at the gate.',
    lastMessageTimestamp: '10:20 AM',
    targetRoles: ['tenant', 'admin'],
    messages: [
      {
        id: 'm1-1',
        senderId: 'c1',
        senderName: 'Juma Omondi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Jambo! Thanks for reaching out about Rose Avenue Kilimani. I am on site daily, so come through whenever suits you.',
        timestamp: '10:14 AM',
        seen: true
      },
      {
        id: 'm1-2',
        senderId: 'user-me',
        senderName: 'You',
        senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Habari Juma! Asante. Before I come, is the borehole water connected to the 4th floor unit?',
        timestamp: '10:16 AM',
        seen: true
      },
      {
        id: 'm1-3',
        senderId: 'c1',
        senderName: 'Juma Omondi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Ndiyo! We have a high-pressure booster pump system so 24/7 water is guaranteed. Just call when you are at the gate.',
        timestamp: '10:20 AM',
        seen: true
      }
    ]
  },
  {
    id: 'conv-c3',
    participantId: 'c3',
    participantName: 'Faith Wanjiku',
    participantAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
    participantRole: 'caretaker',
    participantPhone: '+254 733 456 789',
    propertyTitle: 'Ruaka Studio Units',
    propertyId: 'prop-3',
    unreadCount: 0,
    lastMessageText: 'The Studio B4 key is at the gate office whenever you arrive.',
    lastMessageTimestamp: '09:50 AM',
    targetRoles: ['tenant', 'admin'],
    messages: [
      {
        id: 'm3-1',
        senderId: 'c3',
        senderName: 'Faith Wanjiku (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Sasa! The Studio unit B4 on 2nd floor is open for inspection today.',
        timestamp: '09:45 AM',
        seen: true
      },
      {
        id: 'm3-2',
        senderId: 'user-me',
        senderName: 'You',
        senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Asante Faith! Does the rent of KSh 18,000 include garbage collection?',
        timestamp: '09:48 AM',
        seen: true
      },
      {
        id: 'm3-3',
        senderId: 'c3',
        senderName: 'Faith Wanjiku (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'The Studio B4 key is at the gate office whenever you arrive. Yes, garbage is free, water is prepaid token.',
        timestamp: '09:50 AM',
        seen: true
      }
    ]
  },
  {
    id: 'conv-c2',
    participantId: 'c2',
    participantName: 'Samuel Mwangi',
    participantAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    participantRole: 'caretaker',
    participantPhone: '+254 722 987 654',
    propertyTitle: 'Westlands Executive 3BR',
    propertyId: 'prop-2',
    unreadCount: 0,
    lastMessageText: 'Yes, 1 month deposit KSh 120,000 refundable upon lease end.',
    lastMessageTimestamp: 'Yesterday',
    targetRoles: ['tenant', 'admin'],
    messages: [
      {
        id: 'm2-1',
        senderId: 'c2',
        senderName: 'Samuel Mwangi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Karibu! We have 2 reserved basement parking slots for the 3 Bedroom unit.',
        timestamp: 'Yesterday 3:10 PM',
        seen: true
      },
      {
        id: 'm2-2',
        senderId: 'c2',
        senderName: 'Samuel Mwangi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Yes, 1 month deposit KSh 120,000 refundable upon lease end.',
        timestamp: 'Yesterday 3:15 PM',
        seen: true
      }
    ]
  },
  {
    id: 'conv-l1',
    participantId: 'l1',
    participantName: 'Dr. James Kariuki',
    participantAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
    participantRole: 'landlord',
    participantPhone: '+254 720 111 222',
    propertyTitle: 'Kariuki Heights Ltd',
    unreadCount: 0,
    lastMessageText: 'Thank you for inquiring about Kariuki Heights. Caretaker Juma handles physical key handovers.',
    lastMessageTimestamp: '3 days ago',
    targetRoles: ['tenant', 'admin'],
    messages: [
      {
        id: 'ml1-1',
        senderId: 'l1',
        senderName: 'Dr. James Kariuki (Landlord)',
        senderAvatar: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=200&q=80',
        senderRole: 'landlord',
        text: 'Thank you for inquiring about Kariuki Heights. Caretaker Juma handles physical key handovers.',
        timestamp: '3 days ago',
        seen: true
      }
    ]
  },

  // --- CARETAKER CONVERSATIONS (When logged in as Caretaker) ---
  {
    id: 'conv-t1',
    participantId: 't1',
    participantName: 'Brian Kiptoo',
    participantAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
    participantRole: 'tenant',
    participantPhone: '+254 712 990 011',
    propertyTitle: 'Rosewood Heights 2BR Unit 4B',
    unreadCount: 2,
    lastMessageText: 'Perfect, please confirm if water is continuous 24/7.',
    lastMessageTimestamp: '10:12 AM',
    targetRoles: ['caretaker', 'admin'],
    messages: [
      {
        id: 'mt1-1',
        senderId: 't1',
        senderName: 'Brian Kiptoo (Tenant)',
        senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Jambo Caretaker! I saw Rosewood Heights 2BR on keja-hunt and would like to come and see it.',
        timestamp: '10:05 AM',
        seen: true
      },
      {
        id: 'mt1-2',
        senderId: 'c1',
        senderName: 'Juma Omondi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Asante Kevin! I am at the block all day. Call me when you arrive and I will meet you at the main gate.',
        timestamp: '10:10 AM',
        seen: true
      },
      {
        id: 'mt1-3',
        senderId: 't1',
        senderName: 'Brian Kiptoo (Tenant)',
        senderAvatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Perfect, please confirm if water is continuous 24/7.',
        timestamp: '10:12 AM',
        seen: false
      }
    ]
  },
  {
    id: 'conv-t2',
    participantId: 't2',
    participantName: 'Mercy Chebet',
    participantAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    participantRole: 'tenant',
    participantPhone: '+254 723 112 233',
    propertyTitle: 'Rosewood Heights Studio 2A',
    unreadCount: 1,
    lastMessageText: 'Habari caretaker! Is Studio Unit 2A still available for viewing today?',
    lastMessageTimestamp: '08:30 AM',
    targetRoles: ['caretaker', 'admin'],
    messages: [
      {
        id: 'mt2-1',
        senderId: 't2',
        senderName: 'Mercy Chebet (Tenant)',
        senderAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Habari caretaker! Is Studio Unit 2A still available for viewing today?',
        timestamp: '08:30 AM',
        seen: false
      }
    ]
  },
  {
    id: 'conv-t3',
    participantId: 't3',
    participantName: 'Brian Ochieng',
    participantAvatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=200&q=80',
    participantRole: 'tenant',
    participantPhone: '+254 734 556 677',
    propertyTitle: 'Rosewood Heights 1BR Unit 3C',
    unreadCount: 0,
    lastMessageText: 'Gate is guarded 24/7 with CCTV and biometric keys.',
    lastMessageTimestamp: 'Yesterday',
    targetRoles: ['caretaker', 'admin'],
    messages: [
      {
        id: 'mt3-1',
        senderId: 't3',
        senderName: 'Brian Ochieng (Tenant)',
        senderAvatar: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=200&q=80',
        senderRole: 'tenant',
        text: 'Hi Juma, what time does the gate lock at night?',
        timestamp: 'Yesterday 4:00 PM',
        seen: true
      },
      {
        id: 'mt3-2',
        senderId: 'c1',
        senderName: 'Juma Omondi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Gate is guarded 24/7 with CCTV and biometric keys.',
        timestamp: 'Yesterday 4:05 PM',
        seen: true
      }
    ]
  },

  // --- LANDLORD CONVERSATIONS (When logged in as Landlord) ---
  {
    id: 'conv-lc1',
    participantId: 'c1',
    participantName: 'Juma Omondi (Caretaker)',
    participantAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
    participantRole: 'caretaker',
    participantPhone: '+254 712 345 678',
    propertyTitle: 'Rosewood Heights Kilimani',
    unreadCount: 0,
    lastMessageText: 'Daktari, water pump maintenance was completed this morning. All 24 units have full pressure.',
    lastMessageTimestamp: '09:00 AM',
    targetRoles: ['landlord', 'admin'],
    messages: [
      {
        id: 'mlc1-1',
        senderId: 'c1',
        senderName: 'Juma Omondi (Caretaker)',
        senderAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        senderRole: 'caretaker',
        text: 'Daktari, water pump maintenance was completed this morning. All 24 units have full pressure.',
        timestamp: '09:00 AM',
        seen: true
      }
    ]
  }
];

export const SITE_REVIEWS: SiteReview[] = [
  {
    id: 'sr-1',
    authorName: 'Dennis Mutiso',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    authorRole: 'Tenant',
    rating: 5,
    listingAccuracy: 'As listed',
    comment: 'Viewed four houses off keja-hunt and every single one matched its photos. No agent asked me for a viewing fee, which is the whole reason I stopped using the Facebook groups.',
    date: 'July 2026'
  },
  {
    id: 'sr-2',
    authorName: 'Amina Wanjiru',
    authorAvatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
    authorRole: 'Tenant',
    rating: 4,
    listingAccuracy: 'Mostly accurate',
    comment: 'The units are real and the caretakers pick up. One listing still showed as vacant after it had been taken, so give the caretaker a call before you travel across town.',
    date: 'June 2026'
  },
  {
    id: 'sr-3',
    authorName: 'Brian Kiptoo',
    authorAvatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
    authorRole: 'Tenant',
    rating: 5,
    listingAccuracy: 'As listed',
    comment: 'Search by borehole water and prepaid token actually works, and the water supply on the listing was true when I moved in. Found my place in Ruaka in nine days.',
    date: 'June 2026'
  },
  {
    id: 'sr-4',
    authorName: 'Dr. James Kariuki',
    authorAvatar: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=200&q=80',
    authorRole: 'Landlord',
    rating: 5,
    listingAccuracy: 'As listed',
    comment: 'Listing my vacant units takes minutes and the tenants who call have already seen the real photos and the real rent. Far fewer wasted viewings than before.',
    date: 'May 2026'
  },
  {
    id: 'sr-5',
    authorName: 'Grace Njeri',
    authorAvatar: 'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=200&q=80',
    authorRole: 'Tenant',
    rating: 3,
    listingAccuracy: 'Not as listed',
    comment: 'One block in Ruiru looked nothing like its photos — the compound was shared and there was no lift. Reported it and support pulled the listing the same week, so the process works, but check the building photo carefully.',
    date: 'May 2026'
  }
];

/**
 * Two applications waiting on the admin desk. Approving one starts its
 * {HOT_DURATION_DAYS}-day run immediately.
 */
export const MOCK_HOT_REQUESTS: HotRequest[] = [
  {
    id: 'feat-req-seed-1',
    propertyId: 'prop-3',
    propertyTitle: 'Spacious Studio Apartment in Ruaka Town',
    propertyArea: 'Ruaka',
    requestedByName: 'Faith Wanjiku',
    requestedAt: '2026-08-12T08:15:00.000Z',
    feeKsh: 2000,
    status: 'pending'
  },
  {
    id: 'feat-req-seed-2',
    propertyId: 'prop-5',
    propertyTitle: 'Affordable 1 Bedroom Apartment in South B',
    propertyArea: 'South B',
    requestedByName: 'Samuel Mwangi',
    requestedAt: '2026-08-11T16:40:00.000Z',
    feeKsh: 2000,
    status: 'pending'
  }
];
