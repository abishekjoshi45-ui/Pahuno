import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  BookOpen,
  Car,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Printer,
  QrCode,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Trash2,
  Upload,
  ScanLine,
} from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout.tsx';
import { QrScannerModal } from '../../components/QrScannerModal.tsx';
import { useApp } from '../../context/AppContext.tsx';
import { apiFetch } from '../../lib/firebase.ts';
import { formatNpr, t } from '../../lib/i18n.ts';
import { buildRoomQrUrl, generateHighContrastQrDataUrl, getPublicQrBaseUrl } from '../../lib/qr.ts';

// ================= 1. AI CONCIERGE PLAYGROUND =================

export const AiConciergePlaygroundView: React.FC = () => {
  const { activeProperty, lang } = useApp();
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; text: string }>>([
    {
      role: 'assistant',
      text: 'Namaste! Ask me any question as a guest to verify how your hotel AI Concierge responds using your Knowledge Base and menu.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !input.trim() || sending) return;
    const text = input.trim();
    setInput('');
    const nextHistory = [...messages, { role: 'user' as const, text }];
    setMessages(nextHistory);
    setSending(true);
    try {
      const res = await apiFetch('/api/ai/concierge', {
        method: 'POST',
        body: JSON.stringify({
          propertyId: activeProperty.id,
          message: text,
          language: 'auto',
          history: messages.slice(-6),
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: res.ok ? data.reply : data.error || 'Concierge unavailable.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardLayout title={t(lang, 'aiConcierge')}>
      <div className="max-w-3xl space-y-4">
        <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-xs text-neutral-600 dark:text-neutral-400">
          Tenant-isolated preview: PAHUNO AI answers strictly from <strong>{activeProperty?.name}</strong>&apos;s Knowledge Base, live menu, and transport settings. Public mode hides Wi-Fi passwords until a guest verifies their room Stay PIN.
        </div>

        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl flex flex-col h-[500px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[80%] px-4 py-2.5 rounded-xl text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#123D32] text-[#FAF7F0]'
                      : 'bg-[#FAF7F0] dark:bg-neutral-900 border border-[#E7E3DB] dark:border-neutral-800'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
          </div>
          <form onSubmit={send} className="p-3 border-t border-[#E7E3DB] dark:border-neutral-800 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Try: What time is breakfast? Or: बिहानको खाजा कति बजे हुन्छ?"
              className="flex-1 px-3.5 py-2.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" /> {sending ? 'Thinking...' : 'Test'}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 2. KNOWLEDGE BASE VIEW =================

export const KnowledgeBaseView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [docs, setDocs] = useState<Array<{ id: string; title: string; category: string; content: string }>>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('policy');
  const [content, setContent] = useState('');

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/knowledge`);
    if (res.ok) setDocs((await res.json()).documents || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const addDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty || !title.trim() || !content.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/knowledge`, {
      method: 'POST',
      body: JSON.stringify({ title, category, content }),
    });
    if (res.ok) {
      setTitle('');
      setContent('');
      toast('Knowledge Base entry saved', 'success');
      load();
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setTitle(file.name.replace(/\.(txt|md)$/i, ''));
    setContent(text.slice(0, 4000));
    toast('Loaded text from document — review and save', 'info');
  };

  const removeDoc = async (id: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/knowledge/${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast('Entry deleted', 'info');
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'knowledgeBase')}>
      <div className="space-y-6">
        <form
          onSubmit={addDoc}
          className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-serif text-lg flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" /> Add Verified Hotel Fact
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Import .txt / .md
              <input type="file" accept=".txt,.md" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g., Airport Pickup Rates)"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
            >
              <option value="policy">Policy & Timings</option>
              <option value="dining">Dining & Breakfast</option>
              <option value="transport">Airport & Transport</option>
              <option value="local_guide">Local Attractions</option>
              <option value="wifi">Wi-Fi (Verified Guests Only)</option>
            </select>
          </div>
          <textarea
            required
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write factual hotel information..."
            className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
          />
          <button type="submit" className="px-5 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            Save to Tenant Knowledge Base
          </button>
        </form>

        <div className="grid md:grid-cols-2 gap-4">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-[#123D32] dark:text-[#D4B477]">
                    {doc.category}
                  </span>
                  <h3 className="font-medium text-sm">{doc.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => removeDoc(doc.id)}
                  className="text-neutral-400 hover:text-[#DC2626]"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-neutral-600 dark:text-neutral-400 whitespace-pre-wrap">{doc.content}</p>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 3. HOTEL WEBSITE BUILDER =================

export const HotelWebsiteBuilderView: React.FC = () => {
  const { activeProperty, refreshProperties, lang, toast } = useApp();
  const [description, setDescription] = useState('');
  const [checkInTime, setCheckInTime] = useState('14:00');
  const [checkOutTime, setCheckOutTime] = useState('12:00');
  const [websiteTheme, setWebsiteTheme] = useState('heritage');
  const [cancellationPolicy, setCancellationPolicy] = useState('');
  const [isPublished, setIsPublished] = useState(false);

  useEffect(() => {
    if (!activeProperty) return;
    apiFetch(`/api/properties/${activeProperty.id}/dashboard`)
      .then((r) => r.json())
      .then((d) => {
        const p = d.property;
        if (p) {
          setDescription(p.description || '');
          setCheckInTime(p.checkInTime || '14:00');
          setCheckOutTime(p.checkOutTime || '12:00');
          setWebsiteTheme(p.websiteTheme || 'heritage');
          setCancellationPolicy(p.cancellationPolicy || '');
          setIsPublished(Boolean(p.isPublished));
        }
      });
  }, [activeProperty]);

  const saveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ description, checkInTime, checkOutTime, websiteTheme, cancellationPolicy, isPublished }),
    });
    if (res.ok) {
      await refreshProperties();
      toast('Hotel website settings published', 'success');
    } else {
      toast('Manager or Owner role required', 'error');
    }
  };

  const publicUrl = activeProperty ? `${window.location.origin}/hotel/${activeProperty.slug}` : '';

  return (
    <DashboardLayout title={t(lang, 'hotelWebsite')}>
      <div className="max-w-3xl space-y-5">
        <div className="p-5 rounded-xl bg-[#123D32] text-[#FAF7F0] flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-[#D4B477] font-semibold uppercase tracking-wider">Direct 0% Commission Website</div>
            <div className="font-mono text-sm mt-1 break-all">{publicUrl}</div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(publicUrl);
                toast('Website link copied', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 text-xs font-medium"
            >
              <Copy className="w-3.5 h-3.5" /> Copy Link
            </button>
            {activeProperty && (
              <Link
                to={`/hotel/${activeProperty.slug}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold"
              >
                Open Live Site <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        </div>

        <form
          onSubmit={saveWebsite}
          className="p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-4"
        >
          <label className="flex items-center justify-between p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900">
            <span className="text-sm font-medium">Publish Hotel Website & Accept Direct Bookings</span>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-4 h-4 accent-[#123D32]"
            />
          </label>
          <div>
            <label className="block text-xs font-medium mb-1">Property Story</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Theme</label>
              <select
                value={websiteTheme}
                onChange={(e) => setWebsiteTheme(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-sm"
              >
                <option value="heritage">Himalayan Heritage</option>
                <option value="minimal">Modern Minimal</option>
                <option value="lodge">Boutique Lodge</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Check-in Time</label>
              <input
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Check-out Time</label>
              <input
                value={checkOutTime}
                onChange={(e) => setCheckOutTime(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Cancellation Policy</label>
            <input
              value={cancellationPolicy}
              onChange={(e) => setCancellationPolicy(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
            />
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            Save Website Changes
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
};

// ================= 4. ROOM QR CODE STUDIO =================

export const QrCodesView: React.FC = () => {
  const { activeProperty, refreshProperties, lang, toast } = useApp();
  const [rooms, setRooms] = useState<Array<{ id: string; roomNumber: string; floor: number; qrToken: string; qrActive: boolean }>>([]);
  const [qrMap, setQrMap] = useState<Record<string, string>>({});
  const [qrBaseUrl, setQrBaseUrl] = useState<string>(() => getPublicQrBaseUrl());
  const [scannerOpen, setScannerOpen] = useState(false);
  const [hotelPin, setHotelPin] = useState(activeProperty?.guestPortalPin || '2580');
  const [savingPin, setSavingPin] = useState(false);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const [rRes, dRes] = await Promise.all([
      apiFetch(`/api/properties/${activeProperty.id}/rooms`),
      apiFetch(`/api/properties/${activeProperty.id}/dashboard`),
    ]);
    if (rRes.ok) {
      setRooms((await rRes.json()).rooms || []);
    }
    if (dRes.ok) {
      const p = (await dRes.json()).property;
      if (p?.guestPortalPin) setHotelPin(p.guestPortalPin);
    }
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!activeProperty || rooms.length === 0) return;
    let cancelled = false;
    (async () => {
      const next: Record<string, string> = {};
      for (const r of rooms) {
        const url = buildRoomQrUrl(activeProperty.slug, r.qrToken, qrBaseUrl);
        next[r.id] = await generateHighContrastQrDataUrl(url);
      }
      if (!cancelled) setQrMap(next);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeProperty, rooms, qrBaseUrl]);

  const saveHotelPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty) return;
    const cleaned = hotelPin.trim();
    if (!/^[A-Za-z0-9]{4,12}$/.test(cleaned)) {
      toast('Room QR PIN must be 4 to 12 letters or digits (no spaces).', 'error');
      return;
    }
    setSavingPin(true);
    try {
      const res = await apiFetch(`/api/properties/${activeProperty.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ guestPortalPin: cleaned }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || 'Unable to update Room QR PIN', 'error');
        return;
      }
      setHotelPin(data.property.guestPortalPin);
      await refreshProperties();
      toast('Hotel Room QR PIN updated across all rooms. Previous guest PIN sessions revoked.', 'success');
    } finally {
      setSavingPin(false);
    }
  };

  const regenerateQr = async (roomId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/rooms/${roomId}`, {
      method: 'PATCH',
      body: JSON.stringify({ regenerateQr: true }),
    });
    if (res.ok) {
      toast('New secure Room QR token generated', 'success');
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'qrCodes')}>
      <div className="space-y-5">
        {/* Hotel-Wide Single Room QR PIN Control */}
        <form
          onSubmit={saveHotelPin}
          className="p-5 rounded-xl bg-[#123D32] text-[#FAF7F0] flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print"
        >
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-semibold text-[#D4B477]">
              <KeyRound className="w-4 h-4" /> Single Hotel-Wide Room QR PIN
            </div>
            <p className="text-xs text-[#FAF7F0]/80 leading-relaxed">
              This single PIN unlocks the Guest Room Portal across <strong>all {rooms.length} room QR codes</strong> at {activeProperty?.name}. Share it with checked-in guests at Reception, and change it anytime to instantly revoke older guest sessions.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <input
              value={hotelPin}
              onChange={(e) => setHotelPin(e.target.value)}
              placeholder="e.g., 2580"
              minLength={4}
              maxLength={12}
              required
              aria-label="Hotel Room QR PIN"
              className="w-36 px-3.5 py-2.5 rounded-lg bg-white/10 border border-white/20 text-center font-mono text-base font-bold tracking-widest text-[#FAF7F0] placeholder:text-white/40 focus:outline-none focus:border-[#D4B477]"
            />
            <button
              type="submit"
              disabled={savingPin}
              className="px-4 py-2.5 rounded-lg bg-[#D4B477] text-[#171717] text-xs font-semibold hover:bg-[#c9a563] disabled:opacity-60 whitespace-nowrap"
            >
              {savingPin ? 'Updating...' : 'Update PIN'}
            </button>
          </div>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <p className="text-xs text-neutral-500 max-w-xl">
            High-contrast black-on-white QR codes engineered for instant smartphone camera scanning. External phone cameras automatically target the public app URL so guests never hit a login wall.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#123D32] dark:border-[#D4B477] text-[#123D32] dark:text-[#D4B477] text-xs font-semibold hover:bg-[#123D32]/5"
            >
              <ScanLine className="w-4 h-4" /> Scan QR Code
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
            >
              <Printer className="w-4 h-4" /> Print Bulk Room QR Cards
            </button>
          </div>
        </div>

        {/* Editable Base URL Bar for Phone Scanning / Custom Domain */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex flex-wrap items-center gap-3 no-print">
          <div className="text-xs font-medium text-neutral-600 dark:text-neutral-300 shrink-0">
            QR Target Base URL
          </div>
          <input
            value={qrBaseUrl}
            onChange={(e) => setQrBaseUrl(e.target.value)}
            placeholder="https://your-hotel-domain.com"
            className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs font-mono"
          />
          <button
            type="button"
            onClick={() => setQrBaseUrl(getPublicQrBaseUrl())}
            className="px-3 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs hover:bg-[#FAF7F0] dark:hover:bg-neutral-800"
          >
            Public Share URL
          </button>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {rooms.map((r) => {
            const guestPath = activeProperty ? `/guest/${activeProperty.slug}/${r.qrToken}` : '/';
            const fullUrl = activeProperty ? buildRoomQrUrl(activeProperty.slug, r.qrToken, qrBaseUrl) : '';
            const png = qrMap[r.id];
            return (
              <div
                key={r.id}
                className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-center space-y-3 break-inside-avoid"
              >
                <div className="font-serif text-lg font-semibold text-[#123D32] dark:text-[#D4B477]">
                  {activeProperty?.name}
                </div>
                <div className="font-mono text-sm font-bold">ROOM {r.roomNumber}</div>
                <div className="bg-white p-2.5 rounded-xl inline-block border border-[#E7E3DB]">
                  {png ? (
                    <img src={png} alt={`Room ${r.roomNumber} QR`} className="w-48 h-48 mx-auto" />
                  ) : (
                    <QrCode className="w-24 h-24 mx-auto text-neutral-300" />
                  )}
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Welcome to our hotel. Scan for instant service. Powered by PAHUNO.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-2 no-print">
                  <Link
                    to={guestPath}
                    className="px-2.5 py-1.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-medium"
                  >
                    Open Portal
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(fullUrl);
                      toast(`Room ${r.roomNumber} QR link copied`, 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Link
                  </button>
                  {png && (
                    <a
                      href={png}
                      download={`pahuno-room-${r.roomNumber}-qr.png`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                    >
                      <Download className="w-3.5 h-3.5" /> PNG
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => regenerateQr(r.id)}
                    className="p-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700"
                    title="Regenerate QR Token"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <QrScannerModal open={scannerOpen} onClose={() => setScannerOpen(false)} />
    </DashboardLayout>
  );
};

// ================= 5. REVIEWS VIEW =================

export const ReviewsView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [reviews, setReviews] = useState<
    Array<{
      id: string;
      guestName: string;
      overallRating: number;
      comment: string;
      isPrivateComplaint: boolean;
      hotelResponse: string;
      createdAt: string;
    }>
  >([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reviews`);
    if (res.ok) setReviews((await res.json()).reviews || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const reply = async (reviewId: string) => {
    if (!activeProperty || !drafts[reviewId]?.trim()) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ hotelResponse: drafts[reviewId].trim() }),
    });
    if (res.ok) {
      toast('Hotel response published', 'success');
      setDrafts((p) => ({ ...p, [reviewId]: '' }));
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'reviews')}>
      <div className="space-y-4">
        {reviews.map((rev) => (
          <div
            key={rev.id}
            className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="font-medium text-sm">{rev.guestName}</span>
                {rev.isPrivateComplaint && (
                  <span className="ml-2 text-xs font-semibold text-[#DC2626]">Private Guest Complaint</span>
                )}
              </div>
              <div className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#D4B477]">
                <Star className="w-4 h-4 fill-[#D4B477]" /> {rev.overallRating}/5
              </div>
            </div>
            <p className="text-sm text-neutral-700 dark:text-neutral-300">{rev.comment}</p>
            {rev.hotelResponse && (
              <div className="p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 text-xs">
                <strong>Hotel Response:</strong> {rev.hotelResponse}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={drafts[rev.id] || ''}
                onChange={(e) => setDrafts((p) => ({ ...p, [rev.id]: e.target.value }))}
                placeholder="Write a warm, professional hotel response..."
                className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs"
              />
              <button
                type="button"
                onClick={() => reply(rev.id)}
                className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
              >
                Reply
              </button>
            </div>
          </div>
        ))}
        {reviews.length === 0 && (
          <div className="p-8 text-center rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-sm text-neutral-500">
            Verified guest reviews appear here after guests submit feedback from their Room QR Portal.
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

// ================= 6. NOTIFICATIONS VIEW =================

export const NotificationsView: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [notifs, setNotifs] = useState<Array<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }>>([]);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/dashboard`);
    if (res.ok) setNotifs((await res.json()).notifications || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    if (!activeProperty) return;
    await apiFetch(`/api/properties/${activeProperty.id}/notifications/read-all`, { method: 'PATCH' });
    toast('All notifications marked read', 'success');
    load();
  };

  return (
    <DashboardLayout title={t(lang, 'notifications')}>
      <div className="max-w-3xl space-y-4">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={markAllRead}
            className="px-3.5 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs font-medium"
          >
            Mark All Read
          </button>
        </div>
        <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
          {notifs.map((n) => (
            <div key={n.id} className={`p-4 flex items-start gap-3 ${n.isRead ? 'opacity-65' : ''}`}>
              <Bell className="w-4 h-4 text-[#123D32] dark:text-[#D4B477] mt-0.5 shrink-0" />
              <div className="text-sm">
                <div className="font-medium">{n.title}</div>
                <div className="text-xs text-neutral-500 mt-0.5">{n.message}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </DashboardLayout>
  );
};

// ================= 7. SETTINGS, TRANSPORT & INTEGRATIONS VIEW =================

export const SettingsView: React.FC = () => {
  const { activeProperty, refreshProperties, lang, toast } = useApp();
  const [wifiName, setWifiName] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [guestPortalPin, setGuestPortalPin] = useState('2580');
  const [contactPhone, setContactPhone] = useState('');
  const [transportRequests, setTransportRequests] = useState<
    Array<{ id: string; destination: string; pickupDate: string; pickupTime: string; status: string; quotedPriceNpr: number | null }>
  >([]);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    const [dRes, tRes] = await Promise.all([
      apiFetch(`/api/properties/${activeProperty.id}/dashboard`),
      apiFetch(`/api/properties/${activeProperty.id}/transport`),
    ]);
    if (dRes.ok) {
      const p = (await dRes.json()).property;
      if (p) {
        setWifiName(p.wifiName || '');
        setWifiPassword(p.wifiPassword || '');
        setGuestPortalPin(p.guestPortalPin || '2580');
        setContactPhone(p.contactPhone || '');
      }
    }
    if (tRes.ok) setTransportRequests((await tRes.json()).requests || []);
  }, [activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProperty) return;
    const cleanedPin = guestPortalPin.trim();
    if (!/^[A-Za-z0-9]{4,12}$/.test(cleanedPin)) {
      toast('Room QR PIN must be 4 to 12 letters or digits (no spaces).', 'error');
      return;
    }
    const res = await apiFetch(`/api/properties/${activeProperty.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ wifiName, wifiPassword, guestPortalPin: cleanedPin, contactPhone }),
    });
    const data = await res.json();
    if (res.ok) {
      await refreshProperties();
      toast('Property settings & Room QR PIN saved', 'success');
    } else {
      toast(data.error || 'Could not save settings', 'error');
    }
  };

  const confirmTransport = async (reqId: string) => {
    if (!activeProperty) return;
    const res = await apiFetch(`/api/properties/${activeProperty.id}/transport/requests/${reqId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'confirmed' }),
    });
    if (res.ok) {
      toast('Transport request confirmed', 'success');
      load();
    }
  };

  return (
    <DashboardLayout title={t(lang, 'settings')}>
      <div className="space-y-6 max-w-4xl">
        <form
          onSubmit={save}
          className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-4"
        >
          <div>
            <h2 className="font-serif text-lg">Front Desk, Room QR PIN & Verified Guest Wi-Fi</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Your hotel&apos;s single Room QR PIN works across all room QR codes and can be changed anytime.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Hotel Room QR PIN *</label>
              <input
                value={guestPortalPin}
                onChange={(e) => setGuestPortalPin(e.target.value)}
                minLength={4}
                maxLength={12}
                required
                placeholder="e.g., 2580"
                className="w-full px-3 py-2 rounded-lg border border-[#123D32] dark:border-[#D4B477] bg-transparent text-sm font-mono font-semibold tracking-wider"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Front Desk Phone</label>
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Guest Wi-Fi SSID</label>
              <input
                value={wifiName}
                onChange={(e) => setWifiName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Guest Wi-Fi Password</label>
              <input
                value={wifiPassword}
                onChange={(e) => setWifiPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm"
              />
            </div>
          </div>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
            Save Settings
          </button>
        </form>

        {/* Transport Desk */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
          <h2 className="font-serif text-lg flex items-center gap-2">
            <Car className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" /> Guest Transport & Airport Pickup Requests
          </h2>
          {transportRequests.length === 0 ? (
            <p className="text-xs text-neutral-500">No pending taxi or airport shuttle requests.</p>
          ) : (
            <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
              {transportRequests.map((tr) => (
                <div key={tr.id} className="py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium">{tr.destination}</div>
                    <div className="text-xs text-neutral-500">
                      {tr.pickupDate} at {tr.pickupTime} · {tr.quotedPriceNpr ? formatNpr(tr.quotedPriceNpr) : 'Quotation'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs capitalize text-neutral-500">{tr.status}</span>
                    {tr.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => confirmTransport(tr.id)}
                        className="px-3 py-1 rounded bg-[#123D32] text-[#FAF7F0] text-xs font-medium"
                      >
                        Confirm Driver
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Honest Integrations Matrix */}
        <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
          <h2 className="font-serif text-lg flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4B477]" /> Ecosystem Integrations Status
          </h2>
          <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-xs">
            {[
              { name: 'Cloud SQL PostgreSQL Database', status: 'Connected' },
              { name: 'PAHUNO AI Concierge & Translation (Gemini)', status: 'Connected' },
              { name: 'OpenStreetMap & Leaflet Discovery Maps', status: 'Connected' },
              { name: 'PWA Installable Web App', status: 'Connected' },
              { name: 'eSewa / Khalti / Fonepay Automated Gateway', status: 'Not configured (Direct reception/cash settlement active)' },
              { name: 'WhatsApp Business / SMS Gateways', status: 'Planned' },
              { name: 'OTA Channel Manager (Booking.com / Expedia)', status: 'Planned' },
            ].map((row) => (
              <div key={row.name} className="py-2.5 flex items-center justify-between gap-3">
                <span className="font-medium">{row.name}</span>
                <span className={row.status === 'Connected' ? 'text-[#238B57] font-semibold' : 'text-neutral-500'}>
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};
