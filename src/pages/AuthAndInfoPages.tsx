import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, HelpCircle, ShieldCheck } from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch, formatFirebaseAuthError } from '../lib/firebase.ts';
import { ASSETS } from '../lib/i18n.ts';

// ================= SIGN IN PAGE =================
export const LoginPage: React.FC = () => {
  const { loginWithGoogle, loginWithEmail, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate(redirectTo);
    } catch (err) {
      setError(formatFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      navigate(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-[#E7E3DB] p-8 space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-serif text-3xl font-semibold text-[#171717]">Sign in to PAHUNO</h1>
            <p className="text-sm text-neutral-600">Access PAHUNO OS, Staff Workspace, or your saved stays.</p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 rounded-lg border border-[#E7E3DB] bg-[#FAF7F0] hover:bg-[#E7E3DB]/50 text-sm font-semibold text-[#171717] transition-colors"
          >
            Continue with Google
          </button>

          <div className="relative text-center text-xs text-neutral-400">
            <span className="bg-white px-2 relative z-10">or sign in with email</span>
            <div className="absolute inset-x-0 top-1/2 h-px bg-[#E7E3DB]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-600 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
              />
            </div>
            {error && <p className="text-xs text-[#DC2626]">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-neutral-600 pt-2">
            <Link to="/register" className="text-[#123D32] font-semibold hover:underline">
              Create free account
            </Link>
            <button
              type="button"
              onClick={() => toast('For Google accounts, reset via Google. For email accounts, contact Help Center.', 'info')}
              className="hover:underline"
            >
              Forgot password?
            </button>
          </div>
        </div>
      </div>
    </PublicLayout>
  );
};

// ================= REGISTER PAGE =================
export const RegisterPage: React.FC = () => {
  const { registerWithEmail, loginWithGoogle } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectedFrom = (location.state as { from?: string } | null)?.from;
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'hotel_owner' | 'guest' | 'travel_partner'>('hotel_owner');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await registerWithEmail({ fullName, email, password, phone, role });
      navigate(role === 'hotel_owner' ? '/onboarding' : '/explore');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white rounded-2xl border border-[#E7E3DB] p-8 space-y-6">
          {redirectedFrom && (
            <div className="p-3 rounded-lg bg-[#FAF7F0] border border-[#D4B477]/60 text-xs text-[#123D32]">
              PAHUNO OS is restricted to registered hotel accounts. Create your free account below or{' '}
              <Link to="/login" state={{ from: redirectedFrom }} className="font-semibold underline">
                sign in
              </Link>{' '}
              to continue.
            </div>
          )}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#123D32]">Free at Launch · No Credit Card Required</div>
            <h1 className="font-serif text-3xl font-semibold text-[#171717]">Create your PAHUNO account</h1>
            <p className="text-sm text-neutral-600">
              Register as a hotel owner, travel partner, or traveler in seconds.
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              setError('');
              setLoading(true);
              try {
                await loginWithGoogle();
                navigate(role === 'hotel_owner' ? '/onboarding' : '/explore');
              } catch (err) {
                setError(formatFirebaseAuthError(err));
              } finally {
                setLoading(false);
              }
            }}
            className="w-full py-2.5 px-4 rounded-lg border border-[#E7E3DB] bg-[#FAF7F0] hover:bg-[#E7E3DB]/50 text-sm font-semibold text-[#171717] disabled:opacity-50"
          >
            {loading ? 'Connecting to Google...' : 'Continue with Google'}
          </button>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'hotel_owner' as const, label: 'Hotel Owner' },
                { id: 'travel_partner' as const, label: 'Travel Partner' },
                { id: 'guest' as const, label: 'Traveler' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRole(opt.id)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                    role === opt.id
                      ? 'bg-[#123D32] text-[#FAF7F0] border-[#123D32]'
                      : 'border-[#E7E3DB] text-neutral-700 hover:bg-[#FAF7F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              placeholder="Full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
            />
            <input
              type="email"
              required
              placeholder="Work or personal email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
            />
            <input
              type="tel"
              placeholder="Phone number (+977...)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
            />
            {error && <p className="text-xs text-[#DC2626]">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Free Account'}
            </button>
          </form>

          <p className="text-xs text-neutral-500 text-center">
            Already registered?{' '}
            <Link to="/login" className="text-[#123D32] font-semibold hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </PublicLayout>
  );
};

// ================= DIGITAL CHECK-IN PAGE =================
export const DigitalCheckInPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const { toast } = useApp();
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [estimatedArrivalTime, setEstimatedArrivalTime] = useState('14:00');
  const [accompanying, setAccompanying] = useState('');
  const [idReferenceNote, setIdReferenceNote] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');
  const [policyConsent, setPolicyConsent] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!code) return;
    fetch(`/api/public/check-in/${code}`)
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || 'Reservation not found');
        setInfo(json);
        if (json.digitalCheckInStatus === 'submitted' || json.digitalCheckInStatus === 'approved') {
          setSubmitted(true);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load reservation'));
  }, [code]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code) return;
    try {
      const res = await fetch(`/api/public/check-in/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestPhone,
          estimatedArrivalTime,
          accompanyingGuests: accompanying.split(',').map((s) => s.trim()).filter(Boolean),
          idReferenceNote,
          specialRequests,
          policyConsent,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed');
      setSubmitted(true);
      toast('Pre-arrival digital check-in submitted to front desk', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Submission failed', 'error');
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto px-4 py-12">
        {error ? (
          <div className="bg-white rounded-xl border border-[#E7E3DB] p-8 text-center space-y-3">
            <h1 className="font-serif text-2xl font-semibold">Reservation Not Found</h1>
            <p className="text-sm text-neutral-600">{error}</p>
          </div>
        ) : !info ? (
          <div className="h-64 rounded-xl bg-[#E7E3DB]/60 animate-pulse" />
        ) : (
          <div className="bg-white rounded-2xl border border-[#E7E3DB] p-8 space-y-6">
            <div>
              <div className="text-xs font-medium text-[#123D32]">Digital Check-In · {String(info.reservationCode)}</div>
              <h1 className="font-serif text-3xl font-semibold mt-1">{String(info.propertyName)}</h1>
              <p className="text-sm text-neutral-600 mt-1">
                {String(info.guestName)} · {String(info.roomTypeName)} ({String(info.checkInDate)} to {String(info.checkOutDate)})
              </p>
            </div>

            {submitted ? (
              <div className="p-5 rounded-xl bg-[#FAF7F0] border border-[#238B57]/30 space-y-2">
                <div className="font-semibold text-[#123D32]">Digital Check-In Received</div>
                <p className="text-sm text-neutral-600">
                  Hotel reception has received your arrival details and consent. Upon arrival, simply present your photo ID for verification.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <input
                  type="tel"
                  required
                  placeholder="Mobile phone number"
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Estimated Arrival Time</label>
                  <input
                    type="time"
                    required
                    value={estimatedArrivalTime}
                    onChange={(e) => setEstimatedArrivalTime(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Accompanying guest names (comma separated, optional)"
                  value={accompanying}
                  onChange={(e) => setAccompanying(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <input
                  type="text"
                  placeholder="Passport / Citizenship ID last 4 digits (optional, stored privately)"
                  value={idReferenceNote}
                  onChange={(e) => setIdReferenceNote(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <textarea
                  rows={2}
                  placeholder="Special requests"
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <div className="p-3.5 rounded-lg bg-[#FAF7F0] text-xs text-neutral-600 space-y-1">
                  <div><strong>Policies:</strong> {String(info.bookingTerms || '')}</div>
                  <div><strong>Cancellation:</strong> {String(info.cancellationPolicy || '')}</div>
                </div>
                <label className="flex items-start gap-2.5 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    checked={policyConsent}
                    onChange={(e) => setPolicyConsent(e.target.checked)}
                    className="mt-0.5 accent-[#123D32]"
                  />
                  <span>I confirm my reservation details and agree to the property&apos;s policies.</span>
                </label>
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027]"
                >
                  Submit Pre-Arrival Check-In
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </PublicLayout>
  );
};

// ================= FOR HOTELS, FEATURES, ABOUT, HELP, LEGAL =================
export const ForHotelsPage: React.FC = () => (
  <PublicLayout>
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <div className="text-xs font-medium text-[#123D32]">PAHUNO OS · Built for Independent Properties</div>
          <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#171717]">
            Run your entire property without commission drain
          </h1>
          <p className="text-base text-neutral-600 leading-relaxed">
            Whether you manage a 6-room Himalayan homestay or a 120-key resort, PAHUNO gives you a modern PMS, direct booking website, room QR guest portal, kitchen display, and multilingual AI concierge—free at launch.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/register" className="px-6 py-3 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold">
              Register Your Hotel Free
            </Link>
            <Link to="/login" className="px-6 py-3 rounded-lg border border-[#E7E3DB] bg-white text-sm font-semibold">
              Sign In to PAHUNO OS
            </Link>
          </div>
        </div>
        <div className="lg:col-span-6">
          <img
            src={ASSETS.pokharaLakeside}
            alt="Lakeside boutique resort in Pokhara"
            referrerPolicy="no-referrer"
            className="w-full h-80 object-cover rounded-2xl border border-[#E7E3DB]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-8 border-t border-[#E7E3DB]">
        {[
          {
            title: 'Zero Commission Direct Bookings',
            body: 'Every property receives an automatic SEO-ready website at /hotel/your-slug backed by transactional availability validation so double bookings cannot occur.',
          },
          {
            title: 'Room QR Guest Experience',
            body: 'Generate printable QR cards for every room. Guests scan to browse digital menus, check Wi-Fi, request housekeeping, or talk to PAHUNO AI in their native language.',
          },
          {
            title: 'Unified Departmental Operations',
            body: 'Front desk, housekeeping, kitchen display, maintenance, inventory, and finance share one PostgreSQL source of truth with strict role permissions.',
          },
        ].map((card) => (
          <div key={card.title} className="space-y-2">
            <h3 className="text-lg font-semibold text-[#171717]">{card.title}</h3>
            <p className="text-sm text-neutral-600 leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>
    </div>
  </PublicLayout>
);

export const FeaturesPage: React.FC = () => (
  <PublicLayout>
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="max-w-2xl space-y-3">
        <div className="text-xs font-medium text-[#123D32]">Complete Platform Capabilities</div>
        <h1 className="font-serif text-4xl font-semibold text-[#171717]">
          Every module connected under one roof
        </h1>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {[
          ['PAHUNO OS', 'Occupancy & housekeeping separated per room, calendar, folios, expenses, inventory stock transactions, and CSV reports.'],
          ['PAHUNO Guest', 'Mobile-first room web portal with Stay PIN verification, 15 one-tap service shortcuts, folio preview, and digital checkout.'],
          ['PAHUNO AI & Voice', 'Tenant-isolated Gemini concierge with function calling, real-time guest-to-staff translation, browser voice waveform, and configurable usage quotas.'],
          ['PAHUNO Kitchen', 'Full-screen tablet kitchen display with live order progression, allergen badges, prep timers, and automatic folio billing.'],
          ['PAHUNO Stay', 'Zero-commission hotel marketplace with Leaflet map view, comparison drawer, saved stays, and verified-stay reviews.'],
          ['PAHUNO Travel', 'Vetted local tours, treks, airport transport providers, and Gemini AI personalized itinerary planner.'],
        ].map(([title, desc]) => (
          <div key={title} className="bg-white rounded-xl border border-[#E7E3DB] p-6 space-y-2">
            <h3 className="text-lg font-semibold text-[#123D32]">{title}</h3>
            <p className="text-sm text-neutral-600 leading-relaxed">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  </PublicLayout>
);

export const AboutPage: React.FC = () => (
  <PublicLayout>
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-8">
      <div className="space-y-3">
        <div className="text-xs font-medium text-[#123D32]">Atithi Devo Bhava · अतिथि देवो भव</div>
        <h1 className="font-serif text-4xl font-semibold text-[#171717]">
          About PAHUNO (पाहुनो)
        </h1>
      </div>
      <img
        src={ASSETS.heroCourtyard}
        alt="Nepali architectural hospitality"
        referrerPolicy="no-referrer"
        className="w-full h-72 object-cover rounded-2xl border border-[#E7E3DB]"
      />
      <div className="space-y-4 text-base text-neutral-700 leading-relaxed">
        <p>
          In Nepali, <strong>Pahuno (पाहुनो)</strong> means guest—a word woven into centuries of Himalayan warmth, attentiveness, and generosity. We founded PAHUNO in Kathmandu to empower hotels, heritage resorts, homestays, and tourism hosts with international-grade technology without forcing steep commissions or fractured software subscriptions.
        </p>
        <p>
          Starting in Nepal with NPR defaults and bilingual English / नेपाली operations—and architected from day one for international properties—PAHUNO unites property management, direct booking websites, contactless room QR portals, kitchen displays, and multilingual AI concierge into a single open, trustworthy ecosystem.
        </p>
      </div>
      <div className="pt-4 flex gap-3">
        <Link to="/register" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-white text-sm font-semibold">
          Join PAHUNO Free <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  </PublicLayout>
);

export const HelpCenterPage: React.FC = () => {
  const { user, toast } = useApp();
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('onboarding');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tickets, setTickets] = useState<{ id: string; subject: string; status: string; adminResponse?: string }[]>([]);

  useEffect(() => {
    if (user) {
      setContactEmail(user.email);
      apiFetch('/api/support/tickets')
        .then((r) => r.json())
        .then((d) => setTickets(d.tickets || []))
        .catch(() => {});
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ contactEmail, subject, category, description }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not submit ticket');
      toast('Support ticket created', 'success');
      setSubject('');
      setDescription('');
      if (json.ticket) setTickets((prev) => [json.ticket, ...prev]);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to create ticket', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
        <div>
          <div className="text-xs font-medium text-[#123D32] mb-1">PAHUNO Support Center</div>
          <h1 className="font-serif text-4xl font-semibold text-[#171717]">Guides &amp; Support Desk</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            ['Getting Started & Onboarding', 'Complete the 8-step hotel wizard to create rooms, branding, AI knowledge, and publish your website.'],
            ['Room QR Codes & Hotel Room PIN', 'Download PNG or printable cards from PAHUNO OS → QR Codes. Set one hotel-wide Room QR PIN that works across all rooms and change it anytime.'],
            ['Digital Menu & Kitchen Display', 'Add dishes in Restaurant, toggle vegetarian/allergen notes, and open Kitchen Display on a tablet for real-time ticket updates.'],
            ['Reservations & Double-Booking Guard', 'Direct bookings check live bookable room inventory inside a PostgreSQL transaction to prevent overbooking.'],
            ['AI Concierge & Knowledge Base', 'Add Wi-Fi, breakfast hours, and local transport rates to Knowledge Base. AI answers strictly from your hotel data.'],
            ['Roles & Staff Permissions', 'Invite Reception, Housekeeping, Kitchen, Maintenance, and Accountant staff with backend-enforced access control.'],
          ].map(([title, desc]) => (
            <div key={title} className="bg-white rounded-xl border border-[#E7E3DB] p-5 space-y-2">
              <div className="flex items-center gap-2 text-[#123D32] font-semibold text-sm">
                <HelpCircle className="w-4 h-4 shrink-0" />
                <span>{title}</span>
              </div>
              <p className="text-xs text-neutral-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t border-[#E7E3DB]">
          <form onSubmit={handleSubmit} className="lg:col-span-6 bg-white rounded-xl border border-[#E7E3DB] p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#171717]">Submit a Support Ticket</h2>
            <input
              type="email"
              required
              placeholder="Your contact email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
              >
                <option value="onboarding">Hotel Onboarding</option>
                <option value="verification">Property Verification</option>
                <option value="technical">Technical Issue</option>
                <option value="ai">AI Concierge</option>
                <option value="general">General Inquiry</option>
              </select>
            </div>
            <textarea
              rows={4}
              required
              minLength={10}
              placeholder="Describe how we can help..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </form>

          <div className="lg:col-span-6 space-y-3">
            <h2 className="text-lg font-semibold text-[#171717]">Your Support Tickets</h2>
            {tickets.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E7E3DB] p-6 text-sm text-neutral-500">
                {user ? 'You have not opened any support tickets yet.' : 'Sign in to view your support ticket history.'}
              </div>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="bg-white rounded-xl border border-[#E7E3DB] p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-[#171717]">{t.subject}</span>
                    <span className="text-xs font-medium text-[#123D32] capitalize">{t.status.replace('_', ' ')}</span>
                  </div>
                  {t.adminResponse && (
                    <div className="text-xs text-neutral-700 bg-[#FAF7F0] p-2.5 rounded-lg">
                      <strong>Support Reply:</strong> {t.adminResponse}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </PublicLayout>
  );
};

export const LegalDocPage: React.FC<{ type: 'privacy' | 'terms' }> = ({ type }) => (
  <PublicLayout>
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-6">
      <div className="p-4 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 text-xs text-[#92400E] font-medium flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 shrink-0" />
        <span>
          DRAFT LEGAL NOTICE: This document is a preliminary template requiring jurisdiction-specific legal review (including Nepal Privacy Act 2075 / local hospitality tax &amp; data laws) prior to commercial deployment.
        </span>
      </div>
      <h1 className="font-serif text-4xl font-semibold text-[#171717]">
        {type === 'privacy' ? 'Privacy Policy (Draft)' : 'Terms of Service & Hotel Partner Terms (Draft)'}
      </h1>
      {type === 'privacy' ? (
        <div className="space-y-4 text-sm text-neutral-700 leading-relaxed">
          <p><strong>1. Tenant Data Isolation:</strong> PAHUNO stores hotel records in PostgreSQL with strict property-level access enforcement. Staff roles only access data authorized for their department.</p>
          <p><strong>2. Guest Stay Verification &amp; Documents:</strong> Permanent room QR codes never embed guest personal information. Stay PINs rotate automatically at checkout. Any identification notes submitted during digital check-in are restricted to authorized reception and management staff.</p>
          <p><strong>3. AI Processing &amp; Translations:</strong> Messages sent to PAHUNO AI or translation tools are processed server-side without exposing API keys. Do not enter sensitive payment card numbers into AI chat.</p>
          <p><strong>4. Offline PWA Storage:</strong> Public hotel descriptions and menus may be cached for offline viewing; private folios and guest identification records are excluded from public offline cache.</p>
        </div>
      ) : (
        <div className="space-y-4 text-sm text-neutral-700 leading-relaxed">
          <p><strong>1. Free Launch Model:</strong> Core PAHUNO modules and direct hotel bookings carry 0% PAHUNO platform commission at launch. Configurable fair-usage quotas apply to third-party AI concierge and storage services.</p>
          <p><strong>2. Hotel Verification &amp; Accuracy:</strong> Properties must provide truthful business details, genuine pricing in NPR or configured currency, and honor confirmed direct reservations. Unverified properties are never labeled as verified.</p>
          <p><strong>3. Billing &amp; Tax Compliance:</strong> PAHUNO provides operational folios and printable invoices. Hotels are responsible for reviewing Nepal IRD or local jurisdiction tax invoice compliance.</p>
          <p><strong>4. Acceptable Use:</strong> Users may not attempt cross-tenant access, scrape listings, fabricate guest reviews, or bypass AI safety controls.</p>
        </div>
      )}
      <span className="sr-only"><Check /></span>
    </div>
  </PublicLayout>
);
