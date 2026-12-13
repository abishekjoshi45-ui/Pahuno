import crypto from 'crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { organizations, properties, propertyMembers } from '../db/schema.ts';
import type { AuthenticatedProfile } from '../middleware/auth.ts';

const STAY_TOKEN_SECRET = process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

export interface StaySessionPayload {
  propertyId: string;
  roomId: string;
  reservationId: string;
  stayPin: string;
  exp: number;
}

export function signStayToken(payload: StaySessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', STAY_TOKEN_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyStayToken(token: string | undefined): StaySessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expected = crypto.createHmac('sha256', STAY_TOKEN_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as StaySessionPayload;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const FINANCIAL_ROLES = new Set(['super_admin', 'hotel_owner', 'hotel_manager', 'accountant', 'receptionist']);
export const MANAGER_ROLES = new Set(['super_admin', 'hotel_owner', 'hotel_manager']);

export async function authorizePropertyAccess(
  profile: AuthenticatedProfile | undefined,
  propertyId: string,
  options: { requireFinancial?: boolean; requireManager?: boolean; allowDemoPublic?: boolean } = {},
): Promise<{
  allowed: boolean;
  property?: typeof properties.$inferSelect;
  effectiveRole?: string;
  reason?: string;
}> {
  const propRows = await db.select().from(properties).where(eq(properties.id, propertyId)).limit(1);
  if (!propRows.length) {
    return { allowed: false, reason: 'Property not found.' };
  }
  const property = propRows[0];

  // Isolated demonstration workspace allows interactive preview without exposing real customer data
  if (property.isDemo && options.allowDemoPublic !== false) {
    return {
      allowed: true,
      property,
      effectiveRole: profile?.role || 'hotel_owner',
    };
  }

  if (!profile) {
    return { allowed: false, reason: 'Authentication required for this property.' };
  }

  if (profile.role === 'super_admin') {
    return { allowed: true, property, effectiveRole: 'super_admin' };
  }

  // Check organization ownership
  const orgRows = await db
    .select()
    .from(organizations)
    .where(and(eq(organizations.id, property.organizationId), eq(organizations.ownerId, profile.id)))
    .limit(1);

  if (orgRows.length > 0) {
    return { allowed: true, property, effectiveRole: 'hotel_owner' };
  }

  // Check active staff membership
  const memberRows = await db
    .select()
    .from(propertyMembers)
    .where(
      and(
        eq(propertyMembers.propertyId, propertyId),
        eq(propertyMembers.email, profile.email.toLowerCase()),
        eq(propertyMembers.status, 'active'),
      ),
    )
    .limit(1);

  if (!memberRows.length) {
    return { allowed: false, reason: 'Access denied: you are not an authorized member of this property.' };
  }

  const memberRole = memberRows[0].role;

  if (options.requireFinancial && !FINANCIAL_ROLES.has(memberRole)) {
    return { allowed: false, reason: 'Access denied: financial records require management or accounting authorization.' };
  }

  if (options.requireManager && !MANAGER_ROLES.has(memberRole)) {
    return { allowed: false, reason: 'Access denied: hotel manager or owner authorization required.' };
  }

  return { allowed: true, property, effectiveRole: memberRole };
}

export function generateReservationCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'PAH-';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function generateStayPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export function generateOrderCode(): string {
  return `ORD-${Math.floor(100000 + Math.random() * 900000)}`;
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || `hotel-${Date.now()}`;
}

export function calculateNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

export function datesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return aStart < bEnd && bStart < aEnd;
}
