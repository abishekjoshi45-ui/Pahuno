import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ExternalLink,
  Globe,
  QrCode,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { ASSETS } from '../lib/i18n.ts';
import { buildRoomQrUrl, generateHighContrastQrDataUrl } from '../lib/qr.ts';

const NEPAL_PROVINCES = [
  'Bagmati Province',
  'Gandaki Province',
  'Koshi Province',
  'Madhesh Province',
  'Lumbini Province',
  'Karnali Province',
  'Sudurpashchim Province',
];

const FACILITY_OPTIONS = [
  'High-Speed Wi-Fi',
  'In-House Restaurant',
  'Mountain View Terrace',
  'Airport Shuttle',
  '24/7 Front Desk',
  'Free Parking',
  'Spa & Wellness',
  'Laundry Service',
  'Conference Hall',
  'Courtyard Garden',
  'Hot Water 24/7',
  'Backup Power',
];

const SERVICE_OPTIONS = [
  { key: 'dining', label: 'In-Room Dining & Digital Menu' },
  { key: 'housekeeping', label: 'Housekeeping & Extra Amenities' },
  { key: 'laundry', label: 'Laundry Pickup & Delivery' },
  { key: 'maintenance', label: 'Instant Maintenance Reporting' },
  { key: 'transport', label: 'Airport Pickup & Local Taxi' },
  { key: 'ai_concierge', label: '24/7 Multilingual AI Voice Concierge' },
];

const COVER_CHOICES = [
  { label: 'Himalayan Courtyard', url: ASSETS.heroCourtyard },
  { label: 'Pokhara Lakeside', url: ASSETS.pokharaLakeside },
  { label: 'Deluxe Mountain Suite', url: ASSETS.deluxeSuite },
  { label: 'Heritage Courtyard Villa', url: ASSETS.heritageVilla },
];

