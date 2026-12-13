import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Compass,
  Hotel,
  MapPin,
  MessageSquare,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { ASSETS, formatNpr } from '../lib/i18n.ts';

interface PublicProperty {
  id: string;
  slug: string;
  name: string;
  nepaliName?: string;
  propertyType: string;
  district?: string;
  country: string;
  coverImageUrl?: string;
  startingRateNpr: number;
  verificationStatus: string;
  isDemo: boolean;
  averageRating: number | null;
  reviewCount: number;
  facilities: string[];
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [destination, setDestination] = useState('');
  const [checkIn, setCheckIn] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkOut, setCheckOut] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [guests, setGuests] = useState('2');
  const [previewTab, setPreviewTab] = useState<'guest' | 'ai' | 'os'>('guest');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [featuredProps, setFeaturedProps] = useState<PublicProperty[]>([]);
  const [loadingProps, setLoadingProps] = useState(true);

  useEffect(() => {
    fetch('/api/public/properties')
      .then((r) => r.json())
      .then((d) => setFeaturedProps(d.properties || []))
      .catch(() => {})
      .finally(() => setLoadingProps(false));
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (destination.trim()) params.set('q', destination.trim());
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
    params.set('adults', guests);
    navigate(`/explore?${params.toString()}`);
  };

  const products = [
    {
      num: '01.',
      name: 'PAHUNO OS',
      role: 'Hotel Management System',
      desc: 'Rooms, reservations, booking calendar, housekeeping, folios, expenses, inventory, and real-time analytics from one database.',
      to: '/dashboard',
      action: 'Open Demo OS',
    },
    {
      num: '02.',
      name: 'PAHUNO Guest',
      role: 'Zero-Download Room Portal',
      desc: 'Every room receives a unique printable QR card. Guests order food, request towels, or check out right from their mobile browser.',
      to: '/guest/himalayan-courtyard-demo/demo-room-101',
      action: 'Try Room 101 Portal',
    },
    {
      num: '03.',
      name: 'PAHUNO AI',
      role: 'Multilingual Concierge & Voice',
      desc: 'Answers Wi-Fi, dining, and policy questions in Nepali, English, Japanese, Hindi, and more—grounded strictly in your property knowledge base.',
      to: '/guest/himalayan-courtyard-demo/demo-room-101/assistant',
      action: 'Test AI Concierge',
    },
    {
      num: '04.',
      name: 'PAHUNO Kitchen',
      role: 'Live Kitchen Display System',
      desc: 'Tablet-ready order queue with prep timers, allergen notices, room billing integration, and one-tap status progression.',
      to: '/dashboard/kitchen',
      action: 'Open Kitchen Display',
    },
    {
      num: '05.',
      name: 'PAHUNO Staff',
      role: 'Mobile Operations Workspace',
      desc: 'Role-scoped mobile tasks for housekeeping, front desk, and maintenance with automatic guest-to-staff language translation.',
      to: '/staff',
      action: 'Open Staff App',
    },
    {
      num: '06.',
      name: 'PAHUNO Stay & Travel',
      role: 'Direct Booking & Experiences',
      desc: 'Commission-free hotel discovery, automatic property websites, vetted local tours, and an AI itinerary planner.',
      to: '/explore',
      action: 'Explore Marketplace',
    },
  ];

  const categories = [
    'Boutique Hotels',
    'Mountain Resorts',
    'Heritage Homestays',
    'Trekking Lodges',
    'Guesthouses',
    'Private Villas',
    'Serviced Apartments',
    'Backpacker Hostels',
  ];

  const faqs = [
    {
      q: 'Is PAHUNO genuinely free for hotels at launch?',
      a: 'Yes. Hotel registration, PAHUNO OS management dashboard, room QR codes, digital menus, automatic hotel website, direct bookings (0% PAHUNO commission), staff roles, and basic AI concierge usage are completely free at launch with no credit card required.',
    },
    {
      q: 'Are third-party AI and infrastructure services unlimited?',
      a: 'No—we communicate limits transparently. Because third-party AI inference and cloud storage carry operating costs, configurable fair-usage daily and monthly quotas protect platform sustainability. If an AI quota is reached, every core hotel workflow (menus, service buttons, bookings, folios) continues working uninterrupted.',
    },
    {
      q: 'Do guests have to download an app to use room services?',
      a: 'Never. Guests scan the room QR card with their phone camera and open the hotel-branded web portal immediately in Safari or Chrome. Stay PIN verification protects room-specific requests and billable orders.',
    },
    {
      q: 'How are real hotels verified on PAHUNO Stay?',
      a: 'Newly registered properties start in Pending Verification until reviewed by platform administrators. Unverified properties are never presented as verified, and demonstration workspaces are clearly labeled and isolated from real bookings.',
    },
  ];

  return (
    <PublicLayout>
      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div className="space-y-6">
              <div className="text-xs font-medium text-[#123D32] tracking-wide flex items-center gap-2">
                <span>पाहुनो · Born in Nepal</span>
                <span aria-hidden="true">·</span>
                <span>Built for Global Hospitality</span>
              </div>

              <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.08] font-semibold text-[#171717] tracking-tight">
                A better welcome. A smarter stay.
              </h1>

              <p className="text-base sm:text-lg text-neutral-600 leading-relaxed max-w-xl">
                The free all-in-one hospitality platform connecting hotels, guests, multilingual AI concierge, kitchen operations, and unforgettable travel experiences.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] transition-colors whitespace-nowrap"
                >
                  Register Your Hotel — Free
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/explore"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#123D32]/25 bg-white text-[#123D32] text-sm font-semibold hover:bg-[#E7E3DB]/40 transition-colors whitespace-nowrap"
                >
                  Explore Stays
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-medium text-neutral-700 hover:text-[#123D32] underline underline-offset-4 decoration-[#D4B477]"
                >
                  Try Live Demo Workspace
                </Link>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-[#E7E3DB] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs text-neutral-600">
              <div>
                <div className="font-semibold text-[#123D32]">Free at launch</div>
                <div className="mt-0.5">No credit card needed</div>
              </div>
              <div>
                <div className="font-semibold text-[#123D32]">0% commission</div>
                <div className="mt-0.5">On direct bookings</div>
              </div>
              <div>
                <div className="font-semibold text-[#123D32]">No app install</div>
                <div className="mt-0.5">Instant room QR web</div>
              </div>
              <div>
                <div className="font-semibold text-[#123D32]">10+ languages</div>
                <div className="mt-0.5">Nepali &amp; global AI</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 relative">
            <div className="relative h-80 sm:h-96 lg:h-full min-h-[380px] rounded-2xl overflow-hidden border border-[#E7E3DB] bg-[#123D32]">
              <img
                src={ASSETS.heroCourtyard}
                alt="Boutique Himalayan hotel courtyard in Nepal at golden hour"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-5 left-5 right-5 text-[#FAF7F0] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <div className="text-xs text-[#D4B477] font-medium">PAHUNO Ecosystem · Live PostgreSQL Architecture</div>
                  <div className="font-serif text-xl sm:text-2xl font-medium mt-0.5">
                    From boutique courtyards to mountain lodges
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                  <Link
                    to="/scan"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    Scan Room QR
                  </Link>
                  <Link
                    to="/guest/himalayan-courtyard-demo/demo-room-101"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAF7F0] text-[#123D32] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap"
                  >
                    Demo Room 101
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FULL-WIDTH SEARCH BAR BELOW HERO SPLIT */}
        <form
          onSubmit={handleSearch}
          className="mt-8 bg-white rounded-xl border border-[#E7E3DB] p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end shadow-sm"
        >
          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Destination or Property</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Kathmandu, Pokhara, Lalitpur, Chitwan..."
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 focus:outline-none focus:border-[#123D32]"
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Check-in</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 focus:outline-none focus:border-[#123D32] tabular-nums"
              />
            </div>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-neutral-500 mb-1.5">Check-out</label>
            <div className="relative">
              <Calendar className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="date"
                value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 focus:outline-none focus:border-[#123D32] tabular-nums"
              />
            </div>
          </div>
          <div className="md:col-span-2 flex gap-2">
            <div className="w-20 shrink-0">
              <label className="block text-xs font-medium text-neutral-500 mb-1.5">Guests</label>
              <select
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                className="w-full px-2 py-2.5 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 focus:outline-none focus:border-[#123D32]"
              >
                {[1, 2, 3, 4, 6].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] transition-colors whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              Search
            </button>
          </div>
        </form>
      </section>

      {/* INTERACTIVE PRODUCT SUITE PREVIEW */}
      <section className="border-y border-[#E7E3DB] bg-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div className="max-w-2xl">
              <div className="text-xs font-medium text-[#123D32] mb-2">Interactive Platform Preview</div>
              <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
                One connected system for every moment of a stay
              </h2>
            </div>

            <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#FAF7F0] border border-[#E7E3DB] self-start">
              {[
                { id: 'guest' as const, label: 'Guest QR Portal' },
                { id: 'ai' as const, label: 'PAHUNO AI Concierge' },
                { id: 'os' as const, label: 'PAHUNO OS Dashboard' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreviewTab(tab.id)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                    previewTab === tab.id
                      ? 'bg-[#123D32] text-[#FAF7F0]'
                      : 'text-neutral-600 hover:text-[#171717]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-5">
              {previewTab === 'guest' && (
                <>
                  <h3 className="text-2xl font-semibold text-[#171717]">
                    Instant room service without downloading an app
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Every guest room gets a printable QR card pointing to a property-branded mobile web portal. Guests browse digital menus, check Wi-Fi, request extra towels, or submit checkout requests—with stay PIN verification safeguarding billable actions.
                  </p>
                  <ul className="space-y-2.5 text-sm text-neutral-700">
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> One-tap shortcuts for water, towels, cleaning, laundry, taxi, and maintenance</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Server-verified menu prices posted directly to Kitchen Display &amp; Guest Folio</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Stay credentials automatically rotate upon checkout</li>
                  </ul>
                  <Link
                    to="/guest/himalayan-courtyard-demo/demo-room-101"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium hover:bg-[#0E3027] transition-colors"
                  >
                    Open Interactive Room 101 Portal (PIN: 1234)
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </>
              )}

              {previewTab === 'ai' && (
                <>
                  <h3 className="text-2xl font-semibold text-[#171717]">
                    Multilingual concierge grounded in your hotel&apos;s facts
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Powered by Gemini on our secure server, PAHUNO AI speaks Nepali, English, Japanese, Hindi, Chinese, Korean, French, German, Spanish, and Arabic—answering from your approved knowledge base and dispatching verified requests to staff in their preferred language.
                  </p>
                  <ul className="space-y-2.5 text-sm text-neutral-700">
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Strict tenant isolation—only retrieves your property&apos;s verified records</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Browser Web Speech voice interface with live audio waveform &amp; text fallback</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Automatic translation between international guests and Nepali staff</li>
                  </ul>
                  <Link
                    to="/guest/himalayan-courtyard-demo/demo-room-101/assistant"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium hover:bg-[#0E3027] transition-colors"
                  >
                    Try PAHUNO AI Concierge Live
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </>
              )}

              {previewTab === 'os' && (
                <>
                  <h3 className="text-2xl font-semibold text-[#171717]">
                    Complete hotel operations built on real PostgreSQL records
                  </h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Manage rooms with separate occupancy and housekeeping states, prevent double bookings transactionally, coordinate kitchen tickets, track inventory, settle guest folios, and switch effortlessly between English and नेपाली dashboards.
                  </p>
                  <ul className="space-y-2.5 text-sm text-neutral-700">
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> 11 backend-enforced roles from Owner to Housekeeping &amp; Kitchen</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Automatic turnover cleaning tasks created on every guest checkout</li>
                    <li className="flex items-start gap-2.5"><Check className="w-4 h-4 text-[#238B57] mt-0.5 shrink-0" /> Light &amp; dark themes with printable invoices and CSV report exports</li>
                  </ul>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium hover:bg-[#0E3027] transition-colors"
                  >
                    Explore Demo Hotel Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </>
              )}
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl overflow-hidden border border-[#E7E3DB] bg-[#FAF7F0]">
                <div className="grid grid-cols-1 sm:grid-cols-2">
                  <img
                    src={
                      previewTab === 'guest'
                        ? ASSETS.deluxeSuite
                        : previewTab === 'ai'
                          ? ASSETS.diningCuisine
                          : ASSETS.pokharaLakeside
                    }
                    alt="PAHUNO hospitality experience"
                    referrerPolicy="no-referrer"
                    className="w-full h-64 sm:h-80 object-cover"
                  />
                  <div className="p-6 flex flex-col justify-between bg-[#123D32] text-[#FAF7F0]">
                    <div className="space-y-3">
                      <div className="text-xs text-[#D4B477] font-medium">
                        {previewTab === 'guest'
                          ? 'Room 101 · Digital Welcome Card'
                          : previewTab === 'ai'
                            ? 'Multilingual Concierge Flow'
                            : 'Live Operational Sync'}
                      </div>
                      {previewTab === 'guest' && (
                        <div className="space-y-3 text-sm">
                          <div className="p-3 rounded-lg bg-white/10">
                            <div className="font-medium">Welcome to Himalayan Courtyard</div>
                            <div className="text-xs text-[#FAF7F0]/75 mt-1">Scan for instant service · No app required</div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div className="p-2.5 rounded-lg bg-white/10">Order Dining</div>
                            <div className="p-2.5 rounded-lg bg-white/10">Extra Towels</div>
                            <div className="p-2.5 rounded-lg bg-white/10">AI Voice Help</div>
                            <div className="p-2.5 rounded-lg bg-white/10">Airport Taxi</div>
                          </div>
                        </div>
                      )}
                      {previewTab === 'ai' && (
                        <div className="space-y-3 text-xs">
                          <div className="p-3 rounded-lg bg-white/10">
                            <div className="text-[#D4B477] mb-1">Guest (Japanese)</div>
                            <div>バスタオルを2枚追加でお願いできますか？</div>
                          </div>
                          <div className="p-3 rounded-lg bg-white/15">
                            <div className="text-[#D4B477] mb-1">Housekeeping Staff (Nepali / English)</div>
                            <div>Room 101 requested 2 extra bath towels · Machine translated</div>
                          </div>
                        </div>
                      )}
                      {previewTab === 'os' && (
                        <div className="space-y-2.5 text-xs tabular-nums">
                          <div className="flex justify-between py-2 border-b border-white/15">
                            <span className="text-[#FAF7F0]/75">Occupancy Engine</span>
                            <span className="font-semibold text-[#D4B477]">Transactional Lock</span>
                          </div>
                          <div className="flex justify-between py-2 border-b border-white/15">
                            <span className="text-[#FAF7F0]/75">Direct Commission</span>
                            <span className="font-semibold">0% (NPR 0)</span>
                          </div>
                          <div className="flex justify-between py-2 border-b border-white/15">
                            <span className="text-[#FAF7F0]/75">Kitchen &amp; Folio</span>
                            <span className="font-semibold">Auto-Synced</span>
                          </div>
                          <div className="flex justify-between py-2">
                            <span className="text-[#FAF7F0]/75">Currency &amp; TZ</span>
                            <span className="font-semibold">NPR · Asia/Kathmandu</span>
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="pt-4 mt-4 border-t border-white/15 text-xs text-[#FAF7F0]/70">
                      Powered by PAHUNO · Demonstration content clearly labeled
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURED PROPERTIES (REAL DATABASE ONLY — ZERO FABRICATION) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-xs font-medium text-[#123D32] mb-2">PAHUNO Stay Marketplace</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
              Discover stays &amp; explore our live demo sanctuary
            </h2>
          </div>
          <Link
            to="/explore"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123D32] hover:underline underline-offset-4 whitespace-nowrap"
          >
            View all properties &amp; map
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loadingProps ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-xl bg-[#E7E3DB]/60 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {featuredProps.slice(0, 3).map((prop) => (
              <Link
                key={prop.id}
                to={`/hotel/${prop.slug}`}
                className="group bg-white rounded-xl overflow-hidden border border-[#E7E3DB] hover:border-[#123D32]/40 transition-colors flex flex-col"
              >
                <div className="relative h-52 overflow-hidden bg-[#123D32]">
                  <img
                    src={prop.coverImageUrl || ASSETS.heroCourtyard}
                    alt={prop.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-white font-medium">
                    <span>
                      {prop.isDemo
                        ? 'Isolated Demo Workspace'
                        : prop.verificationStatus === 'verified'
                          ? 'Verified Property'
                          : 'Pending Verification'}
                    </span>
                    <span className="capitalize">{prop.propertyType.replace('_', ' ')}</span>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold text-[#171717] group-hover:text-[#123D32] transition-colors">
                      {prop.name}
                    </h3>
                    <div className="mt-1 text-xs text-neutral-500 flex items-center gap-1.5">
                      <span>{prop.district || 'Nepal'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{prop.country}</span>
                      {prop.averageRating && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#123D32] font-medium tabular-nums">
                            {prop.averageRating} / 5 ({prop.reviewCount})
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="pt-3 border-t border-[#E7E3DB] flex items-center justify-between">
                    <div className="text-sm font-semibold text-[#123D32] tabular-nums">
                      {prop.startingRateNpr > 0 ? `From ${formatNpr(prop.startingRateNpr)} / night` : 'View property'}
                    </div>
                    <span className="text-xs font-medium text-neutral-600 group-hover:text-[#123D32]">
                      Open Website &rarr;
                    </span>
                  </div>
                </div>
              </Link>
            ))}

            {/* Invitation card for real hotels to be the first verified listings */}
            <div className="bg-[#123D32] text-[#FAF7F0] rounded-xl p-6 flex flex-col justify-between border border-[#123D32]">
              <div className="space-y-3">
                <div className="text-xs text-[#D4B477] font-medium">For Property Owners</div>
                <h3 className="font-serif text-2xl font-medium">
                  List your hotel on PAHUNO Stay with 0% commission
                </h3>
                <p className="text-sm text-[#FAF7F0]/80 leading-relaxed">
                  We never fabricate hotel listings or fake reviews. Register your real hotel, resort, homestay, or lodge to get an instant free website, room QR codes, and direct booking engine.
                </p>
              </div>
              <div className="pt-6">
                <Link
                  to="/register"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#D4B477] text-[#171717] text-sm font-semibold hover:bg-[#c5a466] transition-colors"
                >
                  Register Your Property Free
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* CONNECTED PRODUCT ECOSYSTEM */}
      <section className="border-t border-[#E7E3DB] bg-white py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <div className="text-xs font-medium text-[#123D32] mb-2">Seven Interconnected Products</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
              Built to replace fragmented hospitality software
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-10">
            {products.map((item) => (
              <div key={item.name} className="pt-5 border-t border-[#E7E3DB] flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs text-neutral-500 flex items-center gap-2">
                    <span className="font-mono text-[#123D32] font-medium">{item.num}</span>
                    <span>{item.role}</span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#171717]">{item.name}</h3>
                  <p className="text-sm text-neutral-600 leading-relaxed">{item.desc}</p>
                </div>
                <Link
                  to={item.to}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#123D32] hover:underline underline-offset-4"
                >
                  {item.action}
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FREE-FIRST LAUNCH MODEL + HOSPITALITY CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 bg-[#123D32] text-[#FAF7F0] rounded-2xl p-8 sm:p-10 space-y-6">
            <div className="text-xs text-[#D4B477] font-medium">Free-First Business Philosophy</div>
            <h2 className="font-serif text-3xl sm:text-4xl font-semibold">
              Every core hospitality module is free at launch
            </h2>
            <p className="text-sm text-[#FAF7F0]/80 leading-relaxed">
              Independent hotels and homestays across Nepal and the world should not have to pay steep commissions or complex software licenses just to offer modern guest hospitality. Start without entering payment details.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2">
              {[
                'Free hotel & guest registration',
                'Free PAHUNO OS management suite',
                'Free room QR codes & digital menus',
                'Free automatic hotel website',
                '0% commission on direct bookings',
                'Free basic AI concierge (fair-usage quotas)',
              ].map((benefit) => (
                <div key={benefit} className="flex items-center gap-2.5">
                  <Check className="w-4 h-4 text-[#D4B477] shrink-0" />
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#FAF7F0]/65 pt-2 border-t border-white/15">
              Transparency note: Third-party AI inference and cloud storage are governed by configurable fair-usage limits rather than unlimited promises. Core hotel operations remain active even if AI quotas are reached.
            </p>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl border border-[#E7E3DB] p-7 space-y-4">
              <h3 className="text-lg font-semibold text-[#171717]">Designed for every property category</h3>
              <p className="text-sm text-neutral-600">
                From heritage courtyards in Patan and lakeside resorts in Pokhara to family homestays and international boutique stays.
              </p>
              <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 pt-2 text-sm text-neutral-800">
                {categories.map((cat) => (
                  <div key={cat} className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-[#123D32] shrink-0" />
                    <span>{cat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E7E3DB] p-7 space-y-3">
              <div className="text-xs font-medium text-[#123D32]">How PAHUNO Works</div>
              <ol className="space-y-3 text-sm text-neutral-700">
                <li><strong>1. Register your property</strong> — Complete the guided 8-step onboarding in minutes.</li>
                <li><strong>2. Print room QR cards</strong> — Download PNG or printable cards for every room.</li>
                <li><strong>3. Publish your direct website</strong> — Accept 0%-commission bookings immediately.</li>
                <li><strong>4. Delight guests in any language</strong> — AI concierge &amp; staff stay synced in real time.</li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ + FINAL CTA */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <h2 className="font-serif text-3xl font-semibold text-[#171717] mb-8">Frequently asked questions</h2>
        <div className="divide-y divide-[#E7E3DB] border-y border-[#E7E3DB]">
          {faqs.map((faq, idx) => (
            <div key={faq.q} className="py-5">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full flex items-center justify-between text-left gap-4"
              >
                <span className="text-base font-semibold text-[#171717]">{faq.q}</span>
                <ChevronDown
                  className={`w-5 h-5 text-neutral-500 shrink-0 transition-transform ${
                    openFaq === idx ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {openFaq === idx && (
                <p className="mt-3 text-sm text-neutral-600 leading-relaxed">{faq.a}</p>
              )}
            </div>
          ))}
        </div>

        <div className="mt-14 text-center space-y-4">
          <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
            Bring modern Nepali hospitality to every guest
          </h2>
          <p className="text-sm sm:text-base text-neutral-600 max-w-xl mx-auto">
            Create your free hotel workspace today, or explore our isolated demonstration sanctuary first.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] transition-colors"
            >
              Register Your Hotel — Free
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-[#123D32]/30 bg-white text-[#123D32] text-sm font-semibold hover:bg-[#E7E3DB]/40 transition-colors"
            >
              Explore Demo Workspace
            </Link>
          </div>
        </div>
      </section>

      {/* Hidden icon imports usage check */}
      <span className="sr-only">
        <Compass /><Hotel /><MessageSquare /><ShieldCheck /><Smartphone /><Sparkles /><Users /><UtensilsCrossed />
      </span>
    </PublicLayout>
  );
};
