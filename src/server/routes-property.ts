import express from 'express';
import crypto from 'crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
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
  inventoryTransactions,
  expenses,
  folioCharges,
  payments,
  knowledgeDocuments,
  transportProviders,
  transportRequests,
  reviews,
  notifications,
  aiUsageRecords,
  auditLogs,
} from '../db/schema.ts';
import { ensurePlatformDefaults } from '../db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  authorizePropertyAccess,
  calculateNights,
  datesOverlap,
  generateReservationCode,
  generateStayPin,
  slugify,
} from './access.ts';

export const propertyRouter = express.Router();

propertyRouter.use(async (_req, _res, next) => {
  await ensurePlatformDefaults();
  next();
});

// List real properties accessible to the authenticated user
propertyRouter.get('/properties', optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!req.profile) {
      res.json({ properties: [] });
      return;
    }

    if (req.profile.role === 'super_admin') {
      const all = await db
        .select()
        .from(properties)
        .where(eq(properties.isDemo, false))
        .orderBy(desc(properties.createdAt));
      res.json({ properties: all });
      return;
    }

    const ownedOrgs = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(eq(organizations.ownerId, req.profile.id));
    const orgIds = ownedOrgs.map((o) => o.id);

    const ownedProps = orgIds.length
      ? await db
          .select()
          .from(properties)
          .where(and(inArray(properties.organizationId, orgIds), eq(properties.isDemo, false)))
      : [];

    const memberLinks = await db
      .select({ propertyId: propertyMembers.propertyId })
      .from(propertyMembers)
      .where(and(eq(propertyMembers.email, req.profile.email.toLowerCase()), eq(propertyMembers.status, 'active')));
    const memberPropIds = memberLinks.map((m) => m.propertyId);

    const memberProps = memberPropIds.length
      ? await db
          .select()
          .from(properties)
          .where(and(inArray(properties.id, memberPropIds), eq(properties.isDemo, false)))
      : [];

    const map = new Map<string, typeof properties.$inferSelect>();
    for (const p of [...ownedProps, ...memberProps]) {
      map.set(p.id, p);
    }
    res.json({ properties: Array.from(map.values()) });
  } catch (err) {
    console.error('List properties error:', err);
    res.status(500).json({ error: 'Unable to load properties.' });
  }
});

