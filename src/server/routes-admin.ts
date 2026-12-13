import express from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  profiles,
  properties,
  rooms,
  reservations,
  serviceRequests,
  foodOrders,
  reviews,
  travelListings,
  aiUsageRecords,
  supportTickets,
  platformSettings,
  auditLogs,
  housekeepingTasks,
} from '../db/schema.ts';
import { ensureDemoWorkspace } from '../db/seed.ts';
import { optionalAuth, requireSuperAdmin, type AuthRequest } from '../middleware/auth.ts';

export const adminStaffRouter = express.Router();

adminStaffRouter.use(async (_req, _res, next) => {
  await ensureDemoWorkspace();
  next();
});

// ================= PAHUNO STAFF MOBILE WORKSPACE =================

adminStaffRouter.get('/staff/workspace', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const propertyId = String(req.query['propertyId'] || '');
    let prop: typeof properties.$inferSelect | undefined;
    if (propertyId) {
      const rows = await db.select().from(properties).where(eq(properties.id, propertyId)).limit(1);
      prop = rows[0];
    } else {
      const demoRows = await db.select().from(properties).where(eq(properties.isDemo, true)).limit(1);
      prop = demoRows[0];
    }
    if (!prop) {
      res.status(404).json({ error: 'Workspace property not found.' });
      return;
    }

    const [requests, hkTasks, propRooms, orders] = await Promise.all([
      db.select().from(serviceRequests).where(eq(serviceRequests.propertyId, prop.id)).orderBy(desc(serviceRequests.createdAt)),
      db.select().from(housekeepingTasks).where(eq(housekeepingTasks.propertyId, prop.id)).orderBy(desc(housekeepingTasks.createdAt)),
      db.select().from(rooms).where(eq(rooms.propertyId, prop.id)),
      db.select().from(foodOrders).where(eq(foodOrders.propertyId, prop.id)).orderBy(desc(foodOrders.createdAt)).limit(20),
    ]);

    const roomNumById = new Map(propRooms.map((r) => [r.id, r.roomNumber]));
    res.json({
      property: { id: prop.id, name: prop.name, isDemo: prop.isDemo },
      requests: requests.map((r) => ({ ...r, roomNumber: r.roomId ? roomNumById.get(r.roomId) || '—' : '—' })),
      housekeepingTasks: hkTasks.map((t) => ({ ...t, roomNumber: roomNumById.get(t.roomId) || '—' })),
      activeOrders: orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)),
    });
  } catch (err) {
    console.error('Staff workspace error:', err);
    res.status(500).json({ error: 'Unable to load staff tasks.' });
  }
});

// ================= SUPER ADMINISTRATOR CONSOLE =================

