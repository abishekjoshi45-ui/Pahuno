import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Car,
  CheckCircle2,
  ClipboardList,
  Compass,
  Droplets,
  Home,
  KeyRound,
  LogOut,
  Mic,
  MicOff,
  Minus,
  Phone,
  Plane,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ASSETS, formatNpr, GUEST_LANGUAGES } from '../lib/i18n.ts';

interface GuestPortalPayload {
  property: {
    id: string;
    slug: string;
    name: string;
    nepaliName: string;
    coverImageUrl: string;
    contactPhone: string;
    checkInTime: string;
    checkOutTime: string;
    currency: string;
    isDemo: boolean;
  };
  room: {
    id: string;
    roomNumber: string;
    floor: number;
    roomTypeName: string;
  };
  verified: boolean;
  stay: {
    guestName: string;
    reservationCode: string;
    checkInDate: string;
    checkOutDate: string;
    checkoutRequested: boolean;
    wifiName: string;
    wifiPassword: string;
    requests: Array<{
      id: string;
      category: string;
      originalMessage: string;
      staffReply: string;
      translatedReply: string;
      status: string;
      createdAt: string;
    }>;
    orders: Array<{
      id: string;
      orderCode: string;
      totalNpr: number;
      status: string;
      createdAt: string;
      items: Array<{ id: string; itemNameSnapshot: string; quantity: number }>;
    }>;
    folio: {
      charges: Array<{ id: string; chargeType: string; description: string; amountNpr: number }>;
      payments: Array<{ id: string; amountNpr: number; method: string }>;
      totalChargesNpr: number;
      totalPaidNpr: number;
      balanceDueNpr: number;
    };
  } | null;
  menuCategories: Array<{ id: string; name: string }>;
  menuItems: Array<{
    id: string;
    categoryId: string;
    name: string;
    description: string;
    priceNpr: number;
    isVegetarian: boolean;
    isVegan: boolean;
    allergens: string[];
    prepTimeMinutes: number;
  }>;
  transportProviders: Array<{ id: string; name: string; serviceCategory: string; fixedPriceNpr: number | null }>;
  experiences: Array<{ id: string; title: string; location: string; priceNpr: number; duration: string; imageUrl: string }>;
  publicFaqs: Array<{ id: string; title: string; category: string; content: string }>;
}

const SERVICE_SHORTCUTS = [
  { key: 'dining', label: 'Order Food', icon: UtensilsCrossed, jumpTab: 'dining' as const },
  { key: 'water', label: 'Drinking Water', icon: Droplets, defaultMsg: 'Please send 2 complimentary bottles of drinking water.' },
  { key: 'towels', label: 'Extra Towels', icon: Sparkles, defaultMsg: 'Please bring fresh bath towels to the room.' },
  { key: 'housekeeping', label: 'Room Cleaning', icon: Sparkles, defaultMsg: 'Please arrange room cleaning at your earliest convenience.' },
  { key: 'laundry', label: 'Laundry Pickup', icon: ShoppingBag, defaultMsg: 'Please send staff for laundry pickup.' },
  { key: 'maintenance', label: 'Maintenance', icon: Wrench, defaultMsg: 'Please send engineering to check an issue in our room.' },
  { key: 'wifi', label: 'Wi-Fi Access', icon: Wifi, jumpTab: 'home' as const },
  { key: 'transport', label: 'Local Taxi', icon: Car, defaultMsg: 'Please arrange a local taxi from reception.' },
  { key: 'airport', label: 'Airport Pickup', icon: Plane, defaultMsg: 'I would like to arrange airport transfer service.' },
  { key: 'spa', label: 'Spa & Wellness', icon: Sparkles, defaultMsg: 'Please share available spa appointment slots today.' },
  { key: 'wakeup', label: 'Wake-up Call', icon: Bell, defaultMsg: 'Please schedule a wake-up call for 6:30 AM tomorrow.' },
  { key: 'late_checkout', label: 'Late Checkout', icon: LogOut, defaultMsg: 'Is late checkout available for our room?' },
  { key: 'upgrade', label: 'Room Upgrade', icon: KeyRound, defaultMsg: 'Please share availability for a suite upgrade.' },
  { key: 'reception', label: 'Reception', icon: Phone, defaultMsg: 'Please have reception contact our room.' },
  { key: 'emergency', label: 'Emergency', icon: AlertTriangle, jumpTab: 'emergency' as const },
];

type TabKey = 'home' | 'services' | 'dining' | 'assistant' | 'explore' | 'requests';

