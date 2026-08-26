import { SiteContent } from '../types';

export const DEFAULT_SITE_CONTENT: SiteContent = {
  header: {
    brandName: 'keja-hunt',
    tagline: 'Kenya’s Rental Marketplace',
    badgeText: '100% Zero Agent Fees • Verified Landlords & Caretakers',
    supportPhone: '+254 700 123 456',
    supportEmail: 'support@kejahunt.co.ke',
    showBadge: true
  },
  hero: {
    badgeText: '100% Zero Agent Fees • Verified Landlords & Caretakers',
    titlePrefix: 'Find Your Dream Home in',
    titleHighlight: 'Nairobi',
    titleSuffix: '& Beyond',
    description: 'Search thousands of verified apartments, bedsitters, studios, and luxury villas across Kilimani, Westlands, Karen, Ruaka, and major Kenyan towns.',
    bgImageUrl: 'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=2000&q=80',
    bgOpacityPct: 75,
    stats: [
      { number: '50,000+', label: 'Verified Properties', detail: 'In Nairobi & Towns' },
      { number: '12,000+', label: 'Verified Landlords', detail: 'Ownership Checked' },
      { number: '20,000+', label: 'Happy Tenants', detail: 'Zero Viewing Fees Paid' }
    ]
  },
  features: {
    sectionBadge: 'Platform Guarantees',
    sectionTitle: 'Why 200,000+ Kenyans Trust keja-hunt',
    sectionSubtitle: 'We eliminate real estate scammers, hidden viewing fees, and fake house photos.',
    items: [
      {
        id: 'feat-1',
        iconName: 'ShieldCheck',
        title: '100% Zero Viewing Fees',
        description: 'Never pay 2,000 KSh broker viewing fees again. All site tours with resident caretakers are completely free.',
        badge: 'Guaranteed'
      },
      {
        id: 'feat-[2]',
        iconName: 'Film',
        title: 'HD Video Unit Tours',
        description: 'Inspect exact door numbers, kitchen finishes, water pressure, and balcony views before traveling.',
        badge: 'Verified Video'
      },
      {
        id: 'feat-3',
        iconName: 'CheckCircle2',
        title: 'Title & Landlord Verified',
        description: 'Landlord identity, KRA PIN, and property ownership deeds are verified before listing approval.',
        badge: 'KRA Verified'
      },
      {
        id: 'feat-4',
        iconName: 'Droplets',
        title: '24/7 Water & Token Audits',
        description: 'Clear tags indicating continuous borehole supply, county water tanks, and prepaid token meters.',
        badge: 'Live Audits'
      }
    ]
  },
  locations: {
    sectionBadge: 'Top Suburbs',
    sectionTitle: 'Explore Popular Neighborhoods in Nairobi',
    sectionSubtitle: 'Discover high-demand residential areas with verified caretakers and convenient transport.'
  },
  howItWorks: {
    sectionBadge: 'Simple & Transparent',
    sectionTitle: 'How keja-hunt Works for Everyone',
    sectionSubtitle: 'Whether you are searching for your next home or managing a multi-storey apartment building.',
    tenantSteps: [
      {
        number: '01',
        title: 'Search & Watch HD Video Tours',
        description: 'Filter by budget, location, water supply, and house type. Watch real unit video walkthroughs.'
      },
      {
        number: '02',
        title: 'Call the Caretaker Directly',
        description: 'Every verified unit shows its on-site caretaker and their number. Ring them and arrange a free physical tour.'
      },
      {
        number: '03',
        title: 'Pay Direct via Verified M-Pesa',
        description: 'Pay deposit directly to verified landlord M-Pesa Till or Paybill with instant digital receipt.'
      }
    ],
    landlordSteps: [
      {
        number: '01',
        title: 'Register Story Building First',
        description: 'Add your property block name, total floors, county, location, and amenity specs.'
      },
      {
        number: '02',
        title: 'Upload Unit Videos & Door Numbers',
        description: 'Add individual vacant unit door numbers, rent rates, deposit, and video walkthroughs.'
      },
      {
        number: '03',
        title: 'Receive Direct Tenant Calls',
        description: 'Interested tenants reach your on-site caretaker straight from the listing — no middleman, no agent fees.'
      }
    ]
  },
  testimonials: {
    sectionBadge: 'Tenant Stories',
    sectionTitle: 'Loved by Thousands of Kenyan Renters',
    sectionSubtitle: 'Real reviews from verified tenants who found their homes without paying broker fees.',
    items: [
      {
        id: 'test-1',
        authorName: 'Achieng Omondi',
        role: 'Software Engineer',
        location: 'Kilimani, Nairobi',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
        rating: 5,
        comment: 'I saved over 6,000 KSh in viewing fees! Watched the unit video tour at night, called caretaker Samuel first thing in the morning, and saw the house by 10 AM.'
      },
      {
        id: 'test-2',
        authorName: 'David Mutua',
        role: 'Bank Analyst',
        location: 'Westlands, Nairobi',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
        rating: 5,
        comment: 'The water pressure tag was 100% accurate. Living in Kilimani now with 24/7 borehole water as advertised. Zero regrets.'
      },
      {
        id: 'test-3',
        authorName: 'Wanjiku Mwangi',
        role: 'Architect',
        location: 'Ruaka, Kiambu',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
        rating: 5,
        comment: 'As a landlord with 34 units in Ruaka, listing my story building took 5 minutes. All my vacant units were filled within 2 weeks!'
      }
    ]
  },
  faqs: {
    sectionBadge: 'Got Questions?',
    sectionTitle: 'Frequently Asked Questions',
    sectionSubtitle: 'Everything you need to know about house hunting and listing on keja-hunt.',
    items: [
      {
        id: 'faq-1',
        question: 'Are house viewings really 100% free?',
        answer: 'Yes! keja-hunt strictly prohibits any caretaker or broker from requesting viewing fees. If anyone asks for money prior to viewing, report them immediately.',
        category: 'Tenants'
      },
      {
        id: 'faq-2',
        question: 'How are landlords and caretakers verified?',
        answer: 'Our field compliance team physically visits each story building, verifies landlord KRA details and property ownership documents, and registers on-site caretakers.',
        category: 'General'
      },
      {
        id: 'faq-3',
        question: 'How do landlords list multi-storey apartment blocks?',
        answer: 'Landlords or caretakers create a Parent Building block first (e.g. 6-Storey Greenwood Heights), then upload specific unit door numbers and video tours.',
        category: 'Landlords'
      },
      {
        id: 'faq-4',
        question: 'Can I pay rent or deposit through M-Pesa?',
        answer: 'Yes, all verified properties feature direct M-Pesa Buy Goods Till or Paybill numbers attached directly to the landlord or management company account.',
        category: 'Tenants'
      }
    ]
  },
  ctaBanner: {
    badgeText: 'Property Owner & Caretaker Portal',
    title: 'Are You a Landlord or Caretaker in Kenya?',
    description: 'Fill vacant units 3x faster with zero agent commissions. Register your story building block today and manage unit video tours directly.',
    primaryBtnText: 'List Story Building First',
    secondaryBtnText: 'Talk to Compliance Team',
    bgImageUrl: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=1200&q=80'
  },
  footer: {
    companyName: 'keja-hunt',
    tagline: 'Kenya’s Rental Marketplace',
    description: 'Kenya’s award-winning rental marketplace. We eliminate fraudulent agent viewing fees and connect tenants directly with verified landlords and caretakers across Nairobi and major towns.',
    supportPhone: '+254 700 123 456',
    supportEmail: 'support@kejahunt.co.ke',
    officeLocation: '5th Floor, Greenhouse Building, Ngong Road, Nairobi',
    mpesaTillNumber: '889977 (keja-hunt Verified Ltd)',
    copyrightText: '© 2026 keja-hunt Kenya Ltd. All rights reserved.',
    socialLinks: {
      facebook: 'https://facebook.com',
      twitter: 'https://twitter.com',
      instagram: 'https://instagram.com',
      whatsapp: 'https://wa.me/254700123456'
    }
  },
  aboutPage: {
    heroTitle: 'Revolutionizing House Hunting in Kenya',
    heroSubtitle: 'keja-hunt was created to end fake house photos, expensive broker viewing fees, and fraudulent real estate scams in Nairobi and surrounding counties.',
    storyTitle: 'Our Journey & Impact',
    storyBody: 'Founded in Nairobi, keja-hunt connects over 200,000 tenants directly with verified on-site caretakers and property owners. By digitizing unit video tours and enforcing 100% zero viewing fee policies, we have saved Kenyan renters over 450 Million KSh in illegal agent charges.',
    missionTitle: 'Our Core Mission',
    missionBody: 'To provide every Kenyan with transparent, video-verified, and fee-free access to safe, quality housing.',
    visionTitle: 'Our Vision',
    visionBody: 'To become East Africa’s most trusted digital rental ecosystem for tenants, landlords, and property managers.'
  },
  contactPage: {
    title: 'Contact Customer Support & Compliance',
    subtitle: 'Our Nairobi compliance team is available Monday through Sunday from 7:00 AM to 8:00 PM.',
    phone: '+254 700 123 456',
    email: 'support@kejahunt.co.ke',
    officeAddress: '5th Floor, Greenhouse Building, Ngong Road, Nairobi, Kenya',
    workingHours: 'Mon - Sun: 7:00 AM - 8:00 PM (EAT)'
  }
};
