import express from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  profiles,
  properties,
  roomTypes,
  rooms,
  reservations,
  reviews,
  menuCategories,
  menuItems,
  travelListings,
  travelBookings,
  folioCharges,
  notifications,
  supportTickets,
} from '../db/schema.ts';
import { ensureDemoWorkspace } from '../db/seed.ts';
import { optionalAuth, requireAuth, signLocalToken, type AuthRequest } from '../middleware/auth.ts';
import { calculateNights, datesOverlap, generateReservationCode, generateStayPin } from './access.ts';

export const publicRouter = express.Router();

// Ensure isolated demo workspace exists on first public access
publicRouter.use(async (_req, _res, next) => {
  await ensureDemoWorkspace();
  next();
});

// ================= AUTH ROUTES =================

publicRouter.get('/auth/me', optionalAuth, async (req: AuthRequest, res) => {
  if (!req.profile) {
    res.json({ user: null });
    return;
  }
  res.json({ user: req.profile });
});

const registerSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  phone: z.string().max(40).optional(),
  role: z.enum(['hotel_owner', 'guest', 'travel_partner']).optional(),
});

publicRouter.post('/auth/register', async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name, email, and password (min 6 characters).' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const existing = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
      return;
    }
    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const uid = `local:${crypto.randomUUID()}`;
    const role = email === 'abishekjoshi45@gmail.com' ? 'super_admin' : parsed.data.role || 'hotel_owner';

    const [created] = await db
      .insert(profiles)
      .values({
        uid,
        email,
        fullName: parsed.data.fullName.trim(),
        phone: parsed.data.phone?.trim() || '',
        role,
        passwordHash,
      })
      .returning();

    const token = signLocalToken({
      uid: created.uid,
      email: created.email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        fullName: created.fullName,
        phone: created.phone,
        avatarUrl: created.avatarUrl,
        role: created.role,
        preferredLanguage: created.preferredLanguage,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

publicRouter.post('/auth/login', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please enter a valid email and password.' });
      return;
    }
    const email = parsed.data.email.toLowerCase().trim();
    const rows = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1);
    if (!rows.length || !rows[0].passwordHash) {
      res.status(401).json({ error: 'Invalid email or password. If you signed up with Google, use Google Sign-In.' });
      return;
    }
    const valid = await bcrypt.compare(parsed.data.password, rows[0].passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const user = rows[0];
    const token = signLocalToken({
      uid: user.uid,
      email: user.email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role,
        preferredLanguage: user.preferredLanguage,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

publicRouter.patch('/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      fullName: z.string().min(2).max(120).optional(),
      phone: z.string().max(40).optional(),
      preferredLanguage: z.enum(['en', 'ne']).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile update.' });
      return;
    }
    const [updated] = await db
      .update(profiles)
      .set({
        ...(parsed.data.fullName ? { fullName: parsed.data.fullName } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.preferredLanguage ? { preferredLanguage: parsed.data.preferredLanguage } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, req.profile!.id))
      .returning();

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        avatarUrl: updated.avatarUrl,
        role: updated.role,
        preferredLanguage: updated.preferredLanguage,
      },
    });
  } catch (err) {
    console.error('Profile update error:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ================= PUBLIC MARKETPLACE (PAHUNO STAY) =================

publicRouter.get('/public/properties', async (req, res) => {
  try {
    const q = String(req.query['q'] || '').trim().toLowerCase();
    const propertyType = String(req.query['type'] || '').trim();
    const includeDemo = req.query['includeDemo'] !== 'false';
    const maxPrice = Number(req.query['maxPrice'] || 0);
    const breakfastOnly = req.query['breakfast'] === 'true';

    const allProps = await db
      .select()
      .from(properties)
      .where(eq(properties.isPublished, true))
      .orderBy(desc(properties.verificationStatus), desc(properties.createdAt));

    const propIds = allProps.map((p) => p.id);
    const allRoomTypes = propIds.length
      ? await db.select().from(roomTypes).where(inArray(roomTypes.propertyId, propIds))
      : [];
    const allReviews = propIds.length
      ? await db
          .select()
          .from(reviews)
          .where(and(inArray(reviews.propertyId, propIds), eq(reviews.status, 'published'), eq(reviews.isPrivateComplaint, false)))
      : [];

    const enriched = allProps
      .filter((p) => (includeDemo ? true : !p.isDemo))
      .map((p) => {
        const pTypes = allRoomTypes.filter((rt) => rt.propertyId === p.id);
        const minRate = pTypes.length ? Math.min(...pTypes.map((t) => t.baseRateNpr)) : 0;
        const pReviews = allReviews.filter((r) => r.propertyId === p.id);
        const avgRating = pReviews.length
          ? Number((pReviews.reduce((acc, r) => acc + r.overallRating, 0) / pReviews.length).toFixed(1))
          : null;
        return {
          id: p.id,
          slug: p.slug,
          name: p.name,
          nepaliName: p.nepaliName,
          propertyType: p.propertyType,
          description: p.description,
          country: p.country,
          province: p.province,
          district: p.district,
          municipality: p.municipality,
          address: p.address,
          latitude: p.latitude,
          longitude: p.longitude,
          logoUrl: p.logoUrl,
          coverImageUrl: p.coverImageUrl,
          facilities: p.facilities,
          breakfastIncluded: p.breakfastIncluded,
          familyFriendly: p.familyFriendly,
          petFriendly: p.petFriendly,
          currency: p.currency,
          verificationStatus: p.verificationStatus,
          isDemo: p.isDemo,
          startingRateNpr: minRate,
          roomTypeCount: pTypes.length,
          reviewCount: pReviews.length,
          averageRating: avgRating,
        };
      })
      .filter((p) => {
        if (q) {
          const hay = `${p.name} ${p.district} ${p.municipality} ${p.province} ${p.country} ${p.description}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (propertyType && propertyType !== 'all' && p.propertyType !== propertyType) return false;
        if (maxPrice > 0 && p.startingRateNpr > maxPrice) return false;
        if (breakfastOnly && !p.breakfastIncluded) return false;
        return true;
      });

    res.json({ properties: enriched });
  } catch (err) {
    console.error('Public properties fetch error:', err);
    res.status(500).json({ error: 'Unable to load properties right now.' });
  }
});

// ================= INDIVIDUAL PUBLIC HOTEL WEBSITE =================

publicRouter.get('/public/properties/:slug', async (req, res) => {
  try {
    const slug = req.params.slug;
    const propRows = await db.select().from(properties).where(eq(properties.slug, slug)).limit(1);
    if (!propRows.length || !propRows[0].isPublished) {
      res.status(404).json({ error: 'Hotel website not found or unpublished.' });
      return;
    }
    const p = propRows[0];

    const [pRoomTypes, pRooms, pMenuCats, pMenuItems, pReviews] = await Promise.all([
      db.select().from(roomTypes).where(eq(roomTypes.propertyId, p.id)),
      db.select().from(rooms).where(and(eq(rooms.propertyId, p.id), eq(rooms.isArchived, false))),
      db.select().from(menuCategories).where(and(eq(menuCategories.propertyId, p.id), eq(menuCategories.isActive, true))),
      db.select().from(menuItems).where(and(eq(menuItems.propertyId, p.id), eq(menuItems.isAvailable, true))),
      db
        .select()
        .from(reviews)
        .where(and(eq(reviews.propertyId, p.id), eq(reviews.status, 'published'), eq(reviews.isPrivateComplaint, false)))
        .orderBy(desc(reviews.createdAt)),
    ]);

    // Never leak wifiPassword or private registration numbers on public marketing page
    res.json({
      property: {
        id: p.id,
        slug: p.slug,
        name: p.name,
        nepaliName: p.nepaliName,
        propertyType: p.propertyType,
        description: p.description,
        contactPhone: p.contactPhone,
        contactEmail: p.contactEmail,
        country: p.country,
        province: p.province,
        district: p.district,
        municipality: p.municipality,
        address: p.address,
        latitude: p.latitude,
        longitude: p.longitude,
        logoUrl: p.logoUrl,
        coverImageUrl: p.coverImageUrl,
        galleryImages: p.galleryImages,
        brandPrimaryColor: p.brandPrimaryColor,
        brandAccentColor: p.brandAccentColor,
        websiteTheme: p.websiteTheme,
        facilities: p.facilities,
        checkInTime: p.checkInTime,
        checkOutTime: p.checkOutTime,
        cancellationPolicy: p.cancellationPolicy,
        bookingTerms: p.bookingTerms,
        currency: p.currency,
        timezone: p.timezone,
        breakfastIncluded: p.breakfastIncluded,
        verificationStatus: p.verificationStatus,
        isDemo: p.isDemo,
      },
      roomTypes: pRoomTypes.map((rt) => ({
        ...rt,
        bookableUnits: pRooms.filter((r) => r.roomTypeId === rt.id && r.occupancyStatus !== 'out_of_service').length,
      })),
      menuCategories: pMenuCats,
      menuItems: pMenuItems,
      reviews: pReviews,
    });
  } catch (err) {
    console.error('Public property detail error:', err);
    res.status(500).json({ error: 'Unable to load hotel website.' });
  }
});

// ================= TRANSACTIONAL DIRECT BOOKING ENGINE =================

const publicBookingSchema = z.object({
  propertyId: z.string().uuid(),
  roomTypeId: z.string().uuid(),
  guestName: z.string().min(2).max(120),
  guestEmail: z.string().email(),
  guestPhone: z.string().min(5).max(40),
  adults: z.number().int().min(1).max(12),
  children: z.number().int().min(0).max(10).default(0),
  checkInDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  checkOutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  specialRequests: z.string().max(500).optional(),
  bookingSource: z.enum(['direct_website', 'pahuno_stay']).optional(),
});

publicRouter.post('/public/reservations', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const parsed = publicBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required reservation fields accurately.' });
      return;
    }
    const data = parsed.data;
    if (data.checkOutDate <= data.checkInDate) {
      res.status(400).json({ error: 'Check-out date must be after check-in date.' });
      return;
    }

    const result = await db.transaction(async (tx) => {
      const [prop] = await tx.select().from(properties).where(eq(properties.id, data.propertyId)).limit(1);
      if (!prop || !prop.isPublished) {
        throw Object.assign(new Error('Property is not available for public booking.'), { statusCode: 404 });
      }
      if (prop.isDemo) {
        throw Object.assign(
          new Error('Real public bookings are disabled in the Demonstration Workspace. Register your own hotel free to accept live direct reservations.'),
          { statusCode: 400 },
        );
      }

      const [rt] = await tx
        .select()
        .from(roomTypes)
        .where(and(eq(roomTypes.id, data.roomTypeId), eq(roomTypes.propertyId, prop.id)))
        .limit(1);
      if (!rt) {
        throw Object.assign(new Error('Selected room category was not found.'), { statusCode: 404 });
      }

      // Lock/check bookable inventory inside transaction to prevent double bookings
      const bookableRooms = await tx
        .select()
        .from(rooms)
        .where(
          and(
            eq(rooms.propertyId, prop.id),
            eq(rooms.roomTypeId, rt.id),
            eq(rooms.isArchived, false),
          ),
        );

      const activeBookable = bookableRooms.filter((r) => r.occupancyStatus !== 'out_of_service');
      if (activeBookable.length === 0) {
        throw Object.assign(new Error('No rooms in this category are currently in service.'), { statusCode: 409 });
      }

      const existingRes = await tx
        .select()
        .from(reservations)
        .where(
          and(
            eq(reservations.propertyId, prop.id),
            eq(reservations.roomTypeId, rt.id),
            inArray(reservations.status, ['pending', 'confirmed', 'checked_in']),
          ),
        );

      const overlapping = existingRes.filter((r) =>
        datesOverlap(r.checkInDate, r.checkOutDate, data.checkInDate, data.checkOutDate),
      );

      if (overlapping.length >= activeBookable.length) {
        throw Object.assign(
          new Error('Selected room category is fully booked for these dates. Please choose different dates or another room category.'),
          { statusCode: 409 },
        );
      }

      const occupiedRoomIds = new Set(overlapping.map((r) => r.assignedRoomId).filter(Boolean));
      const freeRoom = activeBookable.find((r) => !occupiedRoomIds.has(r.id)) || activeBookable[0];

      const nights = calculateNights(data.checkInDate, data.checkOutDate);
      const roomSubtotal = nights * rt.baseRateNpr;
      const taxNpr = Math.round(roomSubtotal * 0.13);
      const totalAmountNpr = roomSubtotal + taxNpr;

      const [created] = await tx
        .insert(reservations)
        .values({
          propertyId: prop.id,
          reservationCode: generateReservationCode(),
          roomTypeId: rt.id,
          assignedRoomId: freeRoom.id,
          guestProfileId: req.profile?.id ?? null,
          guestName: data.guestName.trim(),
          guestEmail: data.guestEmail.toLowerCase().trim(),
          guestPhone: data.guestPhone.trim(),
          adults: data.adults,
          children: data.children,
          checkInDate: data.checkInDate,
          checkOutDate: data.checkOutDate,
          nights,
          nightlyRateNpr: rt.baseRateNpr,
          discountNpr: 0,
          taxNpr,
          totalAmountNpr,
          paymentStatus: 'unpaid',
          status: 'confirmed',
          bookingSource: data.bookingSource || 'direct_website',
          specialRequests: data.specialRequests || '',
          stayPin: generateStayPin(),
        })
        .returning();

      await tx.insert(folioCharges).values({
        propertyId: prop.id,
        reservationId: created.id,
        chargeType: 'room',
        description: `${rt.name} (${nights} night${nights > 1 ? 's' : ''} @ NPR ${rt.baseRateNpr.toLocaleString()} + 13% VAT)`,
        amountNpr: totalAmountNpr,
      });

      await tx.insert(notifications).values({
        propertyId: prop.id,
        type: 'new_reservation',
        title: `New Direct Booking: ${created.reservationCode}`,
        message: `${created.guestName} reserved ${rt.name} (${data.checkInDate} to ${data.checkOutDate}) — 0% platform commission.`,
        link: '/dashboard/reservations',
      });

      return { reservation: created, propertyName: prop.name, roomTypeName: rt.name };
    });

    res.status(201).json(result);
  } catch (err: unknown) {
    const status = (err as { statusCode?: number })?.statusCode || 500;
    const message = err instanceof Error ? err.message : 'Unable to create reservation.';
    res.status(status).json({ error: message });
  }
});

// ================= DIGITAL CHECK-IN =================

publicRouter.get('/public/check-in/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase().trim();
    const rows = await db
      .select({
        reservation: reservations,
        propertyName: properties.name,
        propertySlug: properties.slug,
        checkInTime: properties.checkInTime,
        checkOutTime: properties.checkOutTime,
        cancellationPolicy: properties.cancellationPolicy,
        bookingTerms: properties.bookingTerms,
        roomTypeName: roomTypes.name,
      })
      .from(reservations)
      .innerJoin(properties, eq(reservations.propertyId, properties.id))
      .innerJoin(roomTypes, eq(reservations.roomTypeId, roomTypes.id))
      .where(eq(reservations.reservationCode, code))
      .limit(1);

    if (!rows.length) {
      res.status(404).json({ error: 'Reservation code not found.' });
      return;
    }

    const row = rows[0];
    res.json({
      reservationCode: row.reservation.reservationCode,
      guestName: row.reservation.guestName,
      checkInDate: row.reservation.checkInDate,
      checkOutDate: row.reservation.checkOutDate,
      nights: row.reservation.nights,
      adults: row.reservation.adults,
      children: row.reservation.children,
      status: row.reservation.status,
      digitalCheckInStatus: row.reservation.digitalCheckInStatus,
      estimatedArrivalTime: row.reservation.estimatedArrivalTime,
      specialRequests: row.reservation.specialRequests,
      policyConsent: row.reservation.policyConsent,
      propertyName: row.propertyName,
      propertySlug: row.propertySlug,
      roomTypeName: row.roomTypeName,
      checkInTime: row.checkInTime,
      checkOutTime: row.checkOutTime,
      cancellationPolicy: row.cancellationPolicy,
      bookingTerms: row.bookingTerms,
    });
  } catch (err) {
    console.error('Digital check-in lookup error:', err);
    res.status(500).json({ error: 'Unable to retrieve reservation.' });
  }
});

publicRouter.post('/public/check-in/:code', async (req, res) => {
  try {
    const code = req.params.code.toUpperCase().trim();
    const schema = z.object({
      guestPhone: z.string().min(5).max(40),
      estimatedArrivalTime: z.string().min(3).max(20),
      accompanyingGuests: z.array(z.string().max(100)).max(10).default([]),
      idReferenceNote: z.string().max(120).optional(),
      specialRequests: z.string().max(500).optional(),
      policyConsent: z.literal(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please confirm hotel policies and fill in arrival details.' });
      return;
    }

    const [updated] = await db
      .update(reservations)
      .set({
        guestPhone: parsed.data.guestPhone,
        estimatedArrivalTime: parsed.data.estimatedArrivalTime,
        accompanyingGuests: parsed.data.accompanyingGuests,
        idReferenceNote: parsed.data.idReferenceNote || '',
        specialRequests: parsed.data.specialRequests || '',
        policyConsent: true,
        digitalCheckInStatus: 'submitted',
        updatedAt: new Date(),
      })
      .where(eq(reservations.reservationCode, code))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }

    await db.insert(notifications).values({
      propertyId: updated.propertyId,
      type: 'digital_checkin',
      title: `Digital Check-In Submitted (${updated.reservationCode})`,
      message: `${updated.guestName} completed pre-arrival digital check-in (ETA ${parsed.data.estimatedArrivalTime}).`,
      link: '/dashboard/check-in',
    });

    res.json({ success: true, digitalCheckInStatus: updated.digitalCheckInStatus });
  } catch (err) {
    console.error('Digital check-in submit error:', err);
    res.status(500).json({ error: 'Unable to submit digital check-in.' });
  }
});

// ================= PAHUNO TRAVEL MARKETPLACE =================

publicRouter.get('/public/travel', async (_req, res) => {
  try {
    const listings = await db
      .select()
      .from(travelListings)
      .where(eq(travelListings.isApproved, true))
      .orderBy(desc(travelListings.createdAt));
    res.json({ listings });
  } catch (err) {
    console.error('Public travel fetch error:', err);
    res.status(500).json({ error: 'Unable to load travel experiences.' });
  }
});

publicRouter.post('/public/travel/:id/book', async (req, res) => {
  try {
    const listingId = req.params.id;
    const schema = z.object({
      guestName: z.string().min(2).max(120),
      guestEmail: z.string().email(),
      guestPhone: z.string().min(5).max(40),
      travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      guestsCount: z.number().int().min(1).max(20),
      notes: z.string().max(400).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required traveler booking details.' });
      return;
    }
    const [listing] = await db.select().from(travelListings).where(eq(travelListings.id, listingId)).limit(1);
    if (!listing || !listing.isApproved) {
      res.status(404).json({ error: 'Experience listing not found.' });
      return;
    }
    const [booking] = await db
      .insert(travelBookings)
      .values({
        listingId: listing.id,
        guestName: parsed.data.guestName,
        guestEmail: parsed.data.guestEmail,
        guestPhone: parsed.data.guestPhone,
        travelDate: parsed.data.travelDate,
        guestsCount: parsed.data.guestsCount,
        totalNpr: listing.priceNpr * parsed.data.guestsCount,
        status: 'pending',
        notes: parsed.data.notes || '',
      })
      .returning();

    res.status(201).json({
      booking,
      notice: listing.isDemo
        ? 'Demo booking request recorded in isolated demo mode. No real charge was processed.'
        : 'Booking request submitted with 0% PAHUNO commission. The tour provider will confirm availability directly.',
    });
  } catch (err) {
    console.error('Travel booking error:', err);
    res.status(500).json({ error: 'Unable to submit travel booking request.' });
  }
});

// ================= SUPPORT TICKETS =================

publicRouter.post('/support/tickets', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      contactEmail: z.string().email(),
      subject: z.string().min(3).max(160),
      category: z.string().max(60).default('general'),
      description: z.string().min(10).max(2000),
      propertyId: z.string().uuid().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide an email, subject, and description (min 10 chars).' });
      return;
    }
    const [ticket] = await db
      .insert(supportTickets)
      .values({
        profileId: req.profile?.id ?? null,
        propertyId: parsed.data.propertyId ?? null,
        contactEmail: parsed.data.contactEmail,
        subject: parsed.data.subject,
        category: parsed.data.category,
        description: parsed.data.description,
      })
      .returning();
    res.status(201).json({ ticket });
  } catch (err) {
    console.error('Support ticket create error:', err);
    res.status(500).json({ error: 'Unable to submit support ticket.' });
  }
});

publicRouter.get('/support/tickets', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(supportTickets)
      .where(
        sql`${supportTickets.profileId} = ${req.profile!.id} OR ${supportTickets.contactEmail} = ${req.profile!.email}`,
      )
      .orderBy(desc(supportTickets.createdAt));
    res.json({ tickets: rows });
  } catch (err) {
    console.error('Support ticket fetch error:', err);
    res.status(500).json({ error: 'Unable to load support tickets.' });
  }
});
