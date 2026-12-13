import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';

const SESSION_SECRET = process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');
const INITIAL_SUPER_ADMIN_EMAIL = 'abishekjoshi45@gmail.com';

export interface AuthenticatedProfile {
  id: string;
  uid: string;
  email: string;
  fullName: string;
  phone: string | null;
  avatarUrl: string | null;
  role: string;
  preferredLanguage: string;
}

export interface AuthRequest extends Request {
  profile?: AuthenticatedProfile;
}

export function signLocalToken(payload: { uid: string; email: string; exp: number }): string {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `local.${body}.${sig}`;
}

export function verifyLocalToken(token: string): { uid: string; email: string } | null {
  if (!token.startsWith('local.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      exp: number;
    };
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, email: parsed.email };
  } catch {
    return null;
  }
}

export async function upsertFirebaseProfile(
  uid: string,
  email: string,
  fullName?: string,
  avatarUrl?: string,
): Promise<AuthenticatedProfile> {
  const normalizedEmail = email.toLowerCase().trim();
  const defaultRole = normalizedEmail === INITIAL_SUPER_ADMIN_EMAIL ? 'super_admin' : 'hotel_owner';
  const existingByEmail = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, normalizedEmail))
    .limit(1);

  if (existingByEmail.length > 0) {
    const row = existingByEmail[0];
    const nextRole = normalizedEmail === INITIAL_SUPER_ADMIN_EMAIL ? 'super_admin' : row.role;
    const updated = await db
      .update(profiles)
      .set({
        uid,
        role: nextRole,
        fullName: row.fullName || fullName || normalizedEmail.split('@')[0],
        avatarUrl: avatarUrl || row.avatarUrl,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, row.id))
      .returning();
    const u = updated[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      avatarUrl: u.avatarUrl,
      role: u.role,
      preferredLanguage: u.preferredLanguage,
    };
  }

  const inserted = await db
    .insert(profiles)
    .values({
      uid,
      email: normalizedEmail,
      fullName: fullName || normalizedEmail.split('@')[0],
      avatarUrl: avatarUrl || '',
      role: defaultRole,
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: {
        email: normalizedEmail,
        updatedAt: new Date(),
      },
    })
    .returning();

  const p = inserted[0];
  return {
    id: p.id,
    uid: p.uid,
    email: p.email,
    fullName: p.fullName,
    phone: p.phone,
    avatarUrl: p.avatarUrl,
    role: p.role,
    preferredLanguage: p.preferredLanguage,
  };
}

export async function resolveProfileFromRequest(req: AuthRequest): Promise<AuthenticatedProfile | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  if (token.startsWith('local.')) {
    const decoded = verifyLocalToken(token);
    if (!decoded) return null;
    const rows = await db.select().from(profiles).where(eq(profiles.uid, decoded.uid)).limit(1);
    if (!rows.length || !rows[0].isActive) return null;
    const p = rows[0];
    return {
      id: p.id,
      uid: p.uid,
      email: p.email,
      fullName: p.fullName,
      phone: p.phone,
      avatarUrl: p.avatarUrl,
      role: p.role,
      preferredLanguage: p.preferredLanguage,
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email ?? `${decoded.uid}@pahuno.local`;
    return await upsertFirebaseProfile(decoded.uid, email, decoded.name, decoded.picture);
  } catch (err) {
    console.error('Firebase token verification failed:', err);
    return null;
  }
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction): Promise<void> => {
  try {
    const profile = await resolveProfileFromRequest(req);
    if (profile) req.profile = profile;
  } catch (err) {
    console.error('optionalAuth error:', err);
  }
  next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const profile = await resolveProfileFromRequest(req);
    if (!profile) {
      res.status(401).json({ error: 'Authentication required. Please sign in.' });
      return;
    }
    req.profile = profile;
    next();
  } catch (err) {
    console.error('requireAuth error:', err);
    res.status(401).json({ error: 'Authentication failed.' });
  }
};

export const requireSuperAdmin = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  await requireAuth(req, res, () => {
    if (req.profile?.role !== 'super_admin') {
      res.status(403).json({ error: 'Platform administrator access required.' });
      return;
    }
    next();
  });
};
