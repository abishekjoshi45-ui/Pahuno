import QRCode from 'qrcode';

/**
 * Returns the best publicly reachable origin for printed/external phone QR codes.
 * Inside AI Studio's authenticated dev preview (`ais-dev-...`), automatically
 * maps to the public shared preview host (`ais-pre-...`) so phone cameras can
 * open the guest room portal without hitting a developer login wall.
 */
export function getPublicQrBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const origin = window.location.origin;
  if (origin.includes('://ais-dev-')) {
    return origin.replace('://ais-dev-', '://ais-pre-');
  }
  return origin;
}

export function buildRoomQrUrl(propertySlug: string, roomToken: string, baseUrl?: string): string {
  const base = (baseUrl || getPublicQrBaseUrl()).replace(/\/+$/, '');
  return `${base}/guest/${encodeURIComponent(propertySlug)}/${encodeURIComponent(roomToken)}`;
}

/**
 * Generates a high-contrast black-on-white QR code PNG data URL with
 * Error Correction Level M and a generous quiet zone for instant camera scanning.
 */
export async function generateHighContrastQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 320,
    margin: 4,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#000000',
      light: '#FFFFFF',
    },
  });
}

export interface ParsedQrResult {
  internalPath: string;
  label: string;
}

/**
 * Safely parses a scanned QR payload into an internal PAHUNO route.
 * Only allows known internal paths (/guest/..., /hotel/..., /check-in/...) to prevent open redirects.
 */
export function parseScannedQrPayload(rawText: string): ParsedQrResult | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  // Allow direct demo shorthand token
  if (trimmed === 'demo-room-101') {
    return {
      internalPath: '/guest/himalayan-courtyard-demo/demo-room-101',
      label: 'Demo Room 101 Guest Portal',
    };
  }

  let pathname = '';
  try {
    if (/^https?:\/\//i.test(trimmed)) {
      const parsed = new URL(trimmed);
      pathname = parsed.pathname;
    } else if (trimmed.startsWith('/')) {
      pathname = trimmed.split('?')[0];
    } else if (/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(trimmed)) {
      pathname = `/guest/${trimmed}`;
    } else {
      return null;
    }
  } catch {
    return null;
  }

  const guestMatch = pathname.match(/^\/guest\/([^/]+)\/([^/]+)(?:\/(services|dining|assistant|explore|requests))?\/?$/i);
  if (guestMatch) {
    const [, slug, token, sub] = guestMatch;
    return {
      internalPath: `/guest/${encodeURIComponent(decodeURIComponent(slug))}/${encodeURIComponent(decodeURIComponent(token))}${sub ? `/${sub}` : ''}`,
      label: 'Guest Room Portal',
    };
  }

  const hotelMatch = pathname.match(/^\/hotel\/([^/]+)\/?$/i);
  if (hotelMatch) {
    return {
      internalPath: `/hotel/${encodeURIComponent(decodeURIComponent(hotelMatch[1]))}`,
      label: 'Hotel Direct Website',
    };
  }

  const checkInMatch = pathname.match(/^\/check-in\/([^/]+)\/?$/i);
  if (checkInMatch) {
    return {
      internalPath: `/check-in/${encodeURIComponent(decodeURIComponent(checkInMatch[1]))}`,
      label: 'Digital Check-In',
    };
  }

  return null;
}