const STEPS = [
  'Property Info',
  'Branding',
  'Facilities',
  'Rooms',
  'Guest Services',
  'AI Knowledge',
  'Team',
  'Publish & QR',
];

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, properties, refreshProperties, setActivePropertyId, toast } = useApp();

  const existingDraft = properties.find((p) => !p.isPublished);
  const [step, setStep] = useState<number>(existingDraft?.onboardingStep || 1);
  const [propertyId, setPropertyId] = useState<string>(existingDraft?.id || '');
  const [propertySlug, setPropertySlug] = useState<string>(existingDraft?.slug || '');
  const [saving, setSaving] = useState(false);

  // Step 1
  const [name, setName] = useState(existingDraft?.name || '');
  const [nepaliName, setNepaliName] = useState(existingDraft?.nepaliName || '');
  const [propertyType, setPropertyType] = useState(existingDraft?.propertyType || 'hotel');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [country, setCountry] = useState('Nepal');
  const [province, setProvince] = useState('Bagmati Province');
  const [district, setDistrict] = useState('Kathmandu');
  const [municipality, setMunicipality] = useState('Kathmandu Metropolitan City');
  const [address, setAddress] = useState('');

  // Step 2
  const [description, setDescription] = useState(
    'Warm Nepali hospitality crafted for modern travelers, combining calm mountain architecture with instant digital service.',
  );
  const [coverImageUrl, setCoverImageUrl] = useState(ASSETS.heroCourtyard);
  const [websiteTheme, setWebsiteTheme] = useState('heritage');
  const [brandPrimaryColor, setBrandPrimaryColor] = useState('#123D32');
  const [brandAccentColor, setBrandAccentColor] = useState('#D4B477');

  // Step 3
  const [facilities, setFacilities] = useState<string[]>([
    'High-Speed Wi-Fi',
    'In-House Restaurant',
    '24/7 Front Desk',
    'Airport Shuttle',
  ]);

  // Step 4 (Rooms)
  const [roomCategoryName, setRoomCategoryName] = useState('Deluxe Mountain Room');
  const [baseRateNpr, setBaseRateNpr] = useState(7500);
  const [maxGuests, setMaxGuests] = useState(2);
  const [bulkFloor, setBulkFloor] = useState(1);
  const [bulkStart, setBulkStart] = useState(101);
  const [bulkCount, setBulkCount] = useState(4);
  const [createdRooms, setCreatedRooms] = useState<Array<{ id: string; roomNumber: string; qrToken: string }>>([]);

  // Step 5 (Guest Services)
  const [servicesConfig, setServicesConfig] = useState<Record<string, boolean>>({
    dining: true,
    housekeeping: true,
    laundry: true,
    maintenance: true,
    transport: true,
    ai_concierge: true,
  });
  const [wifiName, setWifiName] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [guestPortalPin, setGuestPortalPin] = useState(existingDraft?.guestPortalPin || '2580');

  // Step 6 (AI Knowledge)
  const [kbTitle, setKbTitle] = useState('Breakfast & Dining Hours');
  const [kbContent, setKbContent] = useState(
    'Complimentary breakfast is served daily from 7:00 AM to 10:00 AM in our courtyard restaurant. Room service is available until 10:30 PM.',
  );
  const [kbSavedCount, setKbSavedCount] = useState(0);

  // Step 7 (Staff Invite)
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState('receptionist');
  const [invitedStaff, setInvitedStaff] = useState<Array<{ fullName: string; email: string; role: string }>>([]);

  // Step 8 (Preview QR)
  const [sampleQrDataUrl, setSampleQrDataUrl] = useState('');
  const [published, setPublished] = useState(false);

  useEffect(() => {
    if (user?.email && !contactEmail) setContactEmail(user.email);
  }, [user, contactEmail]);

  useEffect(() => {
    if (step !== 8 || !propertySlug || !propertyId) return;
    let cancelled = false;
    const resolveAndDraw = async () => {
      let token = createdRooms[0]?.qrToken;
      if (!token) {
        const res = await apiFetch(`/api/properties/${propertyId}/rooms`);
        if (res.ok) {
          const d = await res.json();
          const roomsList = d.rooms || [];
          if (!cancelled && roomsList.length > 0) {
            setCreatedRooms(roomsList);
            token = roomsList[0].qrToken;
          }
        }
      }
      if (!token) return;
      const url = buildRoomQrUrl(propertySlug, token);
      const png = await generateHighContrastQrDataUrl(url);
      if (!cancelled) setSampleQrDataUrl(png);
    };
    resolveAndDraw().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [step, propertySlug, propertyId, createdRooms]);

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl p-8 text-center">
          <img src={ASSETS.logo} alt="PAHUNO" className="h-12 w-12 rounded-lg object-cover mx-auto mb-4" />
          <h1 className="font-serif text-2xl text-[#171717] dark:text-[#FAF7F0]">Launch Your Property on PAHUNO</h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Create a free hotel owner account to set up your rooms, automatic direct booking website, QR guest portal, and AI concierge.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link
              to="/register"
              className="w-full py-2.5 px-4 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0D2E25] transition-colors"
            >
              Create Free Hotel Account
            </Link>
            <Link
              to="/login"
              className="w-full py-2.5 px-4 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-sm font-medium text-[#171717] dark:text-[#FAF7F0]"
            >
              Sign In to Existing Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const persistPatch = async (payload: Record<string, unknown>, nextStep: number) => {
    if (!propertyId) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/properties/${propertyId}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...payload, onboardingStep: nextStep }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save progress');
      setStep(nextStep);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Save failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStep1Next = async () => {
    if (!name.trim()) {
      toast('Please enter your property name', 'error');
      return;
    }
    setSaving(true);
    try {
      if (!propertyId) {
        const res = await apiFetch('/api/properties', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            nepaliName: nepaliName.trim(),
            propertyType,
            registrationNumber: registrationNumber.trim(),
            contactPhone: contactPhone.trim(),
            contactEmail: contactEmail.trim() || user.email,
            country,
            province: country === 'Nepal' ? province : '',
            district,
            municipality,
            address,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to create property');
        setPropertyId(data.property.id);
        setPropertySlug(data.property.slug);
        setActivePropertyId(data.property.id);
        await refreshProperties();
        toast('Property workspace created', 'success');
        setStep(2);
      } else {
        await persistPatch(
          {
            name: name.trim(),
            nepaliName: nepaliName.trim(),
            propertyType,
            registrationNumber,
            contactPhone,
            contactEmail,
            country,
            province,
            district,
            municipality,
            address,
          },
          2,
        );
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save property', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRoomsBatch = async () => {
    if (!propertyId) return;
    setSaving(true);
    try {
      const rtRes = await apiFetch(`/api/properties/${propertyId}/room-types`, {
        method: 'POST',
        body: JSON.stringify({
          name: roomCategoryName.trim() || 'Deluxe Room',
          baseRateNpr: Number(baseRateNpr) || 5000,
          maxGuests: Number(maxGuests) || 2,
          bedConfiguration: '1 King Bed',
          amenities: ['Wi-Fi', 'Mountain View', 'Tea/Coffee Kettle'],
          photoUrl: ASSETS.deluxeSuite,
        }),
      });
      const rtData = await rtRes.json();
      if (!rtRes.ok) throw new Error(rtData.error || 'Could not create room category');

      const bulkRes = await apiFetch(`/api/properties/${propertyId}/rooms/bulk`, {
        method: 'POST',
        body: JSON.stringify({
          roomTypeId: rtData.roomType.id,
          floor: Number(bulkFloor) || 1,
          startNumber: Number(bulkStart) || 101,
          count: Math.min(30, Math.max(1, Number(bulkCount) || 4)),
        }),
      });
      const bulkData = await bulkRes.json();
      if (!bulkRes.ok) throw new Error(bulkData.error || 'Could not create rooms');
      setCreatedRooms((prev) => [...prev, ...(bulkData.rooms || [])]);
      toast(`Created ${bulkData.rooms?.length || 0} rooms with unique QR codes`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Room creation failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddKnowledge = async () => {
    if (!propertyId || !kbTitle.trim() || !kbContent.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/knowledge`, {
        method: 'POST',
        body: JSON.stringify({ title: kbTitle.trim(), category: 'policy', content: kbContent.trim() }),
      });
      if (!res.ok) throw new Error('Failed to save knowledge entry');
      setKbSavedCount((c) => c + 1);
      setKbTitle('');
      setKbContent('');
      toast('Added to hotel AI Knowledge Base', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save entry', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleInviteStaff = async () => {
    if (!propertyId || !staffName.trim() || !staffEmail.trim()) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/staff`, {
        method: 'POST',
        body: JSON.stringify({
          fullName: staffName.trim(),
          email: staffEmail.trim(),
          role: staffRole,
          department: staffRole === 'housekeeping' ? 'Housekeeping' : staffRole === 'kitchen' ? 'Kitchen' : 'Front Desk',
        }),
      });
      if (!res.ok) throw new Error('Failed to invite team member');
      setInvitedStaff((prev) => [...prev, { fullName: staffName.trim(), email: staffEmail.trim(), role: staffRole }]);
      setStaffName('');
      setStaffEmail('');
      toast('Staff invitation added', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invite failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePublish = async () => {
    if (!propertyId) return;
    setSaving(true);
    try {
      const res = await apiFetch(`/api/properties/${propertyId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: true, onboardingStep: 8 }),
      });
      if (!res.ok) throw new Error('Could not publish hotel website');
      await refreshProperties();
      setActivePropertyId(propertyId);
      setPublished(true);
      toast('Your PAHUNO hotel website & workspace are live!', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Publish failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0]">
      <header className="border-b border-[#E7E3DB] dark:border-neutral-800 bg-white/90 dark:bg-[#161918]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <img src={ASSETS.logo} alt="PAHUNO" className="h-9 w-9 rounded-lg object-cover" />
            <div>
              <span className="font-serif text-lg font-semibold tracking-tight block leading-none">PAHUNO</span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">Property Onboarding · Free Launch</span>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <span className="text-xs text-neutral-500 dark:text-neutral-400 hidden sm:inline">
              Step {step} of 8 · {STEPS[step - 1]}
            </span>
            <Link
              to="/dashboard"
              className="text-xs font-medium px-3 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 hover:bg-[#FAF7F0] dark:hover:bg-neutral-800"
            >
              Exit to Dashboard
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        {/* Progress Stepper */}
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mb-8">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const active = num === step;
            const done = num < step || published;
            return (
              <button
                key={label}
                type="button"
                disabled={!propertyId && num > 1}
                onClick={() => propertyId && setStep(num)}
                className={`text-left p-2 rounded-lg border transition-colors ${
                  active
                    ? 'border-[#123D32] bg-[#123D32]/5 dark:border-[#D4B477] dark:bg-[#D4B477]/10'
                    : done
                      ? 'border-[#123D32]/30 bg-white dark:bg-[#181B1A]'
                      : 'border-[#E7E3DB] dark:border-neutral-800 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono tabular-nums font-semibold">0{num}</span>
                  {done && <Check className="w-3.5 h-3.5 text-[#238B57]" />}
                </div>
                <div className="text-[11px] font-medium truncate mt-1">{label}</div>
              </button>
            );
          })}
        </div>

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl p-6 sm:p-8 shadow-sm">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="font-serif text-2xl sm:text-3xl">Tell us about your property</h1>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  Nepal-first defaults (NPR & Asia/Kathmandu) with global address support. Zero commissions, free at launch.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Property Name *</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Annapurna Heritage Lodge"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Nepali Name (Optional)</label>
                  <input
                    value={nepaliName}
                    onChange={(e) => setNepaliName(e.target.value)}
                    placeholder="अन्नपूर्ण हेरिटेज लज"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Property Type</label>
                  <select
                    value={propertyType}
                    onChange={(e) => setPropertyType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                  >
                    <option value="hotel">Boutique Hotel</option>
                    <option value="resort">Mountain / Lakeside Resort</option>
                    <option value="homestay">Authentic Homestay</option>
                    <option value="lodge">Trekking Lodge / Teahouse</option>
                    <option value="villa">Heritage Villa</option>
                    <option value="hostel">Travelers Hostel</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Registration / PAN No. (For Verification)</label>
                  <input
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="e.g., PAN-604921844"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Front Desk Phone</label>
                  <input
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+977-1-4420000"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Booking Contact Email</label>
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Country</label>
                  <input
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                {country === 'Nepal' ? (
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Province</label>
                    <select
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                    >
                      {NEPAL_PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium mb-1.5">State / Region</label>
                    <input
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-medium mb-1.5">District / City</label>
                  <input
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Kathmandu, Kaski (Pokhara), Chitwan..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Street Address / Ward</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Lakeside Rd, Ward 6"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
              </div>
              <div className="pt-4 flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleStep1Next}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0D2E25] disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save & Continue'}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl">Brand & Direct Booking Website Style</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  PAHUNO generates your standalone website automatically at <span className="font-mono">/hotel/{propertySlug}</span>.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium mb-2">Choose Cover Photography</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {COVER_CHOICES.map((c) => (
                    <button
                      key={c.url}
                      type="button"
                      onClick={() => setCoverImageUrl(c.url)}
                      className={`rounded-lg overflow-hidden border-2 text-left transition-all ${
                        coverImageUrl === c.url ? 'border-[#123D32] dark:border-[#D4B477]' : 'border-transparent'
                      }`}
                    >
                      <img src={c.url} alt={c.label} className="h-24 w-full object-cover" />
                      <div className="p-2 text-xs font-medium bg-[#FAF7F0] dark:bg-neutral-900">{c.label}</div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Website Theme</label>
                  <select
                    value={websiteTheme}
                    onChange={(e) => setWebsiteTheme(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                  >
                    <option value="heritage">Himalayan Heritage</option>
                    <option value="minimal">Modern Minimal</option>
                    <option value="lodge">Boutique Mountain Lodge</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Primary Color</label>
                  <input
                    type="color"
                    value={brandPrimaryColor}
                    onChange={(e) => setBrandPrimaryColor(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#E7E3DB] dark:border-neutral-700 p-1 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Accent Gold</label>
                  <input
                    type="color"
                    value={brandAccentColor}
                    onChange={(e) => setBrandAccentColor(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#E7E3DB] dark:border-neutral-700 p-1 bg-transparent"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5">Hotel Story & Overview</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
              </div>
              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 text-sm text-neutral-600 dark:text-neutral-300">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistPatch({ description, coverImageUrl, websiteTheme, brandPrimaryColor, brandAccentColor }, 3)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Save & Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl">Facilities & Property Highlights</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  Displayed on PAHUNO Stay discovery cards and your hotel website.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {FACILITY_OPTIONS.map((fac) => {
                  const selected = facilities.includes(fac);
                  return (
                    <button
                      key={fac}
                      type="button"
                      onClick={() =>
                        setFacilities((prev) => (selected ? prev.filter((f) => f !== fac) : [...prev, fac]))
                      }
                      className={`p-3 rounded-lg border text-left text-sm flex items-center justify-between transition-colors ${
                        selected
                          ? 'border-[#123D32] bg-[#123D32]/5 dark:border-[#D4B477] dark:bg-[#D4B477]/10 font-medium'
                          : 'border-[#E7E3DB] dark:border-neutral-700'
                      }`}
                    >
                      <span>{fac}</span>
                      {selected && <Check className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />}
                    </button>
                  );
                })}
              </div>
              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => persistPatch({ facilities }, 4)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Save & Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl">Create Room Categories & Generate Room QR Codes</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  Add a room category and bulk-generate numbered rooms—each room automatically receives its own secure QR token.
                </p>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1.5">Room Category Name</label>
                  <input
                    value={roomCategoryName}
                    onChange={(e) => setRoomCategoryName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Base Nightly Rate (NPR)</label>
                  <input
                    type="number"
                    value={baseRateNpr}
                    onChange={(e) => setBaseRateNpr(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Floor</label>
                  <input
                    type="number"
                    value={bulkFloor}
                    onChange={(e) => setBulkFloor(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Starting Room No.</label>
                  <input
                    type="number"
                    value={bulkStart}
                    onChange={(e) => setBulkStart(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">How Many Rooms</label>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={bulkCount}
                    onChange={(e) => setBulkCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleCreateRoomsBatch}
                className="px-4 py-2 rounded-lg border border-[#123D32] text-[#123D32] dark:border-[#D4B477] dark:text-[#D4B477] text-sm font-semibold hover:bg-[#123D32]/5"
              >
                + Generate Rooms & QR Tokens
              </button>

              {createdRooms.length > 0 && (
                <div className="p-4 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-800">
                  <div className="text-xs font-semibold mb-2">Generated Rooms ({createdRooms.length})</div>
                  <div className="flex flex-wrap gap-2">
                    {createdRooms.map((r) => (
                      <span
                        key={r.id}
                        className="px-2.5 py-1 rounded bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-700 text-xs font-mono"
                      >
                        Room {r.roomNumber}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => persistPatch({}, 5)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-serif text-2xl">In-Room Guest Services, Room QR PIN & Wi-Fi</h2>
                <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                  Choose one hotel-wide Room QR PIN that unlocks the Guest Portal across all your rooms. You can change this PIN anytime from your dashboard.
                </p>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {SERVICE_OPTIONS.map((svc) => (
                  <label
                    key={svc.key}
                    className="flex items-center gap-3 p-3.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(servicesConfig[svc.key])}
                      onChange={(e) => setServicesConfig((prev) => ({ ...prev, [svc.key]: e.target.checked }))}
                      className="accent-[#123D32] w-4 h-4"
                    />
                    <span className="text-sm font-medium">{svc.label}</span>
                  </label>
                ))}
              </div>
              <div className="p-4 rounded-xl bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-800 space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#123D32] dark:text-[#D4B477]">
                  Hotel-Wide Room QR PIN (4–12 characters) *
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    value={guestPortalPin}
                    onChange={(e) => setGuestPortalPin(e.target.value)}
                    minLength={4}
                    maxLength={12}
                    placeholder="e.g., 2580"
                    className="w-full sm:w-44 px-3.5 py-2 rounded-lg border border-[#123D32] dark:border-[#D4B477] bg-white dark:bg-[#181B1A] text-sm font-mono font-bold tracking-widest"
                  />
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    Works on every room QR code in your hotel. Give this PIN to checked-in guests at reception to unlock room service, dining, Wi-Fi, and AI concierge.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Guest Wi-Fi Network Name (SSID)</label>
                  <input
                    value={wifiName}
                    onChange={(e) => setWifiName(e.target.value)}
                    placeholder="Hotel_Guest_5G"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1.5">Guest Wi-Fi Password</label>
                  <input
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    placeholder="Namaste2026"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                  />
                </div>
              </div>
              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    const pin = guestPortalPin.trim();
                    if (!/^[A-Za-z0-9]{4,12}$/.test(pin)) {
                      toast('Room QR PIN must be 4 to 12 letters or digits (no spaces).', 'error');
                      return;
                    }
                    persistPatch({ servicesConfig, wifiName, wifiPassword, guestPortalPin: pin }, 6);
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Save & Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <Sparkles className="w-6 h-6 text-[#D4B477] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-serif text-2xl">Train Your Hotel AI Concierge</h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                    Add verified hotel facts—breakfast timings, airport shuttle rates, local landmarks. Your AI answers guests strictly from this tenant-isolated Knowledge Base.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                <input
                  value={kbTitle}
                  onChange={(e) => setKbTitle(e.target.value)}
                  placeholder="Topic title (e.g., Check-out & Late Departure Policy)"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <textarea
                  rows={4}
                  value={kbContent}
                  onChange={(e) => setKbContent(e.target.value)}
                  placeholder="Write accurate hotel details..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAddKnowledge}
                    className="px-4 py-2 rounded-lg border border-[#123D32] text-[#123D32] dark:border-[#D4B477] dark:text-[#D4B477] text-sm font-semibold"
                  >
                    + Save Entry to Knowledge Base
                  </button>
                  {kbSavedCount > 0 && (
                    <span className="text-xs text-[#238B57] font-medium">{kbSavedCount} entry(s) saved</span>
                  )}
                </div>
              </div>
              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(5)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => persistPatch({}, 7)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <Users className="w-6 h-6 text-[#123D32] dark:text-[#D4B477] shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-serif text-2xl">Invite Your Hotel Team</h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                    Assign role-based permissions for receptionists, housekeeping, kitchen, maintenance, and accounting.
                  </p>
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <input
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="Staff full name"
                  className="px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <input
                  type="email"
                  value={staffEmail}
                  onChange={(e) => setStaffEmail(e.target.value)}
                  placeholder="staff@hotel.com"
                  className="px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                  className="px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                >
                  <option value="hotel_manager">Hotel Manager</option>
                  <option value="receptionist">Receptionist</option>
                  <option value="housekeeping">Housekeeping Staff</option>
                  <option value="kitchen">Kitchen / Restaurant Staff</option>
                  <option value="maintenance">Maintenance Staff</option>
                  <option value="accountant">Accountant</option>
                </select>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={handleInviteStaff}
                className="px-4 py-2 rounded-lg border border-[#123D32] text-[#123D32] dark:border-[#D4B477] dark:text-[#D4B477] text-sm font-semibold"
              >
                + Add Staff Member
              </button>
              {invitedStaff.length > 0 && (
                <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 border border-[#E7E3DB] dark:border-neutral-800 rounded-lg">
                  {invitedStaff.map((s) => (
                    <div key={s.email} className="px-4 py-2.5 flex items-center justify-between text-sm">
                      <span>
                        {s.fullName} <span className="text-neutral-500">· {s.email}</span>
                      </span>
                      <span className="text-xs uppercase font-medium text-[#123D32] dark:text-[#D4B477]">{s.role}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="pt-4 flex justify-between">
                <button type="button" onClick={() => setStep(6)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => persistPatch({}, 8)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
                >
                  Review & Publish <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 8 && (
            <div className="space-y-6">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-7 h-7 text-[#238B57] shrink-0" />
                <div>
                  <h2 className="font-serif text-2xl sm:text-3xl">
                    {published ? 'Your Property is Live on PAHUNO' : 'Ready to Publish Your Hotel Website & QR System'}
                  </h2>
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                    Publish now to activate your direct booking website, zero-commission reservation engine, and printable Room QR cards. Your verification request is queued for Super Admin approval.
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-6 p-5 rounded-xl bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-800">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#123D32] dark:text-[#D4B477]">
                    <Globe className="w-4 h-4" /> Automatic Hotel Website
                  </div>
                  <div className="font-serif text-xl">{name}</div>
                  <p className="text-xs font-mono text-neutral-600 dark:text-neutral-400">
                    {window.location.origin}/hotel/{propertySlug}
                  </p>
                  <div className="text-xs pt-1">
                    <span className="text-neutral-500">Hotel Room QR PIN (all rooms): </span>
                    <span className="font-mono font-bold text-[#123D32] dark:text-[#D4B477] tracking-wider">
                      {guestPortalPin}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2">
                    <Link
                      to={`/hotel/${propertySlug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-700"
                    >
                      Open Hotel Website <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/dashboard/qr-codes"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-700"
                    >
                      <QrCode className="w-3.5 h-3.5" /> All Room QR Cards
                    </Link>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center bg-white dark:bg-[#181B1A] p-4 rounded-lg border border-[#E7E3DB] dark:border-neutral-800">
                  {sampleQrDataUrl ? (
                    <img src={sampleQrDataUrl} alt="Sample Room QR" className="w-36 h-36 rounded" />
                  ) : (
                    <Building2 className="w-12 h-12 text-neutral-400" />
                  )}
                  <p className="text-[11px] text-center text-neutral-500 mt-2">
                    Welcome to our hotel. Scan for instant service. Powered by PAHUNO.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <button type="button" onClick={() => setStep(7)} className="inline-flex items-center gap-1.5 text-sm">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <div className="flex items-center gap-3">
                  {!published && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handlePublish}
                      className="px-6 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0D2E25]"
                    >
                      {saving ? 'Publishing...' : 'Publish Hotel Website'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate('/dashboard')}
                    className="px-5 py-2.5 rounded-lg bg-[#D4B477] text-[#171717] text-sm font-semibold hover:opacity-90"
                  >
                    Enter PAHUNO OS Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
