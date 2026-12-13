import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Check,
  Clock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Send,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { LeafletMap } from '../components/LeafletMap.tsx';
import { useApp } from '../context/AppContext.tsx';
import { ASSETS, formatNpr } from '../lib/i18n.ts';

interface HotelWebsiteData {
  property: {
    id: string;
    slug: string;
    name: string;
    nepaliName?: string;
    propertyType: string;
    description: string;
    contactPhone?: string;
    contactEmail?: string;
    country: string;
    province?: string;
    district?: string;
    municipality?: string;
    address?: string;
    latitude: number;
    longitude: number;
    logoUrl?: string;
    coverImageUrl?: string;
    galleryImages: string[];
    facilities: string[];
    checkInTime: string;
    checkOutTime: string;
    cancellationPolicy?: string;
    bookingTerms?: string;
    currency: string;
    verificationStatus: string;
    isDemo: boolean;
  };
  roomTypes: {
    id: string;
    name: string;
    description: string;
    baseRateNpr: number;
    maxGuests: number;
    bedConfiguration: string;
    amenities: string[];
    photoUrl?: string;
    bookableUnits: number;
  }[];
  menuItems: { id: string; name: string; description: string; priceNpr: number; isVegetarian: boolean }[];
  reviews: {
    id: string;
    guestName: string;
    overallRating: number;
    comment: string;
    hotelResponse?: string;
    isVerifiedStay: boolean;
    createdAt: string;
  }[];
}

