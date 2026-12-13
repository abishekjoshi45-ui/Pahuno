import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  doublePrecision,
  index,
} from 'drizzle-orm/pg-core';

// 1. User Profiles & RBAC
export const profiles = pgTable(
  'profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uid: text('uid').notNull().unique(), // Firebase UID or local:<uuid>
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    avatarUrl: text('avatar_url').default(''),
    role: text('role').notNull().default('guest'), // super_admin, hotel_owner, hotel_manager, receptionist, housekeeping, kitchen, restaurant, maintenance, accountant, travel_partner, guest
    preferredLanguage: text('preferred_language').notNull().default('en'),
    passwordHash: text('password_hash'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_profiles_email').on(table.email)],
);

// 2. Organizations (Multi-property owner support)
export const organizations = pgTable('organizations', {
  id: uuid('id').defaultRandom().primaryKey(),
  ownerId: uuid('owner_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  country: text('country').notNull().default('Nepal'),
  currency: text('currency').notNull().default('NPR'),
  timezone: text('timezone').notNull().default('Asia/Kathmandu'),
  planTier: text('plan_tier').notNull().default('free_launch'), // Free-first entitlement architecture
  entitlements: jsonb('entitlements').$type<Record<string, unknown>>().default({
    commissionRate: 0,
    maxProperties: 10,
    maxRoomsPerProperty: 250,
    dailyAiRequests: 250,
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 3. Properties (Hotels, Resorts, Homestays, Lodges, etc.)
export const properties = pgTable(
  'properties',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    organizationId: uuid('organization_id')
      .references(() => organizations.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    nepaliName: text('nepali_name').default(''),
    propertyType: text('property_type').notNull().default('hotel'), // hotel, resort, homestay, hostel, guesthouse, boutique_hotel, villa, lodge, apartment
    description: text('description').notNull().default(''),
    registrationNumber: text('registration_number').default(''),
    ownerName: text('owner_name').default(''),
    contactPhone: text('contact_phone').default(''),
    contactEmail: text('contact_email').default(''),
    country: text('country').notNull().default('Nepal'),
    province: text('province').default('Bagmati Province'),
    district: text('district').default('Kathmandu'),
    municipality: text('municipality').default('Kathmandu Metropolitan City'),
    address: text('address').default(''),
    latitude: doublePrecision('latitude').default(27.7172),
    longitude: doublePrecision('longitude').default(85.324),
    logoUrl: text('logo_url').default(''),
    coverImageUrl: text('cover_image_url').default(''),
    galleryImages: jsonb('gallery_images').$type<string[]>().default([]),
    brandPrimaryColor: text('brand_primary_color').notNull().default('#123D32'),
    brandAccentColor: text('brand_accent_color').notNull().default('#D4B477'),
    websiteTheme: text('website_theme').notNull().default('editorial'), // editorial, heritage, alpine
    facilities: jsonb('facilities').$type<string[]>().default([]),
    servicesConfig: jsonb('services_config').$type<Record<string, boolean>>().default({
      housekeeping: true,
      foodOrdering: true,
      laundry: true,
      transportation: true,
      maintenance: true,
      spa: false,
    }),
    checkInTime: text('check_in_time').notNull().default('14:00'),
    checkOutTime: text('check_out_time').notNull().default('12:00'),
    cancellationPolicy: text('cancellation_policy').default('Free cancellation up to 48 hours before arrival.'),
    bookingTerms: text('booking_terms').default('Valid photo identification required at check-in. All rates in NPR.'),
    wifiName: text('wifi_name').default(''),
    wifiPassword: text('wifi_password').default(''),
    guestPortalPin: text('guest_portal_pin').notNull().default('2580'),
    currency: text('currency').notNull().default('NPR'),
    timezone: text('timezone').notNull().default('Asia/Kathmandu'),
    breakfastIncluded: boolean('breakfast_included').notNull().default(true),
    petFriendly: boolean('pet_friendly').notNull().default(false),
    familyFriendly: boolean('family_friendly').notNull().default(true),
    isPublished: boolean('is_published').notNull().default(false),
    verificationStatus: text('verification_status').notNull().default('pending'), // pending, verified, rejected, suspended
    verificationNotes: text('verification_notes').default(''),
    isDemo: boolean('is_demo').notNull().default(false),
    onboardingStep: integer('onboarding_step').notNull().default(1),
    aiConfig: jsonb('ai_config').$type<Record<string, unknown>>().default({
      enabled: true,
      conciergeName: 'PAHUNO Concierge',
      greeting: 'Namaste! Welcome to our property. How may I assist your stay today?',
      languages: ['en', 'ne', 'hi', 'ja', 'zh', 'ko', 'fr', 'de', 'es', 'ar'],
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_properties_slug').on(table.slug),
    index('idx_properties_org').on(table.organizationId),
  ],
);

// 4. Property Staff & Memberships
export const propertyMembers = pgTable(
  'property_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    profileId: uuid('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').default(''),
    role: text('role').notNull().default('receptionist'),
    department: text('department').notNull().default('Front Desk'),
    shiftSchedule: text('shift_schedule').default('07:00 - 15:00'),
    status: text('status').notNull().default('active'), // invited, active, disabled
    inviteToken: text('invite_token'),
    permissions: jsonb('permissions').$type<string[]>().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_members_property').on(table.propertyId)],
);

// 5. Room Types & Rooms
export const roomTypes = pgTable(
  'room_types',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    description: text('description').default(''),
    baseRateNpr: integer('base_rate_npr').notNull().default(5000),
    maxGuests: integer('max_guests').notNull().default(2),
    bedConfiguration: text('bed_configuration').notNull().default('1 King Bed'),
    amenities: jsonb('amenities').$type<string[]>().default([]),
    photoUrl: text('photo_url').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_room_types_property').on(table.propertyId)],
);

export const rooms = pgTable(
  'rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomTypeId: uuid('room_type_id')
      .references(() => roomTypes.id, { onDelete: 'cascade' })
      .notNull(),
    roomNumber: text('room_number').notNull(),
    floor: integer('floor').notNull().default(1),
    // Occupancy and Housekeeping kept logically separate
    occupancyStatus: text('occupancy_status').notNull().default('available'), // available, reserved, occupied, out_of_service
    housekeepingStatus: text('housekeeping_status').notNull().default('clean'), // clean, dirty, cleaning, inspected, maintenance, do_not_disturb
    qrToken: text('qr_token').notNull().unique(),
    qrActive: boolean('qr_active').notNull().default(true),
    notes: text('notes').default(''),
    isArchived: boolean('is_archived').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_rooms_property').on(table.propertyId),
    index('idx_rooms_qr').on(table.qrToken),
  ],
);

// 6. Reservations & Guest Stays
export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    reservationCode: text('reservation_code').notNull().unique(),
    roomTypeId: uuid('room_type_id')
      .references(() => roomTypes.id, { onDelete: 'restrict' })
      .notNull(),
    assignedRoomId: uuid('assigned_room_id').references(() => rooms.id, { onDelete: 'set null' }),
    guestProfileId: uuid('guest_profile_id').references(() => profiles.id, { onDelete: 'set null' }),
    guestName: text('guest_name').notNull(),
    guestEmail: text('guest_email').notNull(),
    guestPhone: text('guest_phone').default(''),
    adults: integer('adults').notNull().default(2),
    children: integer('children').notNull().default(0),
    checkInDate: text('check_in_date').notNull(), // YYYY-MM-DD
    checkOutDate: text('check_out_date').notNull(), // YYYY-MM-DD
    nights: integer('nights').notNull().default(1),
    nightlyRateNpr: integer('nightly_rate_npr').notNull().default(0),
    discountNpr: integer('discount_npr').notNull().default(0),
    taxNpr: integer('tax_npr').notNull().default(0),
    totalAmountNpr: integer('total_amount_npr').notNull().default(0),
    paymentStatus: text('payment_status').notNull().default('unpaid'), // unpaid, partial, paid, refunded
    status: text('status').notNull().default('confirmed'), // pending, confirmed, checked_in, checked_out, cancelled, no_show
    bookingSource: text('booking_source').notNull().default('direct_website'), // direct_website, pahuno_stay, walk_in, phone, manual, group
    specialRequests: text('special_requests').default(''),
    stayPin: text('stay_pin').notNull(), // Rotated per stay for room QR portal verification
    digitalCheckInStatus: text('digital_check_in_status').notNull().default('not_started'), // not_started, submitted, approved
    estimatedArrivalTime: text('estimated_arrival_time').default('14:00'),
    accompanyingGuests: jsonb('accompanying_guests').$type<string[]>().default([]),
    idReferenceNote: text('id_reference_note').default(''),
    policyConsent: boolean('policy_consent').notNull().default(false),
    checkoutRequested: boolean('checkout_requested').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_res_property').on(table.propertyId),
    index('idx_res_dates').on(table.propertyId, table.checkInDate, table.checkOutDate),
  ],
);

// 7. Service Requests & Multilingual Translation
export const serviceRequests = pgTable(
  'service_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'set null' }),
    category: text('category').notNull(), // housekeeping, water, towels, toiletries, laundry, maintenance, food, transport, reception, wakeup, late_checkout, emergency, other
    priority: text('priority').notNull().default('normal'), // low, normal, high, urgent
    department: text('department').notNull().default('Housekeeping'),
    assignedStaffName: text('assigned_staff_name').default(''),
    originalMessage: text('original_message').notNull(),
    originalLanguage: text('original_language').notNull().default('en'),
    translatedMessage: text('translated_message').default(''),
    translatedLanguage: text('translated_language').default('en'),
    staffReply: text('staff_reply').default(''),
    translatedReply: text('translated_reply').default(''),
    status: text('status').notNull().default('new'), // new, accepted, in_progress, completed, cancelled, rejected
    guestFeedback: text('guest_feedback').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [index('idx_service_req_property').on(table.propertyId)],
);

// 8. Housekeeping Tasks
export const housekeepingTasks = pgTable(
  'housekeeping_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomId: uuid('room_id')
      .references(() => rooms.id, { onDelete: 'cascade' })
      .notNull(),
    taskType: text('task_type').notNull().default('turnover'), // turnover, stayover, deep_clean, inspection, guest_request
    priority: text('priority').notNull().default('normal'),
    assignedStaffName: text('assigned_staff_name').default('Unassigned'),
    status: text('status').notNull().default('pending'), // pending, in_progress, ready_for_inspection, completed
    checklist: jsonb('checklist').$type<{ item: string; done: boolean }[]>().default([
      { item: 'Change bed linens & pillowcases', done: false },
      { item: 'Sanitize bathroom & replenish toiletries', done: false },
      { item: 'Vacuum floors & dust surfaces', done: false },
      { item: 'Refill drinking water & tea station', done: false },
      { item: 'Verify room QR card & Wi-Fi details', done: false },
    ]),
    notes: text('notes').default(''),
    missingItems: text('missing_items').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [index('idx_hk_property').on(table.propertyId)],
);

// 9. Maintenance Tickets
export const maintenanceTickets = pgTable(
  'maintenance_tickets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    issueType: text('issue_type').notNull(), // ac, electrical, water_leak, wifi, bathroom, lock, furniture, other
    description: text('description').notNull(),
    priority: text('priority').notNull().default('normal'), // low, normal, high, urgent
    assignedTechnician: text('assigned_technician').default('Unassigned'),
    status: text('status').notNull().default('open'), // open, in_progress, resolved, closed
    markOutOfService: boolean('mark_out_of_service').notNull().default(false),
    repairNotes: text('repair_notes').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => [index('idx_maint_property').on(table.propertyId)],
);

// 10. Restaurant, Digital Menu & Kitchen Display
export const menuCategories = pgTable(
  'menu_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [index('idx_menu_cat_property').on(table.propertyId)],
);

export const menuItems = pgTable(
  'menu_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    categoryId: uuid('category_id')
      .references(() => menuCategories.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    description: text('description').default(''),
    priceNpr: integer('price_npr').notNull(),
    photoUrl: text('photo_url').default(''),
    isVegetarian: boolean('is_vegetarian').notNull().default(false),
    isVegan: boolean('is_vegan').notNull().default(false),
    allergens: jsonb('allergens').$type<string[]>().default([]),
    prepTimeMinutes: integer('prep_time_minutes').notNull().default(20),
    isAvailable: boolean('is_available').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_menu_item_property').on(table.propertyId)],
);

export const foodOrders = pgTable(
  'food_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'set null' }),
    orderCode: text('order_code').notNull().unique(),
    contextType: text('context_type').notNull().default('room_service'), // room_service, table
    roomOrTableLabel: text('room_or_table_label').notNull().default('Room'),
    guestName: text('guest_name').default('Guest'),
    subtotalNpr: integer('subtotal_npr').notNull(),
    serviceChargeNpr: integer('service_charge_npr').notNull().default(0),
    taxNpr: integer('tax_npr').notNull().default(0),
    totalNpr: integer('total_npr').notNull(),
    paymentMethod: text('payment_method').notNull().default('room_bill'), // room_bill, cash, reception
    status: text('status').notNull().default('pending'), // pending, accepted, preparing, ready, out_for_delivery, delivered, cancelled
    specialInstructions: text('special_instructions').default(''),
    cancellationReason: text('cancellation_reason').default(''),
    estimatedPrepMinutes: integer('estimated_prep_minutes').notNull().default(25),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_food_order_property').on(table.propertyId)],
);

export const foodOrderItems = pgTable(
  'food_order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .references(() => foodOrders.id, { onDelete: 'cascade' })
      .notNull(),
    menuItemId: uuid('menu_item_id').references(() => menuItems.id, { onDelete: 'set null' }),
    itemNameSnapshot: text('item_name_snapshot').notNull(),
    unitPriceSnapshotNpr: integer('unit_price_snapshot_npr').notNull(),
    quantity: integer('quantity').notNull().default(1),
    lineTotalNpr: integer('line_total_npr').notNull(),
    notes: text('notes').default(''),
  },
  (table) => [index('idx_food_order_items_order').on(table.orderId)],
);

// 11. Inventory & Transactions
export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('Housekeeping Supplies'),
    quantity: integer('quantity').notNull().default(0),
    unit: text('unit').notNull().default('pcs'),
    minThreshold: integer('min_threshold').notNull().default(10),
    purchasePriceNpr: integer('purchase_price_npr').notNull().default(0),
    supplierName: text('supplier_name').default(''),
    expiryDate: text('expiry_date').default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_inv_property').on(table.propertyId)],
);

export const inventoryTransactions = pgTable(
  'inventory_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    inventoryItemId: uuid('inventory_item_id')
      .references(() => inventoryItems.id, { onDelete: 'cascade' })
      .notNull(),
    type: text('type').notNull(), // stock_in, stock_out, adjustment, damaged
    quantityDelta: integer('quantity_delta').notNull(),
    unitCostNpr: integer('unit_cost_npr').notNull().default(0),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_inv_tx_property').on(table.propertyId)],
);

// 12. Expenses, Guest Folios & Payments
export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull(), // salaries, electricity, water, internet, supplier, maintenance, other
    description: text('description').notNull(),
    amountNpr: integer('amount_npr').notNull(),
    expenseDate: text('expense_date').notNull(),
    vendor: text('vendor').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_expenses_property').on(table.propertyId)],
);

export const folioCharges = pgTable(
  'folio_charges',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    reservationId: uuid('reservation_id')
      .references(() => reservations.id, { onDelete: 'cascade' })
      .notNull(),
    chargeType: text('charge_type').notNull(), // room, food, laundry, transport, spa, other, discount
    description: text('description').notNull(),
    amountNpr: integer('amount_npr').notNull(),
    referenceId: text('reference_id').default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_folio_res').on(table.reservationId)],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    reservationId: uuid('reservation_id')
      .references(() => reservations.id, { onDelete: 'cascade' })
      .notNull(),
    amountNpr: integer('amount_npr').notNull(),
    method: text('method').notNull().default('cash'), // cash, bank_transfer, external_digital
    referenceNote: text('reference_note').default(''),
    verifiedBy: text('verified_by').default('Staff'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_payments_res').on(table.reservationId)],
);

// 13. AI Knowledge Base, Conversations & Usage Controls
export const knowledgeDocuments = pgTable(
  'knowledge_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('General'), // policy, wifi, dining, transport, local, faq, spa, emergency
    content: text('content').notNull(),
    sourceType: text('source_type').notNull().default('manual'), // manual, faq, document
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_kb_property').on(table.propertyId)],
);

export const aiUsageRecords = pgTable(
  'ai_usage_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    feature: text('feature').notNull(), // concierge, translate, travel_planner, review_analysis
    model: text('model').notNull().default('gemini-4-hydrogen'),
    promptChars: integer('prompt_chars').notNull().default(0),
    responseChars: integer('response_chars').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_ai_usage_date').on(table.createdAt)],
);

// 14. Transportation & PAHUNO Travel
export const transportProviders = pgTable(
  'transport_providers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    serviceCategory: text('service_category').notNull(), // airport_pickup, airport_dropoff, local_taxi, car_rental, tourist_vehicle, local_guide
    vehicleInfo: text('vehicle_info').default(''),
    fixedPriceNpr: integer('fixed_price_npr'), // null means quotation request
    contactPhone: text('contact_phone').default(''),
    isActive: boolean('is_active').notNull().default(true),
  },
  (table) => [index('idx_transport_prov_property').on(table.propertyId)],
);

export const transportRequests = pgTable(
  'transport_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    roomId: uuid('room_id').references(() => rooms.id, { onDelete: 'set null' }),
    reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'set null' }),
    serviceCategory: text('service_category').notNull(),
    pickupLocation: text('pickup_location').notNull(),
    destination: text('destination').notNull(),
    pickupDate: text('pickup_date').notNull(),
    pickupTime: text('pickup_time').notNull(),
    passengers: integer('passengers').notNull().default(1),
    luggageInfo: text('luggage_info').default(''),
    specialNotes: text('special_notes').default(''),
    quotedPriceNpr: integer('quoted_price_npr'),
    status: text('status').notNull().default('pending'), // pending, confirmed, completed, cancelled
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_transport_req_property').on(table.propertyId)],
);

export const travelListings = pgTable('travel_listings', {
  id: uuid('id').defaultRandom().primaryKey(),
  propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  category: text('category').notNull().default('cultural'), // city_tour, trekking, sightseeing, cultural, adventure, food, guided_tour
  destination: text('destination').notNull(),
  duration: text('duration').notNull(),
  priceNpr: integer('price_npr').notNull(),
  description: text('description').notNull(),
  photoUrl: text('photo_url').default(''),
  providerName: text('provider_name').notNull(),
  requirements: text('requirements').default(''),
  cancellationPolicy: text('cancellation_policy').default('Free cancellation up to 24 hours prior.'),
  safetyInfo: text('safety_info').default('Led by licensed local guides.'),
  isApproved: boolean('is_approved').notNull().default(false),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const travelBookings = pgTable('travel_bookings', {
  id: uuid('id').defaultRandom().primaryKey(),
  listingId: uuid('listing_id')
    .references(() => travelListings.id, { onDelete: 'cascade' })
    .notNull(),
  guestName: text('guest_name').notNull(),
  guestEmail: text('guest_email').notNull(),
  guestPhone: text('guest_phone').default(''),
  travelDate: text('travel_date').notNull(),
  guestsCount: integer('guests_count').notNull().default(1),
  totalNpr: integer('total_npr').notNull(),
  status: text('status').notNull().default('pending'), // pending, confirmed, cancelled
  notes: text('notes').default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 15. Verified Reviews & Feedback
export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id')
      .references(() => properties.id, { onDelete: 'cascade' })
      .notNull(),
    reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'set null' }),
    guestName: text('guest_name').notNull(),
    cleanlinessRating: integer('cleanliness_rating').notNull().default(5),
    serviceRating: integer('service_rating').notNull().default(5),
    comfortRating: integer('comfort_rating').notNull().default(5),
    foodRating: integer('food_rating').notNull().default(5),
    facilitiesRating: integer('facilities_rating').notNull().default(5),
    valueRating: integer('value_rating').notNull().default(5),
    overallRating: doublePrecision('overall_rating').notNull().default(5),
    comment: text('comment').notNull(),
    hotelResponse: text('hotel_response').default(''),
    isPrivateComplaint: boolean('is_private_complaint').notNull().default(false),
    isVerifiedStay: boolean('is_verified_stay').notNull().default(true),
    status: text('status').notNull().default('published'), // published, flagged, hidden
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_reviews_property').on(table.propertyId)],
);

// 16. Notifications, Support, Platform Settings & Saved Itineraries
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'cascade' }),
    recipientProfileId: uuid('recipient_profile_id').references(() => profiles.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    link: text('link').default(''),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_notif_property').on(table.propertyId)],
);

export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').defaultRandom().primaryKey(),
  propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
  profileId: uuid('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
  contactEmail: text('contact_email').notNull(),
  subject: text('subject').notNull(),
  category: text('category').notNull().default('general'),
  description: text('description').notNull(),
  status: text('status').notNull().default('open'), // open, in_progress, resolved
  adminResponse: text('admin_response').default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const platformSettings = pgTable('platform_settings', {
  id: uuid('id').defaultRandom().primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    propertyId: uuid('property_id').references(() => properties.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').default('system'),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').default(''),
    details: jsonb('details').$type<Record<string, unknown>>().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_audit_created').on(table.createdAt)],
);

export const savedItineraries = pgTable('saved_itineraries', {
  id: uuid('id').defaultRandom().primaryKey(),
  profileId: uuid('profile_id').references(() => profiles.id, { onDelete: 'set null' }),
  destination: text('destination').notNull(),
  travelDates: text('travel_dates').default(''),
  travelers: integer('travelers').notNull().default(2),
  budget: text('budget').default('Moderate'),
  itineraryData: jsonb('itinerary_data').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