adminStaffRouter.get('/admin/overview', requireSuperAdmin, async (_req: AuthRequest, res) => {
  try {
    const [
      allProperties,
      allProfiles,
      allRooms,
      allReservations,
      allRequests,
      allOrders,
      allReviews,
      allTravel,
      allAiUsage,
      allTickets,
      allSettings,
      recentLogs,
    ] = await Promise.all([
      db.select().from(properties).orderBy(desc(properties.createdAt)),
      db.select({
        id: profiles.id,
        email: profiles.email,
        fullName: profiles.fullName,
        role: profiles.role,
        isActive: profiles.isActive,
        createdAt: profiles.createdAt,
      }).from(profiles).orderBy(desc(profiles.createdAt)),
      db.select().from(rooms),
      db.select().from(reservations),
      db.select().from(serviceRequests),
      db.select().from(foodOrders),
      db.select().from(reviews).orderBy(desc(reviews.createdAt)),
      db.select().from(travelListings).orderBy(desc(travelListings.createdAt)),
      db.select().from(aiUsageRecords).orderBy(desc(aiUsageRecords.createdAt)).limit(200),
      db.select().from(supportTickets).orderBy(desc(supportTickets.createdAt)),
      db.select().from(platformSettings),
      db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
    ]);

    const settingsMap: Record<string, Record<string, unknown>> = {};
    for (const s of allSettings) settingsMap[s.key] = s.value;

    const systemHealth = {
      database: Boolean(process.env['SQL_HOST']),
      authentication: true,
      aiProvider: Boolean(process.env['GEMINI_API_KEY'] && process.env['GEMINI_API_KEY'] !== 'MY_GEMINI_API_KEY'),
      browserVoice: 'Browser Web Speech API (client-dependent)',
      notifications: 'In-app database notifications active',
      maps: 'Leaflet + OpenStreetMap tiles active',
      payments: 'Not configured (Free launch — direct reception/cash settlement)',
    };

    res.json({
      metrics: {
        totalProperties: allProperties.length,
        verifiedProperties: allProperties.filter((p) => p.verificationStatus === 'verified' && !p.isDemo).length,
        pendingVerifications: allProperties.filter((p) => p.verificationStatus === 'pending').length,
        totalUsers: allProfiles.length,
        totalRooms: allRooms.length,
        totalReservations: allReservations.length,
        totalServiceRequests: allRequests.length,
        totalFoodOrders: allOrders.length,
        totalAiRequests: allAiUsage.length,
        openSupportTickets: allTickets.filter((t) => t.status !== 'resolved').length,
      },
      properties: allProperties,
      users: allProfiles,
      reviews: allReviews,
      travelListings: allTravel,
      aiUsage: allAiUsage,
      supportTickets: allTickets,
      settings: settingsMap,
      auditLogs: recentLogs,
      systemHealth,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load platform overview.' });
  }
});

adminStaffRouter.patch('/admin/properties/:id/verify', requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const status = String(req.body.verificationStatus || 'verified');
    const [updated] = await db
      .update(properties)
      .set({
        verificationStatus: status,
        verificationNotes: String(req.body.verificationNotes || ''),
        ...(status === 'suspended' ? { isPublished: false } : {}),
        updatedAt: new Date(),
      })
      .where(eq(properties.id, req.params.id))
      .returning();

    await db.insert(auditLogs).values({
      propertyId: updated?.id,
      actorEmail: req.profile!.email,
      action: `property_${status}`,
      entityType: 'property',
      entityId: req.params.id,
    });

    res.json({ property: updated });
  } catch (err) {
    console.error('Admin verify property error:', err);
    res.status(500).json({ error: 'Unable to update verification status.' });
  }
});

adminStaffRouter.patch('/admin/settings/:key', requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const [saved] = await db
      .insert(platformSettings)
      .values({ key: req.params.key, value: req.body.value || {} })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value: req.body.value || {}, updatedAt: new Date() },
      })
      .returning();

    await db.insert(auditLogs).values({
      actorEmail: req.profile!.email,
      action: 'platform_settings_updated',
      entityType: 'platform_settings',
      entityId: req.params.key,
    });

    res.json({ setting: saved });
  } catch (err) {
    console.error('Admin update settings error:', err);
    res.status(500).json({ error: 'Unable to save platform settings.' });
  }
});

adminStaffRouter.patch('/admin/support/:ticketId', requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const [updated] = await db
      .update(supportTickets)
      .set({
        status: String(req.body.status || 'in_progress'),
        adminResponse: String(req.body.adminResponse || ''),
      })
      .where(eq(supportTickets.id, req.params.ticketId))
      .returning();
    res.json({ ticket: updated });
  } catch (err) {
    console.error('Admin support update error:', err);
    res.status(500).json({ error: 'Unable to update ticket.' });
  }
});

adminStaffRouter.patch('/admin/travel/:listingId', requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const [updated] = await db
      .update(travelListings)
      .set({ isApproved: Boolean(req.body.isApproved) })
      .where(eq(travelListings.id, req.params.listingId))
      .returning();
    res.json({ listing: updated });
  } catch (err) {
    console.error('Admin travel moderation error:', err);
    res.status(500).json({ error: 'Unable to update listing.' });
  }
});

adminStaffRouter.patch('/admin/reviews/:reviewId', requireSuperAdmin, async (req: AuthRequest, res) => {
  try {
    const [updated] = await db
      .update(reviews)
      .set({ status: String(req.body.status || 'published') })
      .where(eq(reviews.id, req.params.reviewId))
      .returning();
    res.json({ review: updated });
  } catch (err) {
    console.error('Admin review moderation error:', err);
    res.status(500).json({ error: 'Unable to update review moderation status.' });
  }
});
