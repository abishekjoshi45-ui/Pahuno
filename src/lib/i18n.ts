export const ASSETS = {
  logo: '/assets/aistudio/3F59D8AD-EBAA-4DB4-ABB5-99370FA9D272_a6711ed2.png',
  heroCourtyard: '/src/assets/images/hero_himalayan_hotel_1797170058588.jpg',
  deluxeSuite: '/src/assets/images/room_deluxe_suite_1797170050990.jpg',
  heritageVilla: '/src/assets/images/room_heritage_villa_1797170053139.jpg',
  pokharaLakeside: '/src/assets/images/hotel_pokhara_lakeside_1797170057541.jpg',
  diningCuisine: '/src/assets/images/dining_nepali_cuisine_1797170048941.jpg',
  travelHimalaya: '/src/assets/images/travel_himalayan_experience_1797170053556.jpg',
};

export function formatNpr(amount: number | null | undefined, currency = 'NPR'): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return `${currency} 0`;
  return `${currency} ${Math.round(amount).toLocaleString('en-NP')}`;
}

export type LangCode = 'en' | 'ne';

export const DICT: Record<LangCode, Record<string, string>> = {
  en: {
    overview: 'Overview',
    reservations: 'Reservations',
    calendar: 'Calendar',
    rooms: 'Rooms',
    guests: 'Guests',
    checkInOut: 'Check-in / Checkout',
    guestRequests: 'Guest Requests',
    housekeeping: 'Housekeeping',
    restaurant: 'Restaurant',
    kitchen: 'Kitchen Display',
    inventory: 'Inventory',
    maintenance: 'Maintenance',
    staff: 'Staff',
    expenses: 'Expenses',
    billing: 'Billing & Folios',
    reports: 'Reports',
    aiConcierge: 'AI Concierge',
    knowledgeBase: 'Knowledge Base',
    hotelWebsite: 'Hotel Website',
    qrCodes: 'Room QR Codes',
    reviews: 'Reviews',
    notifications: 'Notifications',
    settings: 'Settings',
    helpCenter: 'Help Center',
    totalRooms: 'Total Rooms',
    occupancy: 'Occupancy',
    activeRequests: 'Active Requests',
    monthlyRevenue: 'Collected Revenue',
    monthlyExpenses: 'Recorded Expenses',
    adr: 'Average Daily Rate',
    revPar: 'RevPAR',
    guestSatisfaction: 'Guest Satisfaction',
  },
  ne: {
    overview: 'सारांश',
    reservations: 'बुकिङहरू',
    calendar: 'क्यालेन्डर',
    rooms: 'कोठाहरू',
    guests: 'पाहुनाहरू',
    checkInOut: 'चेक-इन / चेक-आउट',
    guestRequests: 'पाहुना अनुरोध',
    housekeeping: 'हाउसकिपिङ',
    restaurant: 'रेस्टुरेन्ट',
    kitchen: 'भान्सा डिस्प्ले',
    inventory: 'स्टक / इन्भेन्टरी',
    maintenance: 'मर्मतसम्भार',
    staff: 'कर्मचारी',
    expenses: 'खर्चहरू',
    billing: 'बिलिङ र इनभ्वाइस',
    reports: 'प्रतिवेदनहरू',
    aiConcierge: 'एआई कन्सियर्ज',
    knowledgeBase: 'होटल जानकारी',
    hotelWebsite: 'होटल वेबसाइट',
    qrCodes: 'कोठा QR कोड',
    reviews: 'समीक्षाहरू',
    notifications: 'सूचनाहरू',
    settings: 'सेटिङहरू',
    helpCenter: 'सहायता केन्द्र',
    totalRooms: 'जम्मा कोठा',
    occupancy: 'अकुपेन्सी',
    activeRequests: 'सक्रिय अनुरोध',
    monthlyRevenue: 'कुल आम्दानी',
    monthlyExpenses: 'कुल खर्च',
    adr: 'औसत दैनिक दर',
    revPar: 'प्रति कोठा आम्दानी',
    guestSatisfaction: 'पाहुना सन्तुष्टि',
  },
};

export function t(lang: LangCode, key: string): string {
  return DICT[lang]?.[key] || DICT.en[key] || key;
}

export const GUEST_LANGUAGES = [
  { code: 'en', label: 'English', speechLang: 'en-US' },
  { code: 'ne', label: 'नेपाली (Nepali)', speechLang: 'ne-NP' },
  { code: 'hi', label: 'हिन्दी (Hindi)', speechLang: 'hi-IN' },
  { code: 'ja', label: '日本語 (Japanese)', speechLang: 'ja-JP' },
  { code: 'zh', label: '中文 (Chinese)', speechLang: 'zh-CN' },
  { code: 'ko', label: '한국어 (Korean)', speechLang: 'ko-KR' },
  { code: 'fr', label: 'Français (French)', speechLang: 'fr-FR' },
  { code: 'de', label: 'Deutsch (German)', speechLang: 'de-DE' },
  { code: 'es', label: 'Español (Spanish)', speechLang: 'es-ES' },
  { code: 'ar', label: 'العربية (Arabic)', speechLang: 'ar-SA' },
];
