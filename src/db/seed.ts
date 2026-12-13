import { db } from './index.ts';
import { platformSettings } from './schema.ts';

let defaultsPromise: Promise<void> | null = null;

/**
 * Ensures baseline platform configuration rows exist in PostgreSQL.
 * Production launch mode: never seeds demo properties, fake reservations, or sample travel listings.
 */
export async function ensurePlatformDefaults(): Promise<void> {
  if (!defaultsPromise) {
    defaultsPromise = seedPlatformDefaultsInternal().catch((err) => {
      console.error('Platform defaults check failed:', err);
      defaultsPromise = null;
    });
  }
  return defaultsPromise;
}

async function seedPlatformDefaultsInternal(): Promise<void> {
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
}