export const HotelWebsitePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { toast } = useApp();
  const [data, setData] = useState<HotelWebsiteData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedRoomTypeId, setSelectedRoomTypeId] = useState('');
  const [checkInDate, setCheckInDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [checkOutDate, setCheckOutDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 2);
    return d.toISOString().slice(0, 10);
  });
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [adults, setAdults] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<{
    reservationCode: string;
    stayPin: string;
    totalAmountNpr: number;
  } | null>(null);

  // Public AI Hotel Concierge Drawer
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);
  const [chatSending, setChatSending] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    fetch(`/api/public/properties/${slug}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Hotel not found');
        setData(json);
        if (json.roomTypes?.[0]) setSelectedRoomTypeId(json.roomTypes[0].id);
        document.title = `${json.property.name} — Direct Booking via PAHUNO`;
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load hotel'))
      .finally(() => setLoading(false));
  }, [slug]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !selectedRoomTypeId) return;
    setBookingLoading(true);
    try {
      const res = await fetch('/api/public/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: data.property.id,
          roomTypeId: selectedRoomTypeId,
          guestName,
          guestEmail,
          guestPhone,
          adults,
          children: 0,
          checkInDate,
          checkOutDate,
          specialRequests,
          bookingSource: 'direct_website',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Booking failed');
      setConfirmedBooking({
        reservationCode: json.reservation.reservationCode,
        stayPin: json.reservation.stayPin,
        totalAmountNpr: json.reservation.totalAmountNpr,
      });
      toast('Direct reservation confirmed with 0% commission!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not complete reservation', 'error');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !chatInput.trim()) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    const nextHistory = [...chatMessages, { role: 'user' as const, text: userMsg }];
    setChatMessages(nextHistory);
    setChatSending(true);
    try {
      const res = await fetch('/api/ai/concierge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId: data.property.id,
          message: userMsg,
          history: chatMessages.slice(-6),
        }),
      });
      const json = await res.json();
      setChatMessages([...nextHistory, { role: 'assistant', text: json.reply || json.error || 'Unable to reply right now.' }]);
    } catch {
      setChatMessages([...nextHistory, { role: 'assistant', text: 'Connection error. Please contact hotel reception directly.' }]);
    } finally {
      setChatSending(false);
    }
  };

  if (loading) {
    return (
      <PublicLayout>
        <div className="max-w-6xl mx-auto px-4 py-16 space-y-6">
          <div className="h-80 rounded-2xl bg-[#E7E3DB]/60 animate-pulse" />
          <div className="h-40 rounded-xl bg-[#E7E3DB]/60 animate-pulse" />
        </div>
      </PublicLayout>
    );
  }

  if (error || !data) {
    return (
      <PublicLayout>
        <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
          <h1 className="font-serif text-3xl font-semibold">Property website unavailable</h1>
          <p className="text-sm text-neutral-600">{error || 'This hotel website may be unpublished.'}</p>
          <Link to="/explore" className="inline-block px-5 py-2.5 rounded-lg bg-[#123D32] text-white text-sm font-medium">
            Back to PAHUNO Stay
          </Link>
        </div>
      </PublicLayout>
    );
  }

  const { property, roomTypes, menuItems, reviews } = data;
  const selectedType = roomTypes.find((rt) => rt.id === selectedRoomTypeId);

  return (
    <PublicLayout>
      {/* Demo Banner if Demo Property */}
      {property.isDemo && (
        <div className="bg-[#D4B477] text-[#171717] px-4 py-2.5 text-xs font-semibold text-center">
          Demonstration Hotel Website — Isolated preview of PAHUNO&apos;s automatic free hotel website builder.{' '}
          <Link to="/guest/himalayan-courtyard-demo/demo-room-101" className="underline ml-1">
            Open Demo Room 101 Guest Portal (PIN: 1234)
          </Link>
        </div>
      )}

      {/* Hero Cover */}
      <section className="relative h-80 sm:h-[440px] bg-[#123D32]">
        <img
          src={property.coverImageUrl || ASSETS.heroCourtyard}
          alt={property.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
        <div className="absolute bottom-8 left-0 right-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-[#FAF7F0]">
          <div className="text-xs text-[#D4B477] font-medium flex items-center gap-2 mb-2">
            <span className="capitalize">{property.propertyType.replace('_', ' ')}</span>
            <span aria-hidden="true">·</span>
            <span>{property.district}, {property.country}</span>
            <span aria-hidden="true">·</span>
            <span>
              {property.isDemo
                ? 'Demo Workspace'
                : property.verificationStatus === 'verified'
                  ? 'Verified Property'
                  : 'Pending Verification'}
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-5xl font-semibold">{property.name}</h1>
          {property.nepaliName && <div className="text-sm text-[#FAF7F0]/80 mt-1">{property.nepaliName}</div>}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Main Content */}
        <div className="lg:col-span-8 space-y-12">
          {/* Overview */}
          <section className="space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#171717]">About the property</h2>
            <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">{property.description}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-neutral-600">
              <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#123D32]" /> Check-in: {property.checkInTime}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#123D32]" /> Check-out: {property.checkOutTime}</span>
              {property.contactPhone && (
                <span className="inline-flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-[#123D32]" /> {property.contactPhone}</span>
              )}
              {property.contactEmail && (
                <span className="inline-flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-[#123D32]" /> {property.contactEmail}</span>
              )}
            </div>
          </section>

          {/* Facilities */}
          {property.facilities?.length > 0 && (
            <section className="pt-8 border-t border-[#E7E3DB] space-y-4">
              <h2 className="font-serif text-2xl font-semibold text-[#171717]">Facilities &amp; Amenities</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm text-neutral-700">
                {property.facilities.map((f) => (
                  <div key={f} className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-[#238B57] shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Room Categories */}
          <section className="pt-8 border-t border-[#E7E3DB] space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#171717]">Rooms &amp; Suites</h2>
            <div className="space-y-4">
              {roomTypes.map((rt) => (
                <div
                  key={rt.id}
                  className={`bg-white rounded-xl overflow-hidden border transition-colors grid grid-cols-1 sm:grid-cols-12 ${
                    selectedRoomTypeId === rt.id ? 'border-[#123D32]' : 'border-[#E7E3DB]'
                  }`}
                >
                  <div className="sm:col-span-4 bg-[#123D32]">
                    <img
                      src={rt.photoUrl || ASSETS.deluxeSuite}
                      alt={rt.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 sm:h-full object-cover"
                    />
                  </div>
                  <div className="sm:col-span-8 p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-xs text-neutral-500">
                        {rt.bedConfiguration} · Up to {rt.maxGuests} guests · {rt.bookableUnits} room(s) in inventory
                      </div>
                      <h3 className="text-lg font-semibold text-[#171717] mt-1">{rt.name}</h3>
                      <p className="text-sm text-neutral-600 mt-1">{rt.description}</p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-[#E7E3DB]">
                      <div className="text-base font-semibold text-[#123D32] tabular-nums">
                        {formatNpr(rt.baseRateNpr, property.currency)}{' '}
                        <span className="text-xs font-normal text-neutral-500">/ night + 13% VAT</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRoomTypeId(rt.id)}
                        className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                          selectedRoomTypeId === rt.id
                            ? 'bg-[#123D32] text-[#FAF7F0]'
                            : 'border border-[#123D32]/30 text-[#123D32] hover:bg-[#FAF7F0]'
                        }`}
                      >
                        {selectedRoomTypeId === rt.id ? 'Selected' : 'Select Suite'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Dining Preview */}
          {menuItems.length > 0 && (
            <section className="pt-8 border-t border-[#E7E3DB] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-2xl font-semibold text-[#171717] flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-[#123D32]" />
                  On-Site Dining Highlights
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {menuItems.slice(0, 6).map((item) => (
                  <div key={item.id} className="bg-white rounded-lg border border-[#E7E3DB] p-4 flex justify-between gap-4">
                    <div>
                      <div className="font-semibold text-sm text-[#171717]">{item.name}</div>
                      <p className="text-xs text-neutral-600 mt-0.5">{item.description}</p>
                    </div>
                    <div className="text-sm font-semibold text-[#123D32] whitespace-nowrap tabular-nums">
                      {formatNpr(item.priceNpr, property.currency)}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Location Map */}
          <section className="pt-8 border-t border-[#E7E3DB] space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#171717]">Location</h2>
            <p className="text-sm text-neutral-600 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-[#123D32]" />
              {property.address || `${property.municipality || ''}, ${property.district || ''}, ${property.country}`}
            </p>
            <LeafletMap
              heightClass="h-72"
              zoom={14}
              markers={[
                {
                  id: property.id,
                  lat: property.latitude || 27.7172,
                  lng: property.longitude || 85.324,
                  title: property.name,
                  subtitle: property.address,
                },
              ]}
            />
          </section>

          {/* Verified Guest Reviews */}
          <section className="pt-8 border-t border-[#E7E3DB] space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-[#171717]">
              Verified Guest Reviews ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-neutral-500">
                No verified reviews have been submitted yet. Only guests with completed verified stays can publish reviews.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <div key={rev.id} className="bg-white rounded-xl border border-[#E7E3DB] p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-neutral-500">
                      <span className="font-semibold text-[#171717] text-sm">{rev.guestName}</span>
                      <span className="text-[#123D32] font-semibold tabular-nums">
                        {rev.overallRating} / 5 {rev.isVerifiedStay ? '· Verified Stay' : ''}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-700 leading-relaxed">{rev.comment}</p>
                    {rev.hotelResponse && (
                      <div className="mt-3 p-3 rounded-lg bg-[#FAF7F0] text-xs text-neutral-700">
                        <strong className="text-[#123D32]">Hotel Response:</strong> {rev.hotelResponse}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Policies */}
          <section className="pt-8 border-t border-[#E7E3DB] grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <h3 className="font-semibold text-[#171717] mb-1">Cancellation Policy</h3>
              <p className="text-neutral-600">{property.cancellationPolicy}</p>
            </div>
            <div>
              <h3 className="font-semibold text-[#171717] mb-1">Booking Terms</h3>
              <p className="text-neutral-600">{property.bookingTerms}</p>
            </div>
          </section>
        </div>

        {/* Sticky Direct Booking Sidebar */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white rounded-2xl border border-[#E7E3DB] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#171717]">Direct Reservation</h2>
              <span className="text-xs font-medium text-[#238B57] inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" /> 0% Fee
              </span>
            </div>

            {confirmedBooking ? (
              <div className="p-4 rounded-xl bg-[#FAF7F0] border border-[#123D32]/30 space-y-2.5 text-sm">
                <div className="font-semibold text-[#123D32]">Reservation Confirmed</div>
                <div>Booking Code: <strong className="font-mono">{confirmedBooking.reservationCode}</strong></div>
                <div>Stay Verification PIN: <strong className="font-mono">{confirmedBooking.stayPin}</strong></div>
                <div className="tabular-nums">Total: <strong>{formatNpr(confirmedBooking.totalAmountNpr, property.currency)}</strong></div>
                <p className="text-xs text-neutral-600">
                  No online prepayment was charged. Settle directly at the property reception.
                </p>
                <Link
                  to={`/check-in/${confirmedBooking.reservationCode}`}
                  className="block text-center py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                >
                  Complete Digital Check-In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleBook} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Suite Category</label>
                  <select
                    value={selectedRoomTypeId}
                    onChange={(e) => setSelectedRoomTypeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                  >
                    {roomTypes.map((rt) => (
                      <option key={rt.id} value={rt.id}>
                        {rt.name} ({formatNpr(rt.baseRateNpr, property.currency)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">Check-in</label>
                    <input
                      type="date"
                      required
                      value={checkInDate}
                      onChange={(e) => setCheckInDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#E7E3DB] tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-600 mb-1">Check-out</label>
                    <input
                      type="date"
                      required
                      value={checkOutDate}
                      onChange={(e) => setCheckOutDate(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-[#E7E3DB] tabular-nums"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Guest full name"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="tel"
                    required
                    placeholder="Phone (+977...)"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    className="col-span-2 px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={adults}
                    onChange={(e) => setAdults(Number(e.target.value))}
                    className="px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] tabular-nums"
                  />
                </div>
                <textarea
                  rows={2}
                  placeholder="Special requests (optional)"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
                {selectedType && (
                  <div className="text-xs text-neutral-600 pt-1 tabular-nums">
                    Nightly rate: <strong>{formatNpr(selectedType.baseRateNpr, property.currency)}</strong> + 13% VAT
                  </div>
                )}
                <button
                  type="submit"
                  disabled={bookingLoading || property.isDemo}
                  className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
                >
                  {property.isDemo
                    ? 'Bookings Disabled in Demo Workspace'
                    : bookingLoading
                      ? 'Validating availability...'
                      : 'Confirm Direct Reservation'}
                </button>
              </form>
            )}
          </div>

          <button
            type="button"
            onClick={() => setChatOpen(true)}
            className="w-full py-3 px-4 rounded-xl bg-[#123D32] text-[#FAF7F0] text-sm font-medium flex items-center justify-center gap-2 hover:bg-[#0E3027] transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-[#D4B477]" />
            Ask {property.name} AI Concierge
          </button>
        </aside>
      </div>

      {/* Public AI Concierge Modal */}
      {chatOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E7E3DB] overflow-hidden flex flex-col max-h-[80vh]">
            <div className="bg-[#123D32] text-[#FAF7F0] px-5 py-4 flex items-center justify-between">
              <div>
                <div className="font-semibold text-sm">PAHUNO AI Concierge</div>
                <div className="text-xs text-[#D4B477]">{property.name}</div>
              </div>
              <button type="button" onClick={() => setChatOpen(false)} aria-label="Close concierge">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAF7F0]">
              {chatMessages.length === 0 && (
                <div className="text-xs text-neutral-600 bg-white p-3.5 rounded-xl border border-[#E7E3DB]">
                  Namaste! Ask me about check-in times, restaurant hours, airport transfers, or nearby attractions in English, नेपाली, Japanese, or any language.
                </div>
              )}
              {chatMessages.map((m, i) => (
                <div
                  key={i}
                  className={`p-3 rounded-xl text-sm max-w-[85%] ${
                    m.role === 'user'
                      ? 'ml-auto bg-[#123D32] text-[#FAF7F0]'
                      : 'bg-white border border-[#E7E3DB] text-[#171717]'
                  }`}
                >
                  {m.text}
                </div>
              ))}
              {chatSending && <div className="text-xs text-neutral-500">Thinking...</div>}
            </div>
            <form onSubmit={handleSendChat} className="p-3 border-t border-[#E7E3DB] bg-white flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a question..."
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] focus:outline-none focus:border-[#123D32]"
              />
              <button
                type="submit"
                disabled={chatSending}
                aria-label="Send"
                className="px-3.5 py-2 rounded-lg bg-[#123D32] text-white"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}
    </PublicLayout>
  );
};