// Create a new real hotel property (Onboarding Step 1)
propertyRouter.post('/properties', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      name: z.string().min(2).max(160),
      nepaliName: z.string().max(160).optional(),
      propertyType: z.string().default('hotel'),
      registrationNumber: z.string().max(100).optional(),
      ownerName: z.string().max(120).optional(),
      contactPhone: z.string().max(40).optional(),
      contactEmail: z.string().email().optional(),
      country: z.string().default('Nepal'),
      province: z.string().optional(),
      district: z.string().optional(),
      municipality: z.string().optional(),
      address: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
      description: z.string().optional(),
      guestPortalPin: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9]{4,12}$/, 'Room QR PIN must be 4 to 12 letters or digits.')
        .optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid hotel name and property details.' });
      return;
    }

    // Get or create organization for this owner
    let orgRows = await db
      .select()
      .from(organizations)
      .where(eq(organizations.ownerId, req.profile!.id))
      .limit(1);

    let orgId: string;
    if (orgRows.length) {
      orgId = orgRows[0].id;
    } else {
      const [newOrg] = await db
        .insert(organizations)
        .values({
          ownerId: req.profile!.id,
          name: `${parsed.data.name} Group`,
          country: parsed.data.country,
          currency: parsed.data.country === 'Nepal' ? 'NPR' : 'USD',
          timezone: parsed.data.country === 'Nepal' ? 'Asia/Kathmandu' : 'UTC',
        })
        .returning();
      orgId = newOrg.id;
    }

    let slug = slugify(parsed.data.name);
    const slugExists = await db.select({ id: properties.id }).from(properties).where(eq(properties.slug, slug)).limit(1);
    if (slugExists.length) {
      slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`;
    }

    const [created] = await db
      .insert(properties)
      .values({
        organizationId: orgId,
        slug,
        name: parsed.data.name.trim(),
        nepaliName: parsed.data.nepaliName || '',
        propertyType: parsed.data.propertyType,
        registrationNumber: parsed.data.registrationNumber || '',
        ownerName: parsed.data.ownerName || req.profile!.fullName,
        contactPhone: parsed.data.contactPhone || req.profile!.phone || '',
        contactEmail: parsed.data.contactEmail || req.profile!.email,
        country: parsed.data.country,
        province: parsed.data.province || 'Bagmati Province',
        district: parsed.data.district || 'Kathmandu',
        municipality: parsed.data.municipality || '',
        address: parsed.data.address || '',
        latitude: parsed.data.latitude ?? 27.7172,
        longitude: parsed.data.longitude ?? 85.324,
        description: parsed.data.description || '',
        coverImageUrl: '/src/assets/images/hero_himalayan_hotel_1797170058588.jpg',
        guestPortalPin: parsed.data.guestPortalPin || '2580',
        verificationStatus: 'pending',
        isPublished: false,
        isDemo: false,
        onboardingStep: 2,
      })
      .returning();

    await db.insert(propertyMembers).values({
      propertyId: created.id,
      profileId: req.profile!.id,
      fullName: req.profile!.fullName,
      email: req.profile!.email.toLowerCase(),
      role: 'hotel_owner',
      department: 'Management',
      status: 'active',
    });

    await db.insert(auditLogs).values({
      propertyId: created.id,
      actorEmail: req.profile!.email,
      action: 'property_created',
      entityType: 'property',
      entityId: created.id,
      details: { name: created.name, slug: created.slug },
    });

    res.status(201).json({ property: created });
  } catch (err) {
    console.error('Create property error:', err);
    res.status(500).json({ error: 'Unable to create property.' });
  }
});

// Update property settings, branding, website config, onboarding step
propertyRouter.patch('/properties/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed || !auth.property) {
      res.status(403).json({ error: auth.reason || 'Forbidden' });
      return;
    }

    const allowedFields = [
      'name',
      'nepaliName',
      'propertyType',
      'description',
      'registrationNumber',
      'ownerName',
      'contactPhone',
      'contactEmail',
      'country',
      'province',
      'district',
      'municipality',
      'address',
      'latitude',
      'longitude',
      'logoUrl',
      'coverImageUrl',
      'galleryImages',
      'brandPrimaryColor',
      'brandAccentColor',
      'websiteTheme',
      'facilities',
      'servicesConfig',
      'checkInTime',
      'checkOutTime',
      'cancellationPolicy',
      'bookingTerms',
      'wifiName',
      'wifiPassword',
      'guestPortalPin',
      'breakfastIncluded',
      'petFriendly',
      'familyFriendly',
      'isPublished',
      'onboardingStep',
      'aiConfig',
    ] as const;

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    let pinChanged = false;
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        if (key === 'guestPortalPin') {
          const pin = String(req.body.guestPortalPin).trim();
          if (!/^[A-Za-z0-9]{4,12}$/.test(pin)) {
            res.status(400).json({ error: 'Room QR PIN must be 4 to 12 letters or digits (no spaces).' });
            return;
          }
          patch.guestPortalPin = pin;
          pinChanged = pin !== auth.property.guestPortalPin;
        } else {
          patch[key] = req.body[key];
        }
      }
    }

    const [updated] = await db
      .update(properties)
      .set(patch)
      .where(eq(properties.id, auth.property.id))
      .returning();

    if (pinChanged) {
      await db.insert(auditLogs).values({
        propertyId: auth.property.id,
        actorEmail: req.profile?.email || 'owner',
        action: 'room_qr_pin_updated',
        entityType: 'property',
        entityId: auth.property.id,
        details: { note: 'Hotel-wide Room QR PIN changed; prior guest portal PIN sessions revoked.' },
      });
    }

    res.json({ property: updated });
  } catch (err) {
    console.error('Update property error:', err);
    res.status(500).json({ error: 'Unable to update property settings.' });
  }
});

// ================= DASHBOARD OVERVIEW METRICS (REAL DB AGGREGATES) =================

propertyRouter.get('/properties/:id/dashboard', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed || !auth.property) {
      res.status(403).json({ error: auth.reason || 'Forbidden' });
      return;
    }
    const propertyId = auth.property.id;
    const today = new Date().toISOString().slice(0, 10);

    const [
      propRooms,
      propRoomTypes,
      propReservations,
      propRequests,
      propHk,
      propOrders,
      propExpenses,
      propPayments,
      propReviews,
      propInventory,
      propNotifs,
      propMaint,
      propAiUsage,
    ] = await Promise.all([
      db.select().from(rooms).where(and(eq(rooms.propertyId, propertyId), eq(rooms.isArchived, false))),
      db.select().from(roomTypes).where(eq(roomTypes.propertyId, propertyId)),
      db.select().from(reservations).where(eq(reservations.propertyId, propertyId)).orderBy(desc(reservations.createdAt)),
      db.select().from(serviceRequests).where(eq(serviceRequests.propertyId, propertyId)).orderBy(desc(serviceRequests.createdAt)),
      db.select().from(housekeepingTasks).where(eq(housekeepingTasks.propertyId, propertyId)),
      db.select().from(foodOrders).where(eq(foodOrders.propertyId, propertyId)).orderBy(desc(foodOrders.createdAt)),
      db.select().from(expenses).where(eq(expenses.propertyId, propertyId)),
      db.select().from(payments).where(eq(payments.propertyId, propertyId)),
      db.select().from(reviews).where(and(eq(reviews.propertyId, propertyId), eq(reviews.isPrivateComplaint, false))),
      db.select().from(inventoryItems).where(eq(inventoryItems.propertyId, propertyId)),
      db.select().from(notifications).where(eq(notifications.propertyId, propertyId)).orderBy(desc(notifications.createdAt)).limit(20),
      db.select().from(maintenanceTickets).where(eq(maintenanceTickets.propertyId, propertyId)),
      db.select().from(aiUsageRecords).where(eq(aiUsageRecords.propertyId, propertyId)),
    ]);

    const totalRooms = propRooms.length;
    const occupiedRooms = propRooms.filter((r) => r.occupancyStatus === 'occupied').length;
    const availableRooms = propRooms.filter((r) => r.occupancyStatus === 'available').length;
    const outOfServiceRooms = propRooms.filter((r) => r.occupancyStatus === 'out_of_service').length;
    const occupancyPct = totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

    const upcomingArrivals = propReservations.filter(
      (r) => r.status === 'confirmed' && r.checkInDate >= today,
    ).length;
    const upcomingDepartures = propReservations.filter(
      (r) => r.status === 'checked_in' && r.checkOutDate >= today,
    ).length;
    const pendingReservations = propReservations.filter((r) => r.status === 'pending').length;

    const activeGuestRequests = propRequests.filter((r) => ['new', 'accepted', 'in_progress'].includes(r.status)).length;
    const pendingHousekeeping = propHk.filter((h) => h.status !== 'completed').length;
    const activeFoodOrders = propOrders.filter((o) =>
      ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery'].includes(o.status),
    ).length;

    const totalRevenueNpr = propPayments.reduce((sum, p) => sum + p.amountNpr, 0);
    const totalExpensesNpr = propExpenses.reduce((sum, e) => sum + e.amountNpr, 0);
    const activeConfirmedRes = propReservations.filter((r) => !['cancelled', 'no_show'].includes(r.status));
    const totalRoomNights = activeConfirmedRes.reduce((sum, r) => sum + r.nights, 0);
    const totalRoomRateSum = activeConfirmedRes.reduce((sum, r) => sum + r.nightlyRateNpr * r.nights, 0);
    const adrNpr = totalRoomNights > 0 ? Math.round(totalRoomRateSum / totalRoomNights) : 0;
    const revParNpr = totalRooms > 0 ? Math.round((adrNpr * occupancyPct) / 100) : 0;

    const avgSatisfaction =
      propReviews.length > 0
        ? Number((propReviews.reduce((sum, r) => sum + r.overallRating, 0) / propReviews.length).toFixed(1))
        : null;

    const completedWithTime = propRequests.filter((r) => r.completedAt);
    const avgResponseMinutes =
      completedWithTime.length > 0
        ? Math.round(
            completedWithTime.reduce(
              (sum, r) => sum + (new Date(r.completedAt!).getTime() - new Date(r.createdAt).getTime()) / 60000,
              0,
            ) / completedWithTime.length,
          )
        : null;

    const lowStockCount = propInventory.filter((i) => i.quantity <= i.minThreshold).length;
    const openMaintenance = propMaint.filter((m) => m.status === 'open' || m.status === 'in_progress').length;

    // Booking source breakdown for chart
    const sourceMap: Record<string, number> = {};
    for (const r of propReservations) {
      sourceMap[r.bookingSource] = (sourceMap[r.bookingSource] || 0) + 1;
    }

    const canSeeFinance = ['super_admin', 'hotel_owner', 'hotel_manager', 'accountant', 'receptionist'].includes(
      auth.effectiveRole || 'hotel_owner',
    );

    res.json({
      property: auth.property,
      effectiveRole: auth.effectiveRole,
      metrics: {
        totalRooms,
        availableRooms,
        occupiedRooms,
        outOfServiceRooms,
        occupancyPct,
        upcomingArrivals,
        upcomingDepartures,
        pendingReservations,
        activeGuestRequests,
        pendingHousekeeping,
        activeFoodOrders,
        openMaintenance,
        lowStockCount,
        monthlyRevenueNpr: canSeeFinance ? totalRevenueNpr : null,
        monthlyExpensesNpr: canSeeFinance ? totalExpensesNpr : null,
        estimatedNetNpr: canSeeFinance ? totalRevenueNpr - totalExpensesNpr : null,
        adrNpr: canSeeFinance ? adrNpr : null,
        revParNpr: canSeeFinance ? revParNpr : null,
        guestSatisfaction: avgSatisfaction,
        reviewCount: propReviews.length,
        avgResponseMinutes,
        aiRequestsCount: propAiUsage.length,
      },
      bookingSources: Object.entries(sourceMap).map(([source, count]) => ({ source, count })),
      roomTypesCount: propRoomTypes.length,
      recentReservations: propReservations.slice(0, 6),
      recentRequests: propRequests.slice(0, 6),
      recentOrders: propOrders.slice(0, 5),
      notifications: propNotifs,
    });
  } catch (err) {
    console.error('Dashboard overview error:', err);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

// ================= ROOM TYPES & ROOMS + BULK CREATE + QR =================

propertyRouter.get('/properties/:id/rooms', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [types, roomList] = await Promise.all([
      db.select().from(roomTypes).where(eq(roomTypes.propertyId, req.params.id)),
      db.select().from(rooms).where(and(eq(rooms.propertyId, req.params.id), eq(rooms.isArchived, false))),
    ]);
    res.json({ roomTypes: types, rooms: roomList });
  } catch (err) {
    console.error('Get rooms error:', err);
    res.status(500).json({ error: 'Unable to load rooms.' });
  }
});

propertyRouter.post('/properties/:id/room-types', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      name: z.string().min(2).max(120),
      description: z.string().max(800).optional(),
      baseRateNpr: z.number().int().min(100),
      maxGuests: z.number().int().min(1).max(20).default(2),
      bedConfiguration: z.string().default('1 King Bed'),
      amenities: z.array(z.string()).default([]),
      photoUrl: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid room category details.' });
      return;
    }
    const [created] = await db
      .insert(roomTypes)
      .values({
        propertyId: req.params.id,
        ...parsed.data,
        photoUrl: parsed.data.photoUrl || '/src/assets/images/room_deluxe_suite_1797170050990.jpg',
      })
      .returning();
    res.status(201).json({ roomType: created });
  } catch (err) {
    console.error('Create room type error:', err);
    res.status(500).json({ error: 'Unable to create room category.' });
  }
});

propertyRouter.post('/properties/:id/rooms', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      roomTypeId: z.string().uuid(),
      roomNumber: z.string().min(1).max(20),
      floor: z.number().int().min(0).max(99).default(1),
      notes: z.string().max(300).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid room details.' });
      return;
    }
    const [created] = await db
      .insert(rooms)
      .values({
        propertyId: req.params.id,
        roomTypeId: parsed.data.roomTypeId,
        roomNumber: parsed.data.roomNumber.trim(),
        floor: parsed.data.floor,
        notes: parsed.data.notes || '',
        qrToken: `rm-${crypto.randomBytes(6).toString('hex')}`,
      })
      .returning();
    res.status(201).json({ room: created });
  } catch (err) {
    console.error('Create room error:', err);
    res.status(500).json({ error: 'Unable to add room.' });
  }
});

propertyRouter.post('/properties/:id/rooms/bulk', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      roomTypeId: z.string().uuid(),
      floor: z.number().int().min(1).max(50),
      startNumber: z.number().int().min(1),
      count: z.number().int().min(1).max(30),
      prefix: z.string().max(8).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid bulk room parameters.' });
      return;
    }
    const toInsert = Array.from({ length: parsed.data.count }, (_, idx) => ({
      propertyId: req.params.id,
      roomTypeId: parsed.data.roomTypeId,
      roomNumber: `${parsed.data.prefix || ''}${parsed.data.startNumber + idx}`,
      floor: parsed.data.floor,
      qrToken: `rm-${crypto.randomBytes(6).toString('hex')}`,
    }));
    const created = await db.insert(rooms).values(toInsert).returning();
    res.status(201).json({ rooms: created });
  } catch (err) {
    console.error('Bulk room create error:', err);
    res.status(500).json({ error: 'Unable to bulk-create rooms.' });
  }
});

propertyRouter.patch('/properties/:id/rooms/:roomId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.occupancyStatus) patch.occupancyStatus = req.body.occupancyStatus;
    if (req.body.housekeepingStatus) patch.housekeepingStatus = req.body.housekeepingStatus;
    if (req.body.qrActive !== undefined) patch.qrActive = Boolean(req.body.qrActive);
    if (req.body.regenerateQr) patch.qrToken = `rm-${crypto.randomBytes(6).toString('hex')}`;
    if (req.body.notes !== undefined) patch.notes = String(req.body.notes);
    if (req.body.isArchived !== undefined) patch.isArchived = Boolean(req.body.isArchived);

    const [updated] = await db
      .update(rooms)
      .set(patch)
      .where(and(eq(rooms.id, req.params.roomId), eq(rooms.propertyId, req.params.id)))
      .returning();

    res.json({ room: updated });
  } catch (err) {
    console.error('Update room error:', err);
    res.status(500).json({ error: 'Unable to update room.' });
  }
});

// ================= RESERVATIONS, CHECK-IN, CHECKOUT & FOLIOS =================

propertyRouter.get('/properties/:id/reservations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const list = await db
      .select()
      .from(reservations)
      .where(eq(reservations.propertyId, req.params.id))
      .orderBy(desc(reservations.createdAt));

    // Redact guest ID notes for kitchen/maintenance/housekeeping roles
    const canSeePii = ['super_admin', 'hotel_owner', 'hotel_manager', 'receptionist', 'accountant'].includes(
      auth.effectiveRole || '',
    );
    res.json({
      reservations: list.map((r) => (canSeePii ? r : { ...r, idReferenceNote: '', stayPin: '****' })),
    });
  } catch (err) {
    console.error('List reservations error:', err);
    res.status(500).json({ error: 'Unable to fetch reservations.' });
  }
});

propertyRouter.post('/properties/:id/reservations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      roomTypeId: z.string().uuid(),
      assignedRoomId: z.string().uuid().optional().nullable(),
      guestName: z.string().min(2).max(120),
      guestEmail: z.string().email(),
      guestPhone: z.string().max(40).default(''),
      adults: z.number().int().min(1).default(2),
      children: z.number().int().min(0).default(0),
      checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      discountNpr: z.number().int().min(0).default(0),
      bookingSource: z.string().default('manual'),
      specialRequests: z.string().max(500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || parsed.data.checkOutDate <= parsed.data.checkInDate) {
      res.status(400).json({ error: 'Invalid reservation dates or guest details.' });
      return;
    }
    const data = parsed.data;

    const created = await db.transaction(async (tx) => {
      const [rt] = await tx
        .select()
        .from(roomTypes)
        .where(and(eq(roomTypes.id, data.roomTypeId), eq(roomTypes.propertyId, req.params.id)))
        .limit(1);
      if (!rt) throw Object.assign(new Error('Room category not found.'), { statusCode: 404 });

      const activeRooms = (
        await tx
          .select()
          .from(rooms)
          .where(and(eq(rooms.propertyId, req.params.id), eq(rooms.roomTypeId, rt.id), eq(rooms.isArchived, false)))
      ).filter((r) => r.occupancyStatus !== 'out_of_service');

      const existing = await tx
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.propertyId, req.params.id),
            eq(reservations.roomTypeId, rt.id),
            inArray(reservations.status, ['pending', 'confirmed', 'checked_in']),
          ),
        );

      const overlapping = existing.filter((r) =>
        datesOverlap(r.checkInDate, r.checkOutDate, data.checkInDate, data.checkOutDate),
      );

      if (overlapping.length >= activeRooms.length) {
        throw Object.assign(new Error('No available rooms in this category for the selected dates.'), { statusCode: 409 });
      }

      let roomId = data.assignedRoomId || null;
      if (roomId) {
        const chosen = activeRooms.find((r) => r.id === roomId);
        const alreadyBooked = overlapping.some((o) => o.assignedRoomId === roomId);
        if (!chosen || alreadyBooked) {
          throw Object.assign(new Error('Selected room is unavailable or out of service for those dates.'), {
            statusCode: 409,
          });
        }
      } else {
        const busyIds = new Set(overlapping.map((o) => o.assignedRoomId).filter(Boolean));
        roomId = activeRooms.find((r) => !busyIds.has(r.id))?.id || activeRooms[0]?.id || null;
      }

      const nights = calculateNights(data.checkInDate, data.checkOutDate);
      const subtotal = Math.max(0, nights * rt.baseRateNpr - data.discountNpr);
      const taxNpr = Math.round(subtotal * 0.13);
      const totalAmountNpr = subtotal + taxNpr;

      const [resRow] = await tx
        .insert(reservations)
        .values({
          propertyId: req.params.id,
          reservationCode: generateReservationCode(),
          roomTypeId: rt.id,
          assignedRoomId: roomId,
          guestName: data.guestName.trim(),
          guestEmail: data.guestEmail.toLowerCase().trim(),
          guestPhone: data.guestPhone,
          adults: data.adults,
          children: data.children,
          checkInDate: data.checkInDate,
          checkOutDate: data.checkOutDate,
          nights,
          nightlyRateNpr: rt.baseRateNpr,
          discountNpr: data.discountNpr,
          taxNpr,
          totalAmountNpr,
          status: 'confirmed',
          bookingSource: data.bookingSource,
          specialRequests: data.specialRequests,
          stayPin: generateStayPin(),
        })
        .returning();

      await tx.insert(folioCharges).values({
        propertyId: req.params.id,
        reservationId: resRow.id,
        chargeType: 'room',
        description: `${rt.name} (${nights} nights @ NPR ${rt.baseRateNpr.toLocaleString()} + 13% VAT)`,
        amountNpr: totalAmountNpr,
      });

      return resRow;
    });

    res.status(201).json({ reservation: created });
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to create reservation.' });
  }
});

// Check-in a reservation
propertyRouter.post('/properties/:id/reservations/:resId/check-in', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(reservations)
        .where(and(eq(reservations.id, req.params.resId), eq(reservations.propertyId, req.params.id)))
        .limit(1);
      if (!row) throw Object.assign(new Error('Reservation not found.'), { statusCode: 404 });

      const assignedRoomId = req.body.assignedRoomId || row.assignedRoomId;
      const [resUpdated] = await tx
        .update(reservations)
        .set({
          status: 'checked_in',
          assignedRoomId,
          digitalCheckInStatus: 'approved',
          updatedAt: new Date(),
        })
        .where(eq(reservations.id, row.id))
        .returning();

      if (assignedRoomId) {
        await tx
          .update(rooms)
          .set({ occupancyStatus: 'occupied' })
          .where(eq(rooms.id, assignedRoomId));
      }
      return resUpdated;
    });

    res.json({ reservation: updated });
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Check-in failed.' });
  }
});

// Check-out a reservation: revokes stayPin, marks room available+dirty, auto-creates housekeeping task
propertyRouter.post('/properties/:id/reservations/:resId/check-out', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .select()
        .from(reservations)
        .where(and(eq(reservations.id, req.params.resId), eq(reservations.propertyId, req.params.id)))
        .limit(1);
      if (!row) throw Object.assign(new Error('Reservation not found.'), { statusCode: 404 });

      const rotatedPin = generateStayPin();
      const [resUpdated] = await tx
        .update(reservations)
        .set({
          status: 'checked_out',
          checkoutRequested: false,
          stayPin: rotatedPin, // Rotate stay credentials to revoke previous guest portal session
          updatedAt: new Date(),
        })
        .where(eq(reservations.id, row.id))
        .returning();

      if (row.assignedRoomId) {
        await tx
          .update(rooms)
          .set({ occupancyStatus: 'available', housekeepingStatus: 'dirty' })
          .where(eq(rooms.id, row.assignedRoomId));

        await tx.insert(housekeepingTasks).values({
          propertyId: req.params.id,
          roomId: row.assignedRoomId,
          taskType: 'turnover',
          priority: 'high',
          status: 'pending',
          notes: `Automatic turnover cleaning generated after checkout of ${row.guestName} (${row.reservationCode}).`,
        });

        await tx.insert(notifications).values({
          propertyId: req.params.id,
          type: 'housekeeping',
          title: 'Turnover Cleaning Created',
          message: `Guest checked out (${row.reservationCode}). Room marked dirty and assigned to Housekeeping.`,
          link: '/dashboard/housekeeping',
        });
      }
      return resUpdated;
    });

    res.json({ reservation: updated });
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Checkout failed.' });
  }
});

propertyRouter.patch('/properties/:id/reservations/:resId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (req.body.status) patch.status = req.body.status;
    if (req.body.assignedRoomId !== undefined) patch.assignedRoomId = req.body.assignedRoomId;
    if (req.body.specialRequests !== undefined) patch.specialRequests = req.body.specialRequests;

    const [updated] = await db
      .update(reservations)
      .set(patch)
      .where(and(eq(reservations.id, req.params.resId), eq(reservations.propertyId, req.params.id)))
      .returning();
    res.json({ reservation: updated });
  } catch (err) {
    console.error('Update reservation error:', err);
    res.status(500).json({ error: 'Failed to update reservation.' });
  }
});

// Guest Folio & Payments
propertyRouter.get('/properties/:id/reservations/:resId/folio', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireFinancial: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [charges, paidRows, [resRow]] = await Promise.all([
      db.select().from(folioCharges).where(eq(folioCharges.reservationId, req.params.resId)).orderBy(desc(folioCharges.createdAt)),
      db.select().from(payments).where(eq(payments.reservationId, req.params.resId)).orderBy(desc(payments.createdAt)),
      db.select().from(reservations).where(eq(reservations.id, req.params.resId)).limit(1),
    ]);
    const totalChargesNpr = charges.reduce((sum, c) => sum + c.amountNpr, 0);
    const totalPaidNpr = paidRows.reduce((sum, p) => sum + p.amountNpr, 0);
    res.json({
      reservation: resRow,
      charges,
      payments: paidRows,
      summary: {
        totalChargesNpr,
        totalPaidNpr,
        balanceDueNpr: Math.max(0, totalChargesNpr - totalPaidNpr),
      },
    });
  } catch (err) {
    console.error('Folio fetch error:', err);
    res.status(500).json({ error: 'Unable to fetch guest folio.' });
  }
});

propertyRouter.post('/properties/:id/reservations/:resId/folio', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireFinancial: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      chargeType: z.enum(['room', 'food', 'laundry', 'transport', 'spa', 'other', 'discount']),
      description: z.string().min(2).max(200),
      amountNpr: z.number().int(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid folio charge details.' });
      return;
    }
    const amount = parsed.data.chargeType === 'discount' ? -Math.abs(parsed.data.amountNpr) : parsed.data.amountNpr;
    const [charge] = await db
      .insert(folioCharges)
      .values({
        propertyId: req.params.id,
        reservationId: req.params.resId,
        chargeType: parsed.data.chargeType,
        description: parsed.data.description,
        amountNpr: amount,
      })
      .returning();

    await db.insert(auditLogs).values({
      propertyId: req.params.id,
      actorEmail: req.profile?.email || 'staff',
      action: 'folio_charge_added',
      entityType: 'folio_charge',
      entityId: charge.id,
      details: parsed.data,
    });

    res.status(201).json({ charge });
  } catch (err) {
    console.error('Add folio charge error:', err);
    res.status(500).json({ error: 'Unable to add folio charge.' });
  }
});

propertyRouter.post('/properties/:id/reservations/:resId/payments', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireFinancial: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      amountNpr: z.number().int().min(1),
      method: z.enum(['cash', 'bank_transfer', 'external_digital']),
      referenceNote: z.string().max(200).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment amount or method.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [payment] = await tx
        .insert(payments)
        .values({
          propertyId: req.params.id,
          reservationId: req.params.resId,
          amountNpr: parsed.data.amountNpr,
          method: parsed.data.method,
          referenceNote: parsed.data.referenceNote || '',
          verifiedBy: req.profile?.fullName || 'Reception Staff',
        })
        .returning();

      const allCharges = await tx.select().from(folioCharges).where(eq(folioCharges.reservationId, req.params.resId));
      const allPayments = await tx.select().from(payments).where(eq(payments.reservationId, req.params.resId));
      const totalDue = allCharges.reduce((s, c) => s + c.amountNpr, 0);
      const totalPaid = allPayments.reduce((s, p) => s + p.amountNpr, 0);

      const paymentStatus = totalPaid >= totalDue ? 'paid' : totalPaid > 0 ? 'partial' : 'unpaid';
      await tx.update(reservations).set({ paymentStatus, updatedAt: new Date() }).where(eq(reservations.id, req.params.resId));
      return { payment, paymentStatus };
    });

    res.status(201).json(result);
  } catch (err) {
    console.error('Record payment error:', err);
    res.status(500).json({ error: 'Unable to record verified payment.' });
  }
});

// ================= SERVICE REQUESTS, HOUSEKEEPING, MAINTENANCE =================

propertyRouter.get('/properties/:id/requests', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const list = await db
      .select()
      .from(serviceRequests)
      .where(eq(serviceRequests.propertyId, req.params.id))
      .orderBy(desc(serviceRequests.createdAt));
    res.json({ requests: list });
  } catch (err) {
    console.error('Get requests error:', err);
    res.status(500).json({ error: 'Unable to load service requests.' });
  }
});

propertyRouter.patch('/properties/:id/requests/:reqId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.status) {
      patch.status = req.body.status;
      if (req.body.status === 'completed') patch.completedAt = new Date();
    }
    if (req.body.assignedStaffName !== undefined) patch.assignedStaffName = req.body.assignedStaffName;
    if (req.body.priority) patch.priority = req.body.priority;
    if (req.body.staffReply !== undefined) patch.staffReply = req.body.staffReply;
    if (req.body.translatedReply !== undefined) patch.translatedReply = req.body.translatedReply;
    if (req.body.translatedMessage !== undefined) patch.translatedMessage = req.body.translatedMessage;

    const [updated] = await db
      .update(serviceRequests)
      .set(patch)
      .where(and(eq(serviceRequests.id, req.params.reqId), eq(serviceRequests.propertyId, req.params.id)))
      .returning();
    res.json({ request: updated });
  } catch (err) {
    console.error('Update request error:', err);
    res.status(500).json({ error: 'Unable to update service request.' });
  }
});

propertyRouter.get('/properties/:id/housekeeping', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [tasks, roomList] = await Promise.all([
      db.select().from(housekeepingTasks).where(eq(housekeepingTasks.propertyId, req.params.id)).orderBy(desc(housekeepingTasks.createdAt)),
      db.select().from(rooms).where(and(eq(rooms.propertyId, req.params.id), eq(rooms.isArchived, false))),
    ]);
    res.json({ tasks, rooms: roomList });
  } catch (err) {
    console.error('Housekeeping fetch error:', err);
    res.status(500).json({ error: 'Unable to load housekeeping board.' });
  }
});

propertyRouter.post('/properties/:id/housekeeping', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [created] = await db
      .insert(housekeepingTasks)
      .values({
        propertyId: req.params.id,
        roomId: req.body.roomId,
        taskType: req.body.taskType || 'stayover',
        priority: req.body.priority || 'normal',
        assignedStaffName: req.body.assignedStaffName || 'Unassigned',
        notes: req.body.notes || '',
      })
      .returning();
    res.status(201).json({ task: created });
  } catch (err) {
    console.error('Create housekeeping task error:', err);
    res.status(500).json({ error: 'Unable to create housekeeping task.' });
  }
});

propertyRouter.patch('/properties/:id/housekeeping/:taskId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.status) {
      patch.status = req.body.status;
      if (req.body.status === 'completed') patch.completedAt = new Date();
    }
    if (req.body.assignedStaffName !== undefined) patch.assignedStaffName = req.body.assignedStaffName;
    if (req.body.checklist !== undefined) patch.checklist = req.body.checklist;
    if (req.body.notes !== undefined) patch.notes = req.body.notes;
    if (req.body.missingItems !== undefined) patch.missingItems = req.body.missingItems;

    const [updated] = await db
      .update(housekeepingTasks)
      .set(patch)
      .where(and(eq(housekeepingTasks.id, req.params.taskId), eq(housekeepingTasks.propertyId, req.params.id)))
      .returning();

    if (updated && req.body.status) {
      const nextHk =
        req.body.status === 'in_progress'
          ? 'cleaning'
          : req.body.status === 'ready_for_inspection'
            ? 'clean'
            : req.body.status === 'completed'
              ? 'inspected'
              : 'dirty';
      await db.update(rooms).set({ housekeepingStatus: nextHk }).where(eq(rooms.id, updated.roomId));
    }

    res.json({ task: updated });
  } catch (err) {
    console.error('Update housekeeping task error:', err);
    res.status(500).json({ error: 'Unable to update housekeeping task.' });
  }
});

// Maintenance tickets
propertyRouter.get('/properties/:id/maintenance', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const tickets = await db
      .select()
      .from(maintenanceTickets)
      .where(eq(maintenanceTickets.propertyId, req.params.id))
      .orderBy(desc(maintenanceTickets.createdAt));
    res.json({ tickets });
  } catch (err) {
    console.error('Maintenance fetch error:', err);
    res.status(500).json({ error: 'Unable to load maintenance tickets.' });
  }
});

propertyRouter.post('/properties/:id/maintenance', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [ticket] = await db
      .insert(maintenanceTickets)
      .values({
        propertyId: req.params.id,
        roomId: req.body.roomId || null,
        issueType: req.body.issueType || 'other',
        description: String(req.body.description || 'Maintenance issue reported'),
        priority: req.body.priority || 'normal',
        assignedTechnician: req.body.assignedTechnician || 'Unassigned',
        markOutOfService: Boolean(req.body.markOutOfService),
      })
      .returning();

    if (ticket.roomId && ticket.markOutOfService) {
      await db
        .update(rooms)
        .set({ occupancyStatus: 'out_of_service', housekeepingStatus: 'maintenance' })
        .where(eq(rooms.id, ticket.roomId));
    }
    res.status(201).json({ ticket });
  } catch (err) {
    console.error('Create maintenance error:', err);
    res.status(500).json({ error: 'Unable to create maintenance ticket.' });
  }
});

propertyRouter.patch('/properties/:id/maintenance/:ticketId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.status) {
      patch.status = req.body.status;
      if (req.body.status === 'resolved' || req.body.status === 'closed') patch.resolvedAt = new Date();
    }
    if (req.body.assignedTechnician !== undefined) patch.assignedTechnician = req.body.assignedTechnician;
    if (req.body.repairNotes !== undefined) patch.repairNotes = req.body.repairNotes;

    const [updated] = await db
      .update(maintenanceTickets)
      .set(patch)
      .where(and(eq(maintenanceTickets.id, req.params.ticketId), eq(maintenanceTickets.propertyId, req.params.id)))
      .returning();

    if (updated && updated.roomId && (req.body.status === 'resolved' || req.body.status === 'closed')) {
      await db
        .update(rooms)
        .set({ occupancyStatus: 'available', housekeepingStatus: 'dirty' })
        .where(eq(rooms.id, updated.roomId));
    }
    res.json({ ticket: updated });
  } catch (err) {
    console.error('Update maintenance error:', err);
    res.status(500).json({ error: 'Unable to update maintenance ticket.' });
  }
});

// ================= RESTAURANT MENU & KITCHEN DISPLAY SYSTEM =================

propertyRouter.get('/properties/:id/menu', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [categories, items] = await Promise.all([
      db.select().from(menuCategories).where(eq(menuCategories.propertyId, req.params.id)),
      db.select().from(menuItems).where(eq(menuItems.propertyId, req.params.id)),
    ]);
    res.json({ categories, items });
  } catch (err) {
    console.error('Get menu error:', err);
    res.status(500).json({ error: 'Unable to load restaurant menu.' });
  }
});

propertyRouter.post('/properties/:id/menu/categories', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [cat] = await db
      .insert(menuCategories)
      .values({ propertyId: req.params.id, name: String(req.body.name || 'New Category').trim() })
      .returning();
    res.status(201).json({ category: cat });
  } catch (err) {
    console.error('Create menu category error:', err);
    res.status(500).json({ error: 'Unable to create menu category.' });
  }
});

propertyRouter.post('/properties/:id/menu/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const schema = z.object({
      categoryId: z.string().uuid(),
      name: z.string().min(2).max(140),
      description: z.string().max(400).default(''),
      priceNpr: z.number().int().min(10),
      isVegetarian: z.boolean().default(false),
      isVegan: z.boolean().default(false),
      allergens: z.array(z.string()).default([]),
      prepTimeMinutes: z.number().int().min(1).max(180).default(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid menu item data.' });
      return;
    }
    const [item] = await db
      .insert(menuItems)
      .values({
        propertyId: req.params.id,
        ...parsed.data,
        photoUrl: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
      })
      .returning();
    res.status(201).json({ item });
  } catch (err) {
    console.error('Create menu item error:', err);
    res.status(500).json({ error: 'Unable to create menu item.' });
  }
});

propertyRouter.patch('/properties/:id/menu/items/:itemId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.isAvailable !== undefined) patch.isAvailable = Boolean(req.body.isAvailable);
    if (req.body.priceNpr !== undefined) patch.priceNpr = Number(req.body.priceNpr);
    if (req.body.name !== undefined) patch.name = String(req.body.name);
    const [item] = await db
      .update(menuItems)
      .set(patch)
      .where(and(eq(menuItems.id, req.params.itemId), eq(menuItems.propertyId, req.params.id)))
      .returning();
    res.json({ item });
  } catch (err) {
    console.error('Update menu item error:', err);
    res.status(500).json({ error: 'Unable to update menu item.' });
  }
});

propertyRouter.get('/properties/:id/orders', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const orders = await db
      .select()
      .from(foodOrders)
      .where(eq(foodOrders.propertyId, req.params.id))
      .orderBy(desc(foodOrders.createdAt));

    const orderIds = orders.map((o) => o.id);
    const items = orderIds.length
      ? await db.select().from(foodOrderItems).where(inArray(foodOrderItems.orderId, orderIds))
      : [];

    res.json({
      orders: orders.map((o) => ({
        ...o,
        items: items.filter((i) => i.orderId === o.id),
      })),
    });
  } catch (err) {
    console.error('Get food orders error:', err);
    res.status(500).json({ error: 'Unable to load kitchen orders.' });
  }
});

propertyRouter.patch('/properties/:id/orders/:orderId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (req.body.status) patch.status = req.body.status;
    if (req.body.estimatedPrepMinutes !== undefined) patch.estimatedPrepMinutes = Number(req.body.estimatedPrepMinutes);
    if (req.body.cancellationReason !== undefined) patch.cancellationReason = String(req.body.cancellationReason);

    const [updated] = await db
      .update(foodOrders)
      .set(patch)
      .where(and(eq(foodOrders.id, req.params.orderId), eq(foodOrders.propertyId, req.params.id)))
      .returning();
    res.json({ order: updated });
  } catch (err) {
    console.error('Update order error:', err);
    res.status(500).json({ error: 'Unable to update order status.' });
  }
});

// ================= INVENTORY, EXPENSES, STAFF, KNOWLEDGE, TRANSPORT, REVIEWS, NOTIFICATIONS =================

propertyRouter.get('/properties/:id/inventory', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [items, transactions] = await Promise.all([
      db.select().from(inventoryItems).where(eq(inventoryItems.propertyId, req.params.id)),
      db
        .select()
        .from(inventoryTransactions)
        .where(eq(inventoryTransactions.propertyId, req.params.id))
        .orderBy(desc(inventoryTransactions.createdAt))
        .limit(40),
    ]);
    res.json({ items, transactions });
  } catch (err) {
    console.error('Get inventory error:', err);
    res.status(500).json({ error: 'Unable to load inventory.' });
  }
});

propertyRouter.post('/properties/:id/inventory', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [item] = await db
      .insert(inventoryItems)
      .values({
        propertyId: req.params.id,
        name: String(req.body.name || 'Item').trim(),
        category: String(req.body.category || 'Housekeeping Supplies'),
        quantity: Math.max(0, Number(req.body.quantity || 0)),
        unit: String(req.body.unit || 'pcs'),
        minThreshold: Math.max(0, Number(req.body.minThreshold || 10)),
        purchasePriceNpr: Math.max(0, Number(req.body.purchasePriceNpr || 0)),
        supplierName: String(req.body.supplierName || ''),
        expiryDate: String(req.body.expiryDate || ''),
      })
      .returning();
    res.status(201).json({ item });
  } catch (err) {
    console.error('Create inventory error:', err);
    res.status(500).json({ error: 'Unable to add inventory item.' });
  }
});

propertyRouter.post('/properties/:id/inventory/:itemId/adjust', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const type = String(req.body.type || 'stock_in');
    const amount = Math.abs(Number(req.body.amount || 0));
    const delta = type === 'stock_in' ? amount : -amount;

    const updated = await db.transaction(async (tx) => {
      const [item] = await tx
        .select()
        .from(inventoryItems)
        .where(and(eq(inventoryItems.id, req.params.itemId), eq(inventoryItems.propertyId, req.params.id)))
        .limit(1);
      if (!item) throw Object.assign(new Error('Inventory item not found.'), { statusCode: 404 });
      const nextQty = item.quantity + delta;
      if (nextQty < 0) {
        throw Object.assign(new Error('Stock quantity cannot be negative.'), { statusCode: 400 });
      }
      const [row] = await tx
        .update(inventoryItems)
        .set({ quantity: nextQty, updatedAt: new Date() })
        .where(eq(inventoryItems.id, item.id))
        .returning();

      await tx.insert(inventoryTransactions).values({
        propertyId: req.params.id,
        inventoryItemId: item.id,
        type,
        quantityDelta: delta,
        unitCostNpr: item.purchasePriceNpr,
        notes: String(req.body.notes || ''),
      });
      return row;
    });

    res.json({ item: updated });
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    res.status(status).json({ error: err instanceof Error ? err.message : 'Stock adjustment failed.' });
  }
});

// Expenses (Financial role restricted)
propertyRouter.get('/properties/:id/expenses', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireFinancial: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [expenseRows, paymentRows] = await Promise.all([
      db.select().from(expenses).where(eq(expenses.propertyId, req.params.id)).orderBy(desc(expenses.expenseDate)),
      db.select().from(payments).where(eq(payments.propertyId, req.params.id)).orderBy(desc(payments.createdAt)),
    ]);
    res.json({ expenses: expenseRows, payments: paymentRows });
  } catch (err) {
    console.error('Get expenses error:', err);
    res.status(500).json({ error: 'Unable to load financial records.' });
  }
});

propertyRouter.post('/properties/:id/expenses', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireFinancial: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [created] = await db
      .insert(expenses)
      .values({
        propertyId: req.params.id,
        category: String(req.body.category || 'other'),
        description: String(req.body.description || '').trim(),
        amountNpr: Math.max(1, Number(req.body.amountNpr || 0)),
        expenseDate: String(req.body.expenseDate || new Date().toISOString().slice(0, 10)),
        vendor: String(req.body.vendor || ''),
      })
      .returning();
    res.status(201).json({ expense: created });
  } catch (err) {
    console.error('Create expense error:', err);
    res.status(500).json({ error: 'Unable to record expense.' });
  }
});

// Staff management
propertyRouter.get('/properties/:id/staff', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const staff = await db
      .select()
      .from(propertyMembers)
      .where(eq(propertyMembers.propertyId, req.params.id))
      .orderBy(desc(propertyMembers.createdAt));
    res.json({ staff });
  } catch (err) {
    console.error('Get staff error:', err);
    res.status(500).json({ error: 'Unable to load staff roster.' });
  }
});

propertyRouter.post('/properties/:id/staff', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [member] = await db
      .insert(propertyMembers)
      .values({
        propertyId: req.params.id,
        fullName: String(req.body.fullName || '').trim(),
        email: String(req.body.email || '').toLowerCase().trim(),
        phone: String(req.body.phone || ''),
        role: String(req.body.role || 'receptionist'),
        department: String(req.body.department || 'Front Desk'),
        shiftSchedule: String(req.body.shiftSchedule || '08:00 - 16:00'),
        status: 'active',
        inviteToken: crypto.randomBytes(12).toString('hex'),
      })
      .returning();
    res.status(201).json({ member });
  } catch (err) {
    console.error('Invite staff error:', err);
    res.status(500).json({ error: 'Unable to invite staff member.' });
  }
});

propertyRouter.patch('/properties/:id/staff/:memberId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id, { requireManager: true });
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const patch: Record<string, unknown> = {};
    if (req.body.status) patch.status = req.body.status;
    if (req.body.role) patch.role = req.body.role;
    if (req.body.department) patch.department = req.body.department;
    if (req.body.shiftSchedule) patch.shiftSchedule = req.body.shiftSchedule;
    const [updated] = await db
      .update(propertyMembers)
      .set(patch)
      .where(and(eq(propertyMembers.id, req.params.memberId), eq(propertyMembers.propertyId, req.params.id)))
      .returning();
    res.json({ member: updated });
  } catch (err) {
    console.error('Update staff error:', err);
    res.status(500).json({ error: 'Unable to update staff member.' });
  }
});

// Knowledge Base
propertyRouter.get('/properties/:id/knowledge', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const docs = await db
      .select()
      .from(knowledgeDocuments)
      .where(eq(knowledgeDocuments.propertyId, req.params.id))
      .orderBy(desc(knowledgeDocuments.updatedAt));
    res.json({ documents: docs });
  } catch (err) {
    console.error('Get knowledge error:', err);
    res.status(500).json({ error: 'Unable to load knowledge base.' });
  }
});

propertyRouter.post('/properties/:id/knowledge', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [doc] = await db
      .insert(knowledgeDocuments)
      .values({
        propertyId: req.params.id,
        title: String(req.body.title || 'Untitled Entry').trim(),
        category: String(req.body.category || 'policy'),
        content: String(req.body.content || '').trim(),
        sourceType: String(req.body.sourceType || 'manual'),
      })
      .returning();
    res.status(201).json({ document: doc });
  } catch (err) {
    console.error('Create knowledge error:', err);
    res.status(500).json({ error: 'Unable to save knowledge document.' });
  }
});

propertyRouter.delete('/properties/:id/knowledge/:docId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    await db
      .delete(knowledgeDocuments)
      .where(and(eq(knowledgeDocuments.id, req.params.docId), eq(knowledgeDocuments.propertyId, req.params.id)));
    res.json({ success: true });
  } catch (err) {
    console.error('Delete knowledge error:', err);
    res.status(500).json({ error: 'Unable to delete document.' });
  }
});

// Reviews & Hotel Responses
propertyRouter.get('/properties/:id/reviews', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const list = await db
      .select()
      .from(reviews)
      .where(eq(reviews.propertyId, req.params.id))
      .orderBy(desc(reviews.createdAt));
    res.json({ reviews: list });
  } catch (err) {
    console.error('Get reviews error:', err);
    res.status(500).json({ error: 'Unable to load reviews.' });
  }
});

propertyRouter.patch('/properties/:id/reviews/:reviewId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    // Managers can reply, never silently delete or alter guest ratings
    const [updated] = await db
      .update(reviews)
      .set({ hotelResponse: String(req.body.hotelResponse || '') })
      .where(and(eq(reviews.id, req.params.reviewId), eq(reviews.propertyId, req.params.id)))
      .returning();
    res.json({ review: updated });
  } catch (err) {
    console.error('Reply review error:', err);
    res.status(500).json({ error: 'Unable to save response.' });
  }
});

// Transport Providers & Requests
propertyRouter.get('/properties/:id/transport', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [providers, requests] = await Promise.all([
      db.select().from(transportProviders).where(eq(transportProviders.propertyId, req.params.id)),
      db.select().from(transportRequests).where(eq(transportRequests.propertyId, req.params.id)).orderBy(desc(transportRequests.createdAt)),
    ]);
    res.json({ providers, requests });
  } catch (err) {
    console.error('Get transport error:', err);
    res.status(500).json({ error: 'Unable to load transportation.' });
  }
});

propertyRouter.patch('/properties/:id/transport/requests/:reqId', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    const [updated] = await db
      .update(transportRequests)
      .set({
        ...(req.body.status ? { status: req.body.status } : {}),
        ...(req.body.quotedPriceNpr !== undefined ? { quotedPriceNpr: Number(req.body.quotedPriceNpr) } : {}),
      })
      .where(and(eq(transportRequests.id, req.params.reqId), eq(transportRequests.propertyId, req.params.id)))
      .returning();
    res.json({ request: updated });
  } catch (err) {
    console.error('Update transport request error:', err);
    res.status(500).json({ error: 'Unable to update transport request.' });
  }
});

// Notifications mark-read
propertyRouter.patch('/properties/:id/notifications/read-all', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const auth = await authorizePropertyAccess(req.profile, req.params.id);
    if (!auth.allowed) {
      res.status(403).json({ error: auth.reason });
      return;
    }
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.propertyId, req.params.id));
    res.json({ success: true });
  } catch (err) {
    console.error('Read notifications error:', err);
    res.status(500).json({ error: 'Unable to update notifications.' });
  }
});