export const GuestPortalPage: React.FC<{ initialTab?: TabKey }> = ({ initialTab = 'home' }) => {
  const { propertySlug = 'himalayan-courtyard-demo', roomToken = 'demo-room-101' } = useParams();
  const { toast } = useApp();

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [data, setData] = useState<GuestPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // In-memory stayToken (never stored in localStorage for guest session safety)
  const [stayToken, setStayToken] = useState<string>('');
  const [pinInput, setPinInput] = useState('');
  const [verifying, setVerifying] = useState(false);

  // Dining cart
  const [menuSearch, setMenuSearch] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'room_bill' | 'cash' | 'reception'>('room_bill');
  const [confirmedBillable, setConfirmedBillable] = useState(false);
  const [placingOrder, setPlacingOrder] = useState(false);

  // Custom request composer
  const [reqCategory, setReqCategory] = useState('housekeeping');
  const [reqMessage, setReqMessage] = useState('');
  const [reqSending, setReqSending] = useState(false);

  // Review composer
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [isPrivateComplaint, setIsPrivateComplaint] = useState(false);

  // Emergency modal
  const [showEmergency, setShowEmergency] = useState(false);

  // AI Voice & Chat Concierge
  const [guestLang, setGuestLang] = useState('en');
  const [chatHistory, setChatHistory] = useState<
    Array<{ role: 'user' | 'assistant'; text: string; actions?: Array<{ tool: string; summary: string }> }>
  >([
    {
      role: 'assistant',
      text: 'Namaste! I am PAHUNO AI, your multilingual hotel concierge. Speak or type in your language for instant hotel answers, towels, dining suggestions, or taxi arrangements.',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [voiceState, setVoiceState] = useState<
    'Ready' | 'Listening' | 'Processing' | 'Speaking' | 'Microphone unavailable' | 'Voice unsupported'
  >('Ready');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const waveformCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCleanupRef = useRef<(() => void) | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const loadPortal = useCallback(
    async (overrideToken?: string) => {
      setLoading(true);
      try {
        const headers: Record<string, string> = {};
        const tok = overrideToken !== undefined ? overrideToken : stayToken;
        if (tok) headers['x-stay-token'] = tok;
        const res = await fetch(`/api/guest/${propertySlug}/${roomToken}`, { headers });
        const d = await res.json();
        if (!res.ok) {
          setError(d.error || 'Room QR portal unavailable.');
          setData(null);
        } else {
          setError('');
          setData(d);
        }
      } catch {
        setError('Unable to reach hotel server.');
      } finally {
        setLoading(false);
      }
    },
    [propertySlug, roomToken, stayToken],
  );

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return () => {
      audioCleanupRef.current?.();
      recognitionRef.current?.stop();
    };
  }, []);

  const verifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim()) return;
    setVerifying(true);
    try {
      const res = await fetch(`/api/guest/${propertySlug}/${roomToken}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Verification failed', 'error');
        return;
      }
      setStayToken(d.stayToken);
      setPinInput('');
      toast(`Welcome, ${d.guestName}! Room stay verified.`, 'success');
      await loadPortal(d.stayToken);
    } finally {
      setVerifying(false);
    }
  };

  const submitServiceRequest = async (category: string, message: string) => {
    if (!stayToken) {
      toast('Please verify your Stay PIN above to submit room requests.', 'info');
      setTab('home');
      return;
    }
    setReqSending(true);
    try {
      const res = await fetch(`/api/guest/${propertySlug}/${roomToken}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-stay-token': stayToken },
        body: JSON.stringify({ category, message, language: guestLang }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Request failed', 'error');
        return;
      }
      toast('Request sent to hotel team!', 'success');
      setReqMessage('');
      await loadPortal();
    } finally {
      setReqSending(false);
    }
  };

  const cartItemsList = Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => {
      const item = data?.menuItems.find((m) => m.id === id);
      return item ? { item, qty } : null;
    })
    .filter(Boolean) as Array<{ item: GuestPortalPayload['menuItems'][number]; qty: number }>;

  const subtotalNpr = cartItemsList.reduce((s, row) => s + row.item.priceNpr * row.qty, 0);
  const serviceChargeNpr = Math.round(subtotalNpr * 0.1);
  const taxNpr = Math.round((subtotalNpr + serviceChargeNpr) * 0.13);
  const totalNpr = subtotalNpr + serviceChargeNpr + taxNpr;

  const placeOrder = async () => {
    if (!stayToken) {
      toast('Verify your Stay PIN first before placing billable dining orders.', 'info');
      setTab('home');
      return;
    }
    if (!confirmedBillable) {
      toast('Please tick the confirmation box to confirm this billable order.', 'error');
      return;
    }
    setPlacingOrder(true);
    try {
      const res = await fetch(`/api/guest/${propertySlug}/${roomToken}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-stay-token': stayToken },
        body: JSON.stringify({
          items: cartItemsList.map((row) => ({ menuItemId: row.item.id, quantity: row.qty })),
          paymentMethod,
          specialInstructions: orderNotes,
          confirmedBillable: true,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast(d.error || 'Could not place order', 'error');
        return;
      }
      toast(`Order ${d.order.orderCode} sent to PAHUNO Kitchen!`, 'success');
      setCart({});
      setOrderNotes('');
      setConfirmedBillable(false);
      setTab('requests');
      await loadPortal();
    } finally {
      setPlacingOrder(false);
    }
  };

  const requestCheckout = async () => {
    if (!stayToken) return;
    const res = await fetch(`/api/guest/${propertySlug}/${roomToken}/checkout-request`, {
      method: 'POST',
      headers: { 'x-stay-token': stayToken },
    });
    const d = await res.json();
    if (res.ok) {
      toast(d.message, 'success');
      loadPortal();
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stayToken || reviewComment.trim().length < 5) return;
    const res = await fetch(`/api/guest/${propertySlug}/${roomToken}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-stay-token': stayToken },
      body: JSON.stringify({
        cleanlinessRating: reviewRating,
        serviceRating: reviewRating,
        comfortRating: reviewRating,
        foodRating: reviewRating,
        facilitiesRating: reviewRating,
        valueRating: reviewRating,
        comment: reviewComment.trim(),
        isPrivateComplaint,
      }),
    });
    if (res.ok) {
      toast(isPrivateComplaint ? 'Private alert sent directly to Hotel Management' : 'Thank you for your verified review!', 'success');
      setReviewComment('');
      setIsPrivateComplaint(false);
    }
  };

  // Real browser TTS
  const speakText = useCallback(
    (text: string) => {
      if (voiceMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const langObj = GUEST_LANGUAGES.find((l) => l.code === guestLang);
        utter.lang = langObj?.speechLang || 'en-US';
        utter.onstart = () => setVoiceState('Speaking');
        utter.onend = () => setVoiceState('Ready');
        window.speechSynthesis.speak(utter);
      } catch {
        setVoiceState('Ready');
      }
    },
    [guestLang, voiceMuted],
  );

  const sendConciergeMessage = useCallback(
    async (text: string) => {
      if (!data || !text.trim()) return;
      const clean = text.trim();
      setChatInput('');
      setChatHistory((prev) => [...prev, { role: 'user', text: clean }]);
      setChatSending(true);
      setVoiceState('Processing');
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (stayToken) headers['x-stay-token'] = stayToken;
        const res = await fetch('/api/ai/concierge', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            propertyId: data.property.id,
            roomId: data.room.id,
            message: clean,
            language: guestLang,
            history: chatHistory.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const resp = await res.json();
        const replyText = res.ok ? resp.reply : resp.error || 'Concierge unavailable right now.';
        setChatHistory((prev) => [...prev, { role: 'assistant', text: replyText, actions: resp.actions }]);
        if (resp.actions?.length) {
          loadPortal();
        }
        setVoiceState('Ready');
        if (res.ok) speakText(replyText);
      } catch {
        setVoiceState('Ready');
      } finally {
        setChatSending(false);
      }
    },
    [data, stayToken, guestLang, chatHistory, loadPortal, speakText],
  );

  // Real Web Speech API + Web Audio API AnalyserNode live waveform
  const toggleVoiceInput = async () => {
    if (voiceState === 'Listening') {
      recognitionRef.current?.stop();
      audioCleanupRef.current?.();
      setVoiceState('Ready');
      return;
    }

    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceState('Voice unsupported');
      toast('Browser voice recognition is unsupported here — please type below.', 'info');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioCtx = new AudioContext();
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const buffer = new Uint8Array(analyser.frequencyBinCount);
      let rafId = 0;

      const draw = () => {
        const canvas = waveformCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            analyser.getByteFrequencyData(buffer);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const barWidth = canvas.width / buffer.length;
            buffer.forEach((val, idx) => {
              const h = Math.max(3, (val / 255) * canvas.height);
              ctx.fillStyle = idx % 2 === 0 ? '#D4B477' : '#FAF7F0';
              ctx.fillRect(idx * barWidth, (canvas.height - h) / 2, barWidth - 2, h);
            });
          }
        }
        rafId = requestAnimationFrame(draw);
      };
      draw();

      const cleanup = () => {
        cancelAnimationFrame(rafId);
        stream.getTracks().forEach((tr) => tr.stop());
        audioCtx.close().catch(() => {});
      };
      audioCleanupRef.current = cleanup;

      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      const langObj = GUEST_LANGUAGES.find((l) => l.code === guestLang);
      rec.lang = langObj?.speechLang || 'en-US';
      rec.interimResults = false;
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript || '';
        cleanup();
        setVoiceState('Ready');
        if (transcript) sendConciergeMessage(transcript);
      };
      rec.onerror = () => {
        cleanup();
        setVoiceState('Microphone unavailable');
      };
      rec.onend = () => {
        cleanup();
      };
      recognitionRef.current = rec;
      setVoiceState('Listening');
      rec.start();
    } catch {
      setVoiceState('Microphone unavailable');
      toast('Microphone access denied — you can type your message below.', 'info');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] flex items-center justify-center p-6">
        <div className="text-sm text-neutral-500">Opening Room Portal...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-3">
          <img src={ASSETS.logo} alt="PAHUNO" className="h-12 w-12 rounded-lg mx-auto" />
          <h1 className="font-serif text-2xl">Room Portal Unavailable</h1>
          <p className="text-sm text-neutral-500">{error}</p>
          <Link to="/" className="inline-block px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium">
            Back to PAHUNO
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] pb-20 lg:pb-8">
      {/* Top Hotel Welcome Header */}
      <header className="bg-[#123D32] text-[#FAF7F0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img src={ASSETS.logo} alt="PAHUNO" className="h-10 w-10 rounded-lg object-cover bg-[#171717]" />
            <div>
              <div className="font-serif text-lg sm:text-xl leading-tight">{data.property.name}</div>
              <div className="text-xs text-[#D4B477]">
                Room {data.room.roomNumber} · {data.room.roomTypeName}
                {data.property.isDemo ? ' · Demo Room' : ''}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={guestLang}
              onChange={(e) => setGuestLang(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs text-[#FAF7F0]"
              aria-label="Guest language"
            >
              {GUEST_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="text-[#171717]">
                  {l.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setShowEmergency(true)}
              className="px-2.5 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
            >
              SOS
            </button>
          </div>
        </div>

        {/* Desktop Tab Bar */}
        <div className="hidden lg:block border-t border-white/10">
          <div className="max-w-6xl mx-auto px-6 flex gap-6 text-xs font-medium">
            {[
              { key: 'home', label: 'Room Home', icon: Home },
              { key: 'services', label: '15 Room Services', icon: Sparkles },
              { key: 'dining', label: 'In-Room Dining', icon: UtensilsCrossed },
              { key: 'assistant', label: 'AI Voice Concierge', icon: Mic },
              { key: 'explore', label: 'Explore Local', icon: Compass },
              { key: 'requests', label: 'My Requests & Folio', icon: ClipboardList },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key as TabKey)}
                  className={`py-3 inline-flex items-center gap-1.5 border-b-2 transition-colors ${
                    tab === item.key
                      ? 'border-[#D4B477] text-[#D4B477]'
                      : 'border-transparent text-white/75 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" /> {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Stay Verification Banner */}
        {!data.verified && (
          <form
            onSubmit={verifyPin}
            className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#D4B477] flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <div className="font-serif text-base font-semibold">Verify Your Active Stay to Unlock Room Service & Wi-Fi</div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                Enter your 4-digit Stay PIN or Reservation Code from check-in.
                {data.property.isDemo && (
                  <span className="ml-1 font-mono font-semibold text-[#123D32] dark:text-[#D4B477]">
                    Demo Room 101 PIN: 1234
                  </span>
                )}
              </p>
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <input
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder={data.property.isDemo ? 'Enter 1234' : '4-digit PIN'}
                className="flex-1 sm:w-36 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
              />
              <button
                type="submit"
                disabled={verifying}
                className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
              >
                {verifying ? 'Verifying...' : 'Unlock Room'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 1: HOME */}
        {tab === 'home' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5">
              <div className="relative rounded-2xl overflow-hidden h-52 sm:h-64">
                <img
                  src={data.property.coverImageUrl || ASSETS.heroCourtyard}
                  alt={data.property.name}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-6 flex flex-col justify-end text-white">
                  <div className="text-xs text-[#D4B477] font-medium">
                    {data.stay ? `Namaste, ${data.stay.guestName}` : 'Welcome to your sanctuary'}
                  </div>
                  <h1 className="font-serif text-2xl sm:text-3xl mt-1">
                    Room {data.room.roomNumber} · {data.room.roomTypeName}
                  </h1>
                  <div className="text-xs text-white/80 mt-1">
                    Check-in {data.property.checkInTime} · Check-out {data.property.checkOutTime} · Reception {data.property.contactPhone}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'AI Concierge', sub: 'Voice & Chat', tab: 'assistant' as TabKey, icon: Mic },
                  { label: 'In-Room Dining', sub: `${data.menuItems.length} dishes`, tab: 'dining' as TabKey, icon: UtensilsCrossed },
                  { label: 'Room Services', sub: '15 instant actions', tab: 'services' as TabKey, icon: Sparkles },
                  { label: 'Folio & Requests', sub: 'Live tracker', tab: 'requests' as TabKey, icon: ClipboardList },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => setTab(c.tab)}
                      className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 hover:border-[#123D32] text-left transition-colors"
                    >
                      <Icon className="w-5 h-5 text-[#123D32] dark:text-[#D4B477]" />
                      <div className="font-medium text-sm mt-2">{c.label}</div>
                      <div className="text-[11px] text-neutral-500">{c.sub}</div>
                    </button>
                  );
                })}
              </div>

              {/* Public Hotel Guide / FAQs */}
              <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
                <h2 className="font-serif text-lg">Hotel Essentials & Guest Guide</h2>
                <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
                  {data.publicFaqs.map((faq) => (
                    <div key={faq.id} className="py-3">
                      <div className="text-sm font-medium">{faq.title}</div>
                      <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">{faq.content}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sidebar: Wi-Fi & Stay Summary */}
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
                <div className="flex items-center gap-2 font-serif text-lg">
                  <Wifi className="w-5 h-5 text-[#123D32] dark:text-[#D4B477]" /> In-Room Wi-Fi
                </div>
                {data.stay ? (
                  <div className="space-y-2 text-sm">
                    <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
                      <div className="text-[11px] text-neutral-500">Network Name</div>
                      <div className="font-mono font-semibold">{data.stay.wifiName || 'Ask Reception'}</div>
                    </div>
                    <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
                      <div className="text-[11px] text-neutral-500">Password</div>
                      <div className="font-mono font-semibold">{data.stay.wifiPassword || 'Open Network'}</div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500">
                    Wi-Fi credentials are protected and unlock immediately once you enter your 4-digit Stay PIN above.
                  </p>
                )}
              </div>

              {data.stay && (
                <div className="p-5 rounded-xl bg-[#123D32] text-[#FAF7F0] space-y-3">
                  <div className="text-xs text-[#D4B477] font-mono">{data.stay.reservationCode}</div>
                  <div className="font-serif text-xl">{data.stay.guestName}</div>
                  <div className="text-xs text-white/75 font-mono">
                    {data.stay.checkInDate} → {data.stay.checkOutDate}
                  </div>
                  <div className="pt-3 border-t border-white/15 flex items-center justify-between text-sm">
                    <span>Current Folio Balance</span>
                    <span className="font-mono font-semibold text-[#D4B477]">
                      {formatNpr(data.stay.folio.balanceDueNpr)}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={data.stay.checkoutRequested}
                    onClick={requestCheckout}
                    className="w-full py-2 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold disabled:opacity-60"
                  >
                    {data.stay.checkoutRequested ? 'Checkout Request Pending' : 'Request Express Checkout'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: 15 ROOM SERVICES */}
        {tab === 'services' && (
          <div className="space-y-6">
            <div>
              <h2 className="font-serif text-2xl">Instant Room Services</h2>
              <p className="text-xs text-neutral-500 mt-1">
                Tap any service to send a request directly to hotel staff—messages in your chosen language auto-translate for our team.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {SERVICE_SHORTCUTS.map((svc) => {
                const Icon = svc.icon;
                return (
                  <button
                    key={svc.key}
                    type="button"
                    onClick={() => {
                      if (svc.jumpTab === 'dining') setTab('dining');
                      else if (svc.jumpTab === 'home') setTab('home');
                      else if (svc.jumpTab === 'emergency') setShowEmergency(true);
                      else if (svc.defaultMsg) {
                        setReqCategory(svc.key);
                        setReqMessage(svc.defaultMsg);
                      }
                    }}
                    className={`p-4 rounded-xl border text-left transition-colors ${
                      svc.key === 'emergency'
                        ? 'border-[#DC2626]/40 bg-[#DC2626]/5 text-[#DC2626]'
                        : 'bg-white dark:bg-[#181B1A] border-[#E7E3DB] dark:border-neutral-800 hover:border-[#123D32]'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-2" />
                    <div className="text-sm font-medium">{svc.label}</div>
                  </button>
                );
              })}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (reqMessage.trim()) submitServiceRequest(reqCategory, reqMessage.trim());
              }}
              className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3 max-w-2xl"
            >
              <div className="font-serif text-lg">Send Custom Request ({guestLang.toUpperCase()})</div>
              <textarea
                required
                rows={3}
                value={reqMessage}
                onChange={(e) => setReqMessage(e.target.value)}
                placeholder="Write in Nepali, English, Japanese, Hindi, French, etc..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
              <button
                type="submit"
                disabled={reqSending}
                className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
              >
                {reqSending ? 'Sending...' : 'Submit Service Request'}
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: IN-ROOM DINING */}
        {tab === 'dining' && (
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search dishes, momo, thali, tea..."
                  className="flex-1 min-w-[200px] px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
                />
                <label className="inline-flex items-center gap-2 text-xs px-3 py-2 rounded-lg bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-700 cursor-pointer">
                  <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="accent-[#123D32]" />
                  Vegetarian Only
                </label>
              </div>
              <p className="text-[11px] text-neutral-500">
                Allergy notice: Please inform us of severe food allergies in your order notes so our chefs can verify ingredients directly.
              </p>

              <div className="grid sm:grid-cols-2 gap-4">
                {data.menuItems
                  .filter((m) => (!vegOnly || m.isVegetarian) && m.name.toLowerCase().includes(menuSearch.toLowerCase()))
                  .map((dish) => {
                    const qty = cart[dish.id] || 0;
                    return (
                      <div
                        key={dish.id}
                        className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-medium text-sm">{dish.name}</h3>
                            <span className="font-mono text-sm font-semibold tabular-nums text-[#123D32] dark:text-[#D4B477]">
                              {formatNpr(dish.priceNpr)}
                            </span>
                          </div>
                          <p className="text-xs text-neutral-500 mt-1">{dish.description}</p>
                          <div className="text-[11px] text-neutral-400 mt-1.5">
                            {dish.isVegetarian ? 'Veg' : 'Non-Veg'} · ~{dish.prepTimeMinutes}m
                            {dish.allergens?.length > 0 && ` · Contains: ${dish.allergens.join(', ')}`}
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          {qty > 0 ? (
                            <div className="inline-flex items-center gap-2 border border-[#123D32] rounded-lg px-2 py-1">
                              <button
                                type="button"
                                onClick={() => setCart((p) => ({ ...p, [dish.id]: Math.max(0, qty - 1) }))}
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-mono text-xs font-semibold w-5 text-center">{qty}</span>
                              <button
                                type="button"
                                onClick={() => setCart((p) => ({ ...p, [dish.id]: qty + 1 }))}
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCart((p) => ({ ...p, [dish.id]: 1 }))}
                              className="px-3 py-1.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                            >
                              + Add
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Cart & Billable Order Confirmation */}
            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 h-fit space-y-4">
              <h3 className="font-serif text-lg flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" /> Room Service Tray
              </h3>
              {cartItemsList.length === 0 ? (
                <p className="text-xs text-neutral-500">Select dishes from the menu to start your room service order.</p>
              ) : (
                <>
                  <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-xs">
                    {cartItemsList.map((row) => (
                      <div key={row.item.id} className="py-2 flex items-center justify-between">
                        <span>
                          {row.qty}× {row.item.name}
                        </span>
                        <span className="font-mono tabular-nums">{formatNpr(row.item.priceNpr * row.qty)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1 pt-2 border-t border-[#E7E3DB] dark:border-neutral-800 text-xs">
                    <div className="flex justify-between text-neutral-500">
                      <span>Subtotal</span>
                      <span className="font-mono">{formatNpr(subtotalNpr)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-500">
                      <span>10% Service Charge</span>
                      <span className="font-mono">{formatNpr(serviceChargeNpr)}</span>
                    </div>
                    <div className="flex justify-between text-neutral-500">
                      <span>13% Nepal VAT</span>
                      <span className="font-mono">{formatNpr(taxNpr)}</span>
                    </div>
                    <div className="flex justify-between font-semibold text-sm pt-1">
                      <span>Total Payable</span>
                      <span className="font-mono text-[#123D32] dark:text-[#D4B477]">{formatNpr(totalNpr)}</span>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Spice level, allergies, cutlery notes..."
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs"
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)}
                    className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-xs"
                  >
                    <option value="room_bill">Charge to Room Folio</option>
                    <option value="cash">Pay Cash on Delivery</option>
                    <option value="reception">Settle at Reception</option>
                  </select>
                  <label className="flex items-start gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={confirmedBillable}
                      onChange={(e) => setConfirmedBillable(e.target.checked)}
                      className="mt-0.5 accent-[#123D32]"
                    />
                    <span>I confirm this billable dining order ({formatNpr(totalNpr)}) for Room {data.room.roomNumber}.</span>
                  </label>
                  <button
                    type="button"
                    disabled={placingOrder}
                    onClick={placeOrder}
                    className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold disabled:opacity-50"
                  >
                    {placingOrder ? 'Sending to Kitchen...' : 'Place Room Service Order'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PAHUNO AI VOICE & CHAT CONCIERGE */}
        {tab === 'assistant' && (
          <div className="max-w-3xl mx-auto space-y-4">
            {/* Voice Orb & Live Microphone Waveform */}
            <div className="p-5 rounded-2xl bg-[#123D32] text-[#FAF7F0] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={toggleVoiceInput}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors shrink-0 ${
                    voiceState === 'Listening'
                      ? 'bg-[#D4B477] text-[#171717]'
                      : 'bg-white/15 hover:bg-white/25 text-[#FAF7F0]'
                  }`}
                  aria-label="Start or stop voice concierge"
                >
                  {voiceState === 'Listening' ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
                </button>
                <div>
                  <div className="font-serif text-lg">PAHUNO AI Voice Concierge</div>
                  <div className="text-xs text-[#D4B477]">
                    Status: {voiceState} · Language: {GUEST_LANGUAGES.find((l) => l.code === guestLang)?.label}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                <canvas
                  ref={waveformCanvasRef}
                  width={150}
                  height={36}
                  className="rounded-lg bg-black/20 border border-white/10"
                />
                <button
                  type="button"
                  onClick={() => {
                    setVoiceMuted((m) => !m);
                    window.speechSynthesis?.cancel();
                  }}
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                  title={voiceMuted ? 'Unmute voice replies' : 'Mute voice replies'}
                >
                  {voiceMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-2xl flex flex-col h-[460px]">
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatHistory.map((msg, idx) => (
                  <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[84%] px-4 py-2.5 rounded-xl text-sm whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'bg-[#123D32] text-[#FAF7F0]'
                          : 'bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-800'
                      }`}
                    >
                      {msg.text}
                    </div>
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-1.5 space-y-1">
                        {msg.actions.map((act, i) => (
                          <div
                            key={i}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#238B57]"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> {act.summary}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendConciergeMessage(chatInput);
                }}
                className="p-3 border-t border-[#E7E3DB] dark:border-neutral-800 flex gap-2"
              >
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Ask for towels, airport taxi, breakfast hours, or local tips..."
                  className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
                />
                <button
                  type="submit"
                  disabled={chatSending}
                  className="px-4 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" /> Send
                </button>
              </form>
            </div>
          </div>
        )}

        {/* TAB 5: LOCAL EXPLORE & TRANSPORT */}
        {tab === 'explore' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="rounded-xl overflow-hidden bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800"
                >
                  <img src={exp.imageUrl || ASSETS.travelHimalaya} alt={exp.title} className="h-40 w-full object-cover" />
                  <div className="p-4 space-y-1.5">
                    <div className="text-xs text-neutral-500">
                      {exp.location} · {exp.duration}
                    </div>
                    <h3 className="font-serif text-lg">{exp.title}</h3>
                    <div className="flex items-center justify-between pt-2">
                      <span className="font-mono text-sm font-semibold">{formatNpr(exp.priceNpr)}</span>
                      <button
                        type="button"
                        onClick={() => submitServiceRequest('transport', `Interested in booking: ${exp.title}`)}
                        className="px-3 py-1.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                      >
                        Inquire via Desk
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 6: MY REQUESTS, ORDERS, FOLIO & VERIFIED REVIEW */}
        {tab === 'requests' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
                <h2 className="font-serif text-lg">Live Requests & Dining Orders</h2>
                {!data.stay ? (
                  <p className="text-xs text-neutral-500">Verify your Stay PIN to track live requests and orders.</p>
                ) : (
                  <div className="space-y-3">
                    {data.stay.orders.map((o) => (
                      <div key={o.id} className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 text-xs space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span>Dining Order {o.orderCode}</span>
                          <span className="uppercase text-[#123D32] dark:text-[#D4B477]">{o.status}</span>
                        </div>
                        <div className="text-neutral-500">
                          {o.items.map((i) => `${i.quantity}× ${i.itemNameSnapshot}`).join(', ')} · {formatNpr(o.totalNpr)}
                        </div>
                      </div>
                    ))}
                    {data.stay.requests.map((r) => (
                      <div key={r.id} className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 text-xs space-y-1">
                        <div className="flex justify-between font-semibold">
                          <span className="capitalize">{r.category.replace('_', ' ')}</span>
                          <span className="uppercase text-[#123D32] dark:text-[#D4B477]">{r.status.replace('_', ' ')}</span>
                        </div>
                        <div>{r.originalMessage}</div>
                        {(r.translatedReply || r.staffReply) && (
                          <div className="pt-1 text-[#123D32] dark:text-[#D4B477]">
                            Staff: {r.translatedReply || r.staffReply}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {data.stay && (
                <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
                  <h2 className="font-serif text-lg">Unified Room Folio</h2>
                  <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-xs">
                    {data.stay.folio.charges.map((c) => (
                      <div key={c.id} className="py-2 flex justify-between">
                        <span>{c.description}</span>
                        <span className="font-mono">{formatNpr(c.amountNpr)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[#E7E3DB] dark:border-neutral-800 flex justify-between font-semibold text-sm">
                    <span>Balance Due</span>
                    <span className="font-mono text-[#123D32] dark:text-[#D4B477]">
                      {formatNpr(data.stay.folio.balanceDueNpr)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Verified Guest Review / Private Complaint */}
            <form
              onSubmit={submitReview}
              className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-4 h-fit"
            >
              <h2 className="font-serif text-lg">Share Verified Stay Feedback</h2>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-6 h-6 ${star <= reviewRating ? 'fill-[#D4B477] text-[#D4B477]' : 'text-neutral-300'}`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                required
                rows={4}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Tell us about your room, service, or dining experience..."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={isPrivateComplaint}
                  onChange={(e) => setIsPrivateComplaint(e.target.checked)}
                  className="accent-[#DC2626]"
                />
                Send privately to hotel management only (do not publish publicly)
              </label>
              <button
                type="submit"
                disabled={!data.verified}
                className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold disabled:opacity-50"
              >
                Submit Verified Feedback
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Mobile Bottom 5-Tab Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white dark:bg-[#161918] border-t border-[#E7E3DB] dark:border-neutral-800 grid grid-cols-5 z-30">
        {[
          { key: 'home', label: 'Home', icon: Home },
          { key: 'services', label: 'Services', icon: Sparkles },
          { key: 'dining', label: 'Dining', icon: UtensilsCrossed },
          { key: 'assistant', label: 'AI Voice', icon: Mic },
          { key: 'requests', label: 'Requests', icon: ClipboardList },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as TabKey)}
              className={`py-2.5 flex flex-col items-center gap-1 text-[10px] font-medium ${
                active ? 'text-[#123D32] dark:text-[#D4B477]' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Emergency Modal */}
      {showEmergency && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-sm w-full rounded-2xl bg-white dark:bg-[#181B1A] p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#DC2626] font-serif text-xl font-semibold">
              <AlertTriangle className="w-5 h-5" /> Emergency Assistance
            </div>
            <div className="space-y-2 text-sm">
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 flex justify-between">
                <span>Hotel Reception 24/7</span>
                <a href={`tel:${data.property.contactPhone}`} className="font-mono font-bold text-[#123D32] dark:text-[#D4B477]">
                  {data.property.contactPhone || 'Dial 0'}
                </a>
              </div>
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 flex justify-between">
                <span>Nepal Police</span>
                <a href="tel:100" className="font-mono font-bold">100</a>
              </div>
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 flex justify-between">
                <span>Tourist Police Nepal</span>
                <a href="tel:1144" className="font-mono font-bold">1144</a>
              </div>
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 flex justify-between">
                <span>Ambulance</span>
                <a href="tel:102" className="font-mono font-bold">102</a>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  submitServiceRequest('emergency', 'URGENT: Guest pressed emergency alert from Room QR portal.');
                  setShowEmergency(false);
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
              >
                Alert Reception Now
              </button>
              <button
                type="button"
                onClick={() => setShowEmergency(false)}
                className="px-4 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
