import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  profiles,
  organizations,
  properties,
  propertyMembers,
  roomTypes,
  rooms,
  reservations,
  serviceRequests,
  housekeepingTasks,
  maintenanceTickets,
  menuCategories,
  menuItems,
  foodOrders,
  foodOrderItems,
  inventoryItems,
  expenses,
  folioCharges,
  payments,
  knowledgeDocuments,
  transportProviders,
  travelListings,
  reviews,
  notifications,
  platformSettings,
} from './schema.ts';

let demoSeedPromise: Promise<string | null> | null = null;

export const DEMO_SLUG = 'himalayan-courtyard-demo';

export async function ensureDemoWorkspace(): Promise<string | null> {
  if (!demoSeedPromise) {
    demoSeedPromise = seedDemoWorkspaceInternal().catch((err) => {
      console.error('Demo workspace seed check failed:', err);
      demoSeedPromise = null;
      return null;
    });
  }
  return demoSeedPromise;
}

async function seedDemoWorkspaceInternal(): Promise<string | null> {
  const existing = await db
    .select({ id: properties.id })
    .from(properties)
    .where(eq(properties.slug, DEMO_SLUG))
    .limit(1);

  if (existing.length > 0) {
    return existing[0].id;
  }

  // Ensure default platform settings exist
  await db
    .insert(platformSettings)
    .values([
      {
        key: 'ai_limits',
        value: {
          enabled: true,
          dailyLimitPerProperty: 250,
          monthlyLimitPerProperty: 5000,
          maxGuestSessionMessages: 40,
          maxResponseLength: 600,
          maxFileSizeMb: 5,
        },
      },
      {
        key: 'feature_flags',
        value: {
          freeLaunchMode: true,
          zeroCommissionDirectBookings: true,
          voiceConciergeEnabled: true,
          travelMarketplaceEnabled: true,
          aiTravelPlannerEnabled: true,
        },
      },
    ])
    .onConflictDoNothing();

  // Create isolated demo owner profile
  const [demoOwner] = await db
    .insert(profiles)
    .values({
      uid: 'demo:pahuno-owner',
      email: 'demo-workspace@pahuno.example',
      fullName: 'Aarav Shrestha (Demo Host)',
      phone: '+977-1-4400000',
      role: 'hotel_owner',
      preferredLanguage: 'en',
    })
    .onConflictDoNothing()
    .returning();

  const ownerRow =
    demoOwner ||
    (
      await db
        .select()
        .from(profiles)
        .where(eq(profiles.uid, 'demo:pahuno-owner'))
        .limit(1)
    )[0];

  if (!ownerRow) return null;

  const [demoOrg] = await db
    .insert(organizations)
    .values({
      ownerId: ownerRow.id,
      name: 'PAHUNO Demonstration Hospitality Group',
      country: 'Nepal',
      currency: 'NPR',
      timezone: 'Asia/Kathmandu',
    })
    .returning();

  const [demoProp] = await db
    .insert(properties)
    .values({
      organizationId: demoOrg.id,
      slug: DEMO_SLUG,
      name: 'Himalayan Courtyard Sanctuary (Demo)',
      nepaliName: 'हिमालयन कोर्टयार्ड स्यान्चुअरी (डेमो)',
      propertyType: 'boutique_hotel',
      description:
        'An isolated demonstration boutique hotel in Kathmandu Valley showcasing PAHUNO OS, Room QR Guest Portal, Multilingual AI Concierge, Kitchen Display, and Direct Booking Engine. No real charges or reservations are processed in demo mode.',
      registrationNumber: 'DEMO-KTM-2026',
      ownerName: 'Aarav Shrestha (Demo)',
      contactPhone: '+977-1-4400000',
      contactEmail: 'demo-concierge@pahuno.example',
      country: 'Nepal',
      province: 'Bagmati Province',
      district: 'Kathmandu',
      municipality: 'Lalitpur Metropolitan City',
      address: 'Patan Heritage Lane, Lalitpur 44700, Nepal',
      latitude: 27.6727,
      longitude: 85.3253,
      logoUrl: '/assets/aistudio/3F59D8AD-EBAA-4DB4-ABB5-99370FA9D272_a6711ed2.png',
      coverImageUrl: '/src/assets/images/hero_himalayan_hotel_1797170058588.jpg',
      galleryImages: [
        '/src/assets/images/hero_himalayan_hotel_1797170058588.jpg',
        '/src/assets/images/room_deluxe_suite_1797170050990.jpg',
        '/src/assets/images/room_heritage_villa_1797170053139.jpg',
        '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
      ],
      facilities: [
        'High-Speed Wi-Fi',
        'Heritage Restaurant',
        'Courtyard Reflecting Pool',
        'Airport Transfer',
        'Free Parking',
        'Ayurvedic Spa',
        'Air Conditioning',
      ],
      wifiName: 'Courtyard_Guest_5G',
      wifiPassword: 'Namaste2026',
      checkInTime: '14:00',
      checkOutTime: '12:00',
      isPublished: true,
      verificationStatus: 'verified',
      isDemo: true,
      onboardingStep: 8,
    })
    .returning();

  // Room types
  const [deluxeType, villaType] = await db
    .insert(roomTypes)
    .values([
      {
        propertyId: demoProp.id,
        name: 'Himalayan View Deluxe Suite',
        description:
          'Sunlit teak-paneled suite overlooking the Kathmandu Valley ridge with handcrafted brass accents, organic cotton linens, and rain shower.',
        baseRateNpr: 14500,
        maxGuests: 2,
        bedConfiguration: '1 King Bed',
        amenities: ['Mountain View', 'King Bed', 'High-Speed Wi-Fi', 'Tea & Coffee Station', 'Rain Shower', 'AC'],
        photoUrl: '/src/assets/images/room_deluxe_suite_1797170050990.jpg',
      },
      {
        propertyId: demoProp.id,
        name: 'Newari Heritage Courtyard Villa',
        description:
          'Restored brick and carved timber residence opening directly onto the tranquil garden courtyard with private writing desk.',
        baseRateNpr: 19800,
        maxGuests: 3,
        bedConfiguration: '1 King Bed + Daybed',
        amenities: ['Private Courtyard', 'Carved Timber Lattice', 'Soaking Tub', 'Wi-Fi', 'Breakfast Included'],
        photoUrl: '/src/assets/images/room_heritage_villa_1797170053139.jpg',
      },
    ])
    .returning();

  // Rooms
  const createdRooms = await db
    .insert(rooms)
    .values([
      {
        propertyId: demoProp.id,
        roomTypeId: deluxeType.id,
        roomNumber: '101',
        floor: 1,
        occupancyStatus: 'occupied',
        housekeepingStatus: 'clean',
        qrToken: 'demo-room-101',
        notes: 'VIP Demo Guest Suite — Use Stay PIN 1234 to verify',
      },
      {
        propertyId: demoProp.id,
        roomTypeId: deluxeType.id,
        roomNumber: '102',
        floor: 1,
        occupancyStatus: 'available',
        housekeepingStatus: 'inspected',
        qrToken: 'demo-room-102',
      },
      {
        propertyId: demoProp.id,
        roomTypeId: deluxeType.id,
        roomNumber: '201',
        floor: 2,
        occupancyStatus: 'occupied',
        housekeepingStatus: 'dirty',
        qrToken: 'demo-room-201',
      },
      {
        propertyId: demoProp.id,
        roomTypeId: villaType.id,
        roomNumber: '202',
        floor: 2,
        occupancyStatus: 'reserved',
        housekeepingStatus: 'cleaning',
        qrToken: 'demo-room-202',
      },
      {
        propertyId: demoProp.id,
        roomTypeId: villaType.id,
        roomNumber: '301',
        floor: 3,
        occupancyStatus: 'available',
        housekeepingStatus: 'clean',
        qrToken: 'demo-room-301',
      },
      {
        propertyId: demoProp.id,
        roomTypeId: villaType.id,
        roomNumber: '302',
        floor: 3,
        occupancyStatus: 'out_of_service',
        housekeepingStatus: 'maintenance',
        qrToken: 'demo-room-302',
        notes: 'AC condenser servicing scheduled',
      },
    ])
    .returning();

  const room101 = createdRooms[0];
  const room201 = createdRooms[2];
  const room202 = createdRooms[3];
  const room302 = createdRooms[5];

  const today = new Date();
  const fmt = (offsetDays: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  };

  // Sample reservations (Demo)
  const [res101, res201] = await db
    .insert(reservations)
    .values([
      {
        propertyId: demoProp.id,
        reservationCode: 'PAH-DEMO-101',
        roomTypeId: deluxeType.id,
        assignedRoomId: room101.id,
        guestName: 'Kenji Takahashi (Demo Guest)',
        guestEmail: 'kenji.demo@pahuno.example',
        guestPhone: '+81-90-0000-0101',
        adults: 2,
        children: 0,
        checkInDate: fmt(-1),
        checkOutDate: fmt(2),
        nights: 3,
        nightlyRateNpr: 14500,
        taxNpr: 5655,
        totalAmountNpr: 49155,
        paymentStatus: 'partial',
        status: 'checked_in',
        bookingSource: 'direct_website',
        specialRequests: 'Quiet room facing mountains, vegetarian breakfast.',
        stayPin: '1234',
        digitalCheckInStatus: 'approved',
        policyConsent: true,
      },
      {
        propertyId: demoProp.id,
        reservationCode: 'PAH-DEMO-201',
        roomTypeId: deluxeType.id,
        assignedRoomId: room201.id,
        guestName: 'Maya Gurung (Demo Guest)',
        guestEmail: 'maya.demo@pahuno.example',
        guestPhone: '+977-9800000201',
        adults: 2,
        children: 1,
        checkInDate: fmt(-2),
        checkOutDate: fmt(1),
        nights: 3,
        nightlyRateNpr: 14500,
        taxNpr: 5655,
        totalAmountNpr: 49155,
        paymentStatus: 'paid',
        status: 'checked_in',
        bookingSource: 'pahuno_stay',
        specialRequests: 'Extra baby pillow.',
        stayPin: '2026',
        digitalCheckInStatus: 'approved',
        policyConsent: true,
      },
      {
        propertyId: demoProp.id,
        reservationCode: 'PAH-DEMO-202',
        roomTypeId: villaType.id,
        assignedRoomId: room202.id,
        guestName: 'Claire Laurent (Demo Guest)',
        guestEmail: 'claire.demo@pahuno.example',
        guestPhone: '+33-6-00000202',
        adults: 2,
        children: 0,
        checkInDate: fmt(0),
        checkOutDate: fmt(4),
        nights: 4,
        nightlyRateNpr: 19800,
        taxNpr: 10296,
        totalAmountNpr: 89496,
        paymentStatus: 'unpaid',
        status: 'confirmed',
        bookingSource: 'direct_website',
        specialRequests: 'Airport pickup requested from Tribhuvan International Airport.',
        stayPin: '4321',
        digitalCheckInStatus: 'not_started',
        policyConsent: false,
      },
    ])
    .returning();

  // Folio charges & payments for Demo
  await db.insert(folioCharges).values([
    {
      propertyId: demoProp.id,
      reservationId: res101.id,
      chargeType: 'room',
      description: 'Himalayan View Deluxe Suite (3 nights @ NPR 14,500 + 13% VAT)',
      amountNpr: 49155,
    },
    {
      propertyId: demoProp.id,
      reservationId: res101.id,
      chargeType: 'food',
      description: 'In-Room Dining — Himalayan Chicken Momo & Masala Chiya',
      amountNpr: 1120,
    },
    {
      propertyId: demoProp.id,
      reservationId: res201.id,
      chargeType: 'room',
      description: 'Himalayan View Deluxe Suite (3 nights @ NPR 14,500 + 13% VAT)',
      amountNpr: 49155,
    },
  ]);

  await db.insert(payments).values([
    {
      propertyId: demoProp.id,
      reservationId: res101.id,
      amountNpr: 25000,
      method: 'bank_transfer',
      referenceNote: 'Demo advance deposit',
      verifiedBy: 'Suman Karki (Reception)',
    },
    {
      propertyId: demoProp.id,
      reservationId: res201.id,
      amountNpr: 49155,
      method: 'cash',
      referenceNote: 'Demo full room settlement',
      verifiedBy: 'Suman Karki (Reception)',
    },
  ]);

  // Staff members
  await db.insert(propertyMembers).values([
    {
      propertyId: demoProp.id,
      profileId: ownerRow.id,
      fullName: 'Aarav Shrestha',
      email: 'demo-workspace@pahuno.example',
      phone: '+977-9801000001',
      role: 'hotel_owner',
      department: 'Management',
      shiftSchedule: '08:00 - 17:00',
      status: 'active',
    },
    {
      propertyId: demoProp.id,
      fullName: 'Suman Karki',
      email: 'reception.demo@pahuno.example',
      phone: '+977-9801000002',
      role: 'receptionist',
      department: 'Front Desk',
      shiftSchedule: '07:00 - 15:00',
      status: 'active',
    },
    {
      propertyId: demoProp.id,
      fullName: 'Binita Tamang',
      email: 'housekeeping.demo@pahuno.example',
      phone: '+977-9801000003',
      role: 'housekeeping',
      department: 'Housekeeping',
      shiftSchedule: '08:00 - 16:00',
      status: 'active',
    },
    {
      propertyId: demoProp.id,
      fullName: 'Chef Dipendra Rai',
      email: 'kitchen.demo@pahuno.example',
      phone: '+977-9801000004',
      role: 'kitchen',
      department: 'Kitchen',
      shiftSchedule: '06:30 - 14:30',
      status: 'active',
    },
    {
      propertyId: demoProp.id,
      fullName: 'Prakash Magar',
      email: 'maintenance.demo@pahuno.example',
      phone: '+977-9801000005',
      role: 'maintenance',
      department: 'Engineering',
      shiftSchedule: '09:00 - 18:00',
      status: 'active',
    },
  ]);

  // Restaurant menu
  const [catNepali, catMains, catDrinks] = await db
    .insert(menuCategories)
    .values([
      { propertyId: demoProp.id, name: 'Himalayan Signatures', sortOrder: 1 },
      { propertyId: demoProp.id, name: 'All-Day Dining', sortOrder: 2 },
      { propertyId: demoProp.id, name: 'Artisan Teas & Coffee', sortOrder: 3 },
    ])
    .returning();

  const [momoItem, thaliItem, chiyaItem] = await db
    .insert(menuItems)
    .values([
      {
        propertyId: demoProp.id,
        categoryId: catNepali.id,
        name: 'Artisan Steamed Himalayan Momo (Chicken or Veg)',
        description: 'Hand-pleated dumplings served in a warm brass steamer with roasted sesame-tomato achar.',
        priceNpr: 680,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
        isVegetarian: false,
        isVegan: false,
        allergens: ['Gluten', 'Sesame'],
        prepTimeMinutes: 18,
      },
      {
        propertyId: demoProp.id,
        categoryId: catNepali.id,
        name: 'Royal Newari Dal Bhat Thali',
        description: 'Organic mountain red rice, slow-simmered black lentil soup, seasonal saag, spiced potato, and homemade Gundruk achar.',
        priceNpr: 1250,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
        isVegetarian: true,
        isVegan: true,
        allergens: [],
        prepTimeMinutes: 25,
      },
      {
        propertyId: demoProp.id,
        categoryId: catDrinks.id,
        name: 'Ilam Spiced Masala Chiya',
        description: 'First-flush Ilam orthodox black tea brewed with crushed green cardamom, ginger, clove, and fresh milk.',
        priceNpr: 280,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
        isVegetarian: true,
        isVegan: false,
        allergens: ['Dairy'],
        prepTimeMinutes: 8,
      },
      {
        propertyId: demoProp.id,
        categoryId: catMains.id,
        name: 'Mustang Buckwheat Pancakes & Wild Honey',
        description: 'Warm Himalayan buckwheat cakes served with organic mountain cliff honey and seasonal orchard fruits.',
        priceNpr: 750,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
        isVegetarian: true,
        isVegan: false,
        allergens: ['Dairy', 'Eggs'],
        prepTimeMinutes: 15,
      },
      {
        propertyId: demoProp.id,
        categoryId: catDrinks.id,
        name: 'Single-Origin Nuwakot Pour-Over Coffee',
        description: 'Hand-roasted medium-roast Himalayan Arabica beans brewed fresh to order.',
        priceNpr: 420,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
        isVegetarian: true,
        isVegan: true,
        allergens: [],
        prepTimeMinutes: 10,
      },
    ])
    .returning();

  // Active food order for Kitchen Display
  const [sampleOrder] = await db
    .insert(foodOrders)
    .values({
      propertyId: demoProp.id,
      roomId: room101.id,
      reservationId: res101.id,
      orderCode: 'ORD-DEMO-401',
      contextType: 'room_service',
      roomOrTableLabel: 'Room 101',
      guestName: 'Kenji Takahashi (Demo)',
      subtotalNpr: 960,
      serviceChargeNpr: 96,
      taxNpr: 137,
      totalNpr: 1193,
      paymentMethod: 'room_bill',
      status: 'preparing',
      specialInstructions: 'Mild spice on the tomato achar please.',
      estimatedPrepMinutes: 18,
    })
    .returning();

  await db.insert(foodOrderItems).values([
    {
      orderId: sampleOrder.id,
      menuItemId: momoItem.id,
      itemNameSnapshot: momoItem.name,
      unitPriceSnapshotNpr: momoItem.priceNpr,
      quantity: 1,
      lineTotalNpr: 680,
    },
    {
      orderId: sampleOrder.id,
      menuItemId: chiyaItem.id,
      itemNameSnapshot: chiyaItem.name,
      unitPriceSnapshotNpr: chiyaItem.priceNpr,
      quantity: 1,
      lineTotalNpr: 280,
    },
  ]);

  // Sample service requests (showing real multilingual translation flow)
  await db.insert(serviceRequests).values([
    {
      propertyId: demoProp.id,
      roomId: room101.id,
      reservationId: res101.id,
      category: 'towels',
      priority: 'normal',
      department: 'Housekeeping',
      assignedStaffName: 'Binita Tamang',
      originalMessage: 'バスタオルを2枚追加でお願いできますか？',
      originalLanguage: 'ja',
      translatedMessage: 'Could we please have two extra bath towels? (Machine translated)',
      translatedLanguage: 'en',
      status: 'in_progress',
    },
    {
      propertyId: demoProp.id,
      roomId: room201.id,
      reservationId: res201.id,
      category: 'water',
      priority: 'normal',
      department: 'Housekeeping',
      originalMessage: 'कोठामा २ बोतल पिउने पानी पठाइदिनुहोस्।',
      originalLanguage: 'ne',
      translatedMessage: 'Please send 2 bottles of drinking water to the room. (Machine translated)',
      translatedLanguage: 'en',
      status: 'new',
    },
  ]);

  // Housekeeping & Maintenance
  await db.insert(housekeepingTasks).values([
    {
      propertyId: demoProp.id,
      roomId: room201.id,
      taskType: 'stayover',
      priority: 'normal',
      assignedStaffName: 'Binita Tamang',
      status: 'pending',
      notes: 'Guest requested afternoon refresh after 14:00.',
    },
    {
      propertyId: demoProp.id,
      roomId: room202.id,
      taskType: 'turnover',
      priority: 'high',
      assignedStaffName: 'Binita Tamang',
      status: 'in_progress',
      notes: 'Arrival scheduled at 15:00 — prepare welcome Ilam tea.',
    },
  ]);

  await db.insert(maintenanceTickets).values([
    {
      propertyId: demoProp.id,
      roomId: room302.id,
      issueType: 'ac',
      description: 'AC compressor cooling slowly; room temporarily blocked for condenser recharge.',
      priority: 'high',
      assignedTechnician: 'Prakash Magar',
      status: 'in_progress',
      markOutOfService: true,
      repairNotes: 'Ordered replacement thermal sensor; estimated completion tomorrow 11:00.',
    },
  ]);

  // Inventory & Expenses
  await db.insert(inventoryItems).values([
    {
      propertyId: demoProp.id,
      name: 'Organic Cotton Bath Towels',
      category: 'Linens & Towels',
      quantity: 48,
      unit: 'pcs',
      minThreshold: 20,
      purchasePriceNpr: 950,
      supplierName: 'Patan Loom Textiles',
    },
    {
      propertyId: demoProp.id,
      name: 'Himalayan Spring Water (1L Glass)',
      category: 'Beverages',
      quantity: 14,
      unit: 'bottles',
      minThreshold: 24,
      purchasePriceNpr: 65,
      supplierName: 'Langtang Bottlers',
    },
    {
      propertyId: demoProp.id,
      name: 'Ilam Orthodox Loose Tea',
      category: 'Restaurant Ingredients',
      quantity: 6,
      unit: 'kg',
      minThreshold: 3,
      purchasePriceNpr: 1850,
      supplierName: 'Ilam High-Grown Estate',
    },
    {
      propertyId: demoProp.id,
      name: 'Botanical Lemongrass Soap Bars',
      category: 'Toiletries',
      quantity: 8,
      unit: 'boxes',
      minThreshold: 10,
      purchasePriceNpr: 1200,
      supplierName: 'Kathmandu Herbals',
    },
  ]);

  await db.insert(expenses).values([
    {
      propertyId: demoProp.id,
      category: 'electricity',
      description: 'Nepal Electricity Authority monthly commercial tariff',
      amountNpr: 28400,
      expenseDate: fmt(-5),
      vendor: 'NEA Lalitpur',
    },
    {
      propertyId: demoProp.id,
      category: 'supplier',
      description: 'Fresh organic produce & Himalayan spices replenishment',
      amountNpr: 19600,
      expenseDate: fmt(-3),
      vendor: 'Kalimati Farm Cooperative',
    },
    {
      propertyId: demoProp.id,
      category: 'internet',
      description: 'Dedicated fiber leased line (200 Mbps)',
      amountNpr: 9500,
      expenseDate: fmt(-10),
      vendor: 'WorldLink Enterprise',
    },
  ]);

  // Knowledge Base
  await db.insert(knowledgeDocuments).values([
    {
      propertyId: demoProp.id,
      title: 'Wi-Fi & Digital Connectivity',
      category: 'wifi',
      content: 'Complimentary high-speed fiber Wi-Fi is available throughout the sanctuary. Network name: Courtyard_Guest_5G. Password: Namaste2026.',
      sourceType: 'faq',
    },
    {
      propertyId: demoProp.id,
      title: 'Dining & Breakfast Hours',
      category: 'dining',
      content: 'Complimentary Himalayan & Continental breakfast is served daily from 07:00 to 10:30 in the Courtyard Dining Pavilion. In-room dining operates from 07:00 to 22:00.',
      sourceType: 'policy',
    },
    {
      propertyId: demoProp.id,
      title: 'Airport Transfer & Local Transport Rates',
      category: 'transport',
      content: 'Private sedan transfer to Tribhuvan International Airport (KTM) is NPR 2,500 one-way (approx. 25–35 minutes). Local Patan / Kathmandu sightseeing sedan half-day hire is NPR 4,500. All bookings are subject to reception confirmation.',
      sourceType: 'transport',
    },
    {
      propertyId: demoProp.id,
      title: 'Check-in, Late Checkout & Emergency Contacts',
      category: 'policy',
      content: 'Standard check-in is 14:00 and checkout is 12:00 noon. Late checkout until 15:00 can be requested subject to room availability. Front desk 24/7 extension: Dial 0 or +977-1-4400000. Nepal Police Emergency: 100, Tourist Police: 1144, Ambulance: 102.',
      sourceType: 'policy',
    },
  ]);

  // Transport providers
  await db.insert(transportProviders).values([
    {
      propertyId: demoProp.id,
      name: 'Sanctuary Private EV Sedan',
      serviceCategory: 'airport_dropoff',
      vehicleInfo: 'BYD Atto 3 Electric SUV — up to 3 passengers + 3 suitcases',
      fixedPriceNpr: 2500,
      contactPhone: '+977-9801000099',
    },
    {
      propertyId: demoProp.id,
      name: 'Kathmandu Valley Heritage Chauffeur',
      serviceCategory: 'local_taxi',
      vehicleInfo: 'Air-conditioned private sedan — hourly or point-to-point',
      fixedPriceNpr: null,
      contactPhone: '+977-9801000098',
    },
  ]);

  // PAHUNO Travel sample listings (labeled Demo)
  await db.insert(travelListings).values([
    {
      propertyId: demoProp.id,
      title: 'Patan Artisan Bronze & Courtyard Heritage Walk (Demo)',
      category: 'cultural',
      destination: 'Lalitpur, Kathmandu Valley',
      duration: '3.5 hours',
      priceNpr: 3800,
      description: 'Guided architectural walk through Patan Durbar Square hidden bahals, meeting master repoussé metalworkers and concluding with traditional Newari tea.',
      photoUrl: '/src/assets/images/room_heritage_villa_1797170053139.jpg',
      providerName: 'Himalayan Courtyard Experiences (Demo)',
      requirements: 'Comfortable walking shoes; modest attire for temple courtyards.',
      cancellationPolicy: 'Free cancellation up to 24 hours before departure.',
      safetyInfo: 'Led by Nepal Tourism Board licensed heritage guide.',
      isApproved: true,
      isDemo: true,
    },
    {
      propertyId: demoProp.id,
      title: 'Nagarkot & Dhulikhel Sunrise Himalayan Ridge Hike (Demo)',
      category: 'trekking',
      destination: 'Bhaktapur & Kavre Ridge',
      duration: 'Full Day (7 hours)',
      priceNpr: 6900,
      description: 'Early morning private transfer to the valley rim followed by a scenic forest trail hike overlooking Langtang and Everest peaks with organic farm lunch.',
      photoUrl: '/src/assets/images/travel_himalayan_experience_1797170053556.jpg',
      providerName: 'Himalayan Courtyard Experiences (Demo)',
      requirements: 'Moderate fitness; windbreaker jacket and reusable water bottle.',
      cancellationPolicy: 'Free rescheduling in case of inclement weather.',
      safetyInfo: 'First-aid kit, licensed trekking guide, and private vehicle backup included.',
      isApproved: true,
      isDemo: true,
    },
    {
      propertyId: demoProp.id,
      title: 'Fewa Lake Tranquil Dawn Rowing & Peace Pagoda Trail (Demo)',
      category: 'sightseeing',
      destination: 'Pokhara, Gandaki Province',
      duration: '4 hours',
      priceNpr: 4200,
      description: 'Peaceful wooden boat crossing across Fewa Lake at first light followed by a forested climb to the World Peace Stupa facing Machhapuchhre.',
      photoUrl: '/src/assets/images/hotel_pokhara_lakeside_1797170057541.jpg',
      providerName: 'Pokhara Lakefront Guides (Demo)',
      requirements: 'Light layers for morning lake breeze.',
      cancellationPolicy: 'Free cancellation up to 24 hours prior.',
      safetyInfo: 'Life jackets provided on all boats; licensed local boatman and guide.',
      isApproved: true,
      isDemo: true,
    },
  ]);

  // Verified Demo Review (explicitly labeled as demo workspace sample)
  await db.insert(reviews).values([
    {
      propertyId: demoProp.id,
      reservationId: res201.id,
      guestName: 'Maya Gurung (Demo Sample)',
      cleanlinessRating: 5,
      serviceRating: 5,
      comfortRating: 5,
      foodRating: 5,
      facilitiesRating: 4,
      valueRating: 5,
      overallRating: 4.8,
      comment: 'Sample verified-stay review inside the isolated PAHUNO demo workspace demonstrating how verified guest feedback and hotel responses appear.',
      hotelResponse: 'Thank you for exploring the PAHUNO demonstration workspace!',
      isVerifiedStay: true,
      status: 'published',
    },
  ]);

  await db.insert(notifications).values([
    {
      propertyId: demoProp.id,
      type: 'service_request',
      title: 'New Multilingual Guest Request (Room 101)',
      message: 'Japanese guest requested 2 extra bath towels — automatically translated for Housekeeping.',
      link: '/dashboard/requests',
    },
    {
      propertyId: demoProp.id,
      type: 'low_inventory',
      title: 'Low Stock Alert: Himalayan Spring Water',
      message: 'Current stock (14 bottles) is below threshold (24 bottles).',
      link: '/dashboard/inventory',
    },
  ]);

  // Keep reference to thaliItem unused warning away
  void thaliItem;

  return demoProp.id;
}
