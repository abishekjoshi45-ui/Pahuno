import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Building2,
  CheckCircle2,
  Compass,
  HelpCircle,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { ASSETS } from '../lib/i18n.ts';

interface AdminOverviewData {
  metrics: {
    totalProperties: number;
    verifiedProperties: number;
    pendingVerifications: number;
    totalUsers: number;
    totalRooms: number;
    totalReservations: number;
    totalServiceRequests: number;
    totalFoodOrders: number;
    totalAiRequests: number;
    openSupportTickets: number;
  };
  properties: Array<{
    id: string;
    name: string;
    slug: string;
    district: string;
    country: string;
    verificationStatus: string;
    isPublished: boolean;
    isDemo: boolean;
  }>;
  users: Array<{ id: string; email: string; fullName: string; role: string; isActive: boolean }>;
  reviews: Array<{ id: string; guestName: string; overallRating: number; comment: string; status: string }>;
  travelListings: Array<{ id: string; title: string; location: string; priceNpr: number; isApproved: boolean }>;
  supportTickets: Array<{
    id: string;
    name: string;
    email: string;
    subject: string;
    message: string;
    status: string;
    adminResponse: string;
  }>;
  settings: Record<string, { enabled?: boolean; dailyLimitPerProperty?: number; maxChars?: number }>;
  auditLogs: Array<{ id: string; actorEmail: string; action: string; entityType: string; createdAt: string }>;
  systemHealth: Record<string, string | boolean>;
}

type AdminSection = 'overview' | 'properties' | 'users' | 'marketplace' | 'reviews' | 'support' | 'settings';

export const AdminPortalPage: React.FC<{ initialSection?: AdminSection }> = ({ initialSection = 'overview' }) => {
  const { user, toast } = useApp();
  const [section, setSection] = useState<AdminSection>(initialSection);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [error, setError] = useState('');
  const [aiEnabled, setAiEnabled] = useState(true);
  const [dailyLimit, setDailyLimit] = useState(250);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/overview');
    if (res.ok) {
      const d: AdminOverviewData = await res.json();
      setData(d);
      setError('');
      const aiCfg = d.settings?.ai_limits;
      if (aiCfg) {
        setAiEnabled(aiCfg.enabled !== false);
        setDailyLimit(Number(aiCfg.dailyLimitPerProperty || 250));
      }
    } else {
      const d = await res.json().catch(() => ({}));
      setError(d.error || 'Super Administrator access required.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  const verifyProperty = async (id: string, verificationStatus: 'verified' | 'rejected' | 'suspended') => {
    const res = await apiFetch(`/api/admin/properties/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    });
    if (res.ok) {
      toast(`Property marked ${verificationStatus}`, 'success');
      load();
    }
  };

  const toggleTravel = async (id: string, isApproved: boolean) => {
    const res = await apiFetch(`/api/admin/travel/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isApproved: !isApproved }),
    });
    if (res.ok) {
      toast('Travel listing moderation updated', 'success');
      load();
    }
  };

  const moderateReview = async (id: string, status: 'published' | 'hidden') => {
    const res = await apiFetch(`/api/admin/reviews/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(`Review ${status}`, 'success');
      load();
    }
  };

  const replyTicket = async (ticketId: string) => {
    const res = await apiFetch(`/api/admin/support/${ticketId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved', adminResponse: ticketReplies[ticketId] || 'Resolved by PAHUNO Team.' }),
    });
    if (res.ok) {
      toast('Support ticket resolved', 'success');
      load();
    }
  };

  const saveAiPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/settings/ai_limits', {
      method: 'PATCH',
      body: JSON.stringify({ value: { enabled: aiEnabled, dailyLimitPerProperty: Number(dailyLimit), maxChars: 1000 } }),
    });
    if (res.ok) {
      toast('Platform AI fair-usage policy & kill-switch saved', 'success');
      load();
    }
  };

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl p-8 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-[#123D32] dark:text-[#D4B477] mx-auto" />
          <h1 className="font-serif text-2xl">PAHUNO Super Admin Console</h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400">
            {error || 'This route is protected by server-side Super Administrator verification.'}
          </p>
          <p className="text-xs text-neutral-500">
            {user ? `Currently signed in as ${user.email} (${user.role}).` : 'Please sign in with the authorized Super Administrator account.'}
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/login" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
              Sign In
            </Link>
            <Link to="/" className="px-4 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs font-medium">
              Back Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0]">
      <header className="bg-[#171717] text-[#FAF7F0] border-b border-neutral-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={ASSETS.logo} alt="PAHUNO" className="h-9 w-9 rounded-lg object-cover" />
            <div>
              <div className="font-serif text-base font-semibold">PAHUNO Super Admin</div>
              <div className="text-[11px] text-[#D4B477]">Platform Governance & Verification</div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <Link to="/dashboard" className="text-white/75 hover:text-white">
              Hotel OS
            </Link>
            <Link to="/" className="text-white/75 hover:text-white">
              Public Site
            </Link>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-5 overflow-x-auto text-xs border-t border-neutral-800">
          {[
            { key: 'overview', label: 'Overview', icon: Activity },
            { key: 'properties', label: `Properties (${data.metrics.pendingVerifications} pending)`, icon: Building2 },
            { key: 'users', label: 'Users', icon: Users },
            { key: 'marketplace', label: 'Travel Marketplace', icon: Compass },
            { key: 'reviews', label: 'Reviews', icon: Star },
            { key: 'support', label: `Support (${data.metrics.openSupportTickets})`, icon: HelpCircle },
            { key: 'settings', label: 'AI Controls & Health', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key as AdminSection)}
                className={`py-3 inline-flex items-center gap-1.5 border-b-2 whitespace-nowrap ${
                  section === item.key
                    ? 'border-[#D4B477] text-[#D4B477] font-semibold'
                    : 'border-transparent text-neutral-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {section === 'overview' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[
                { label: 'Properties', val: data.metrics.totalProperties },
                { label: 'Verified Hotels', val: data.metrics.verifiedProperties },
                { label: 'Users', val: data.metrics.totalUsers },
                { label: 'Reservations', val: data.metrics.totalReservations },
                { label: 'AI Requests', val: data.metrics.totalAiRequests },
              ].map((m) => (
                <div
                  key={m.label}
                  className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800"
                >
                  <div className="text-xs text-neutral-500">{m.label}</div>
                  <div className="font-mono text-2xl font-semibold tabular-nums mt-1">{m.val}</div>
                </div>
              ))}
            </div>

            {/* Audit Log */}
            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
              <h2 className="font-serif text-lg">Recent Platform Audit Logs</h2>
              <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-xs">
                {data.auditLogs.slice(0, 12).map((log) => (
                  <div key={log.id} className="py-2 flex items-center justify-between gap-3">
                    <span>
                      <strong className="font-mono">{log.action}</strong> · {log.entityType} · by {log.actorEmail}
                    </span>
                    <span className="text-neutral-500 font-mono">{new Date(log.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {section === 'properties' && (
          <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
            {data.properties.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-medium">
                    {p.name} {p.isDemo && <span className="text-xs text-[#D97706]">(Isolated Demo)</span>}
                  </div>
                  <div className="text-xs text-neutral-500">
                    /hotel/{p.slug} · {p.district}, {p.country} · Status: <strong className="capitalize">{p.verificationStatus}</strong>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => verifyProperty(p.id, 'verified')}
                    className="px-3 py-1.5 rounded-lg bg-[#238B57] text-white text-xs font-semibold"
                  >
                    Approve Verified
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyProperty(p.id, 'rejected')}
                    className="px-3 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyProperty(p.id, 'suspended')}
                    className="px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-semibold"
                  >
                    Suspend
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'users' && (
          <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
            {data.users.map((u) => (
              <div key={u.id} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{u.fullName}</div>
                  <div className="text-xs text-neutral-500">{u.email}</div>
                </div>
                <span className="text-xs font-mono uppercase text-[#123D32] dark:text-[#D4B477]">{u.role}</span>
              </div>
            ))}
          </div>
        )}

        {section === 'marketplace' && (
          <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
            {data.travelListings.map((tr) => (
              <div key={tr.id} className="p-4 flex items-center justify-between text-sm">
                <div>
                  <div className="font-medium">{tr.title}</div>
                  <div className="text-xs text-neutral-500">
                    {tr.location} · NPR {tr.priceNpr.toLocaleString()}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleTravel(tr.id, tr.isApproved)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    tr.isApproved ? 'bg-[#238B57] text-white' : 'border border-[#E7E3DB] dark:border-neutral-700'
                  }`}
                >
                  {tr.isApproved ? 'Approved (Click to Hide)' : 'Approve Listing'}
                </button>
              </div>
            ))}
          </div>
        )}

        {section === 'reviews' && (
          <div className="bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 rounded-xl divide-y divide-[#E7E3DB] dark:divide-neutral-800">
            {data.reviews.map((rev) => (
              <div key={rev.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="max-w-2xl">
                  <div className="font-medium">
                    {rev.guestName} · {rev.overallRating}/5 ({rev.status})
                  </div>
                  <div className="text-xs text-neutral-500 mt-0.5">{rev.comment}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, 'published')}
                    className="px-3 py-1 rounded bg-[#123D32] text-[#FAF7F0] text-xs"
                  >
                    Publish
                  </button>
                  <button
                    type="button"
                    onClick={() => moderateReview(rev.id, 'hidden')}
                    className="px-3 py-1 rounded border border-[#E7E3DB] dark:border-neutral-700 text-xs"
                  >
                    Hide
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'support' && (
          <div className="space-y-4">
            {data.supportTickets.map((tk) => (
              <div
                key={tk.id}
                className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <strong>{tk.subject}</strong>
                  <span className="text-xs uppercase font-semibold text-[#123D32] dark:text-[#D4B477]">{tk.status}</span>
                </div>
                <div className="text-xs text-neutral-500">
                  From {tk.name} ({tk.email})
                </div>
                <p className="text-sm">{tk.message}</p>
                <div className="flex gap-2 pt-2">
                  <input
                    value={ticketReplies[tk.id] || ''}
                    onChange={(e) => setTicketReplies((p) => ({ ...p, [tk.id]: e.target.value }))}
                    placeholder="Write official response..."
                    className="flex-1 px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => replyTicket(tk.id)}
                    className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                  >
                    Reply & Resolve
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {section === 'settings' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form
              onSubmit={saveAiPolicy}
              className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-4"
            >
              <h2 className="font-serif text-lg flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4B477]" /> AI Fair-Usage Quotas & Kill-Switch
              </h2>
              <label className="flex items-center justify-between p-3 rounded-lg bg-[#FAF7F0] dark:bg-neutral-900 text-sm">
                <span>Global PAHUNO AI Enabled</span>
                <input
                  type="checkbox"
                  checked={aiEnabled}
                  onChange={(e) => setAiEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#123D32]"
                />
              </label>
              <div>
                <label className="block text-xs font-medium mb-1">Daily AI Requests per Property (Fair Usage)</label>
                <input
                  type="number"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-transparent text-sm font-mono"
                />
              </div>
              <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
                Save Governance Settings
              </button>
            </form>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3">
              <h2 className="font-serif text-lg flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#238B57]" /> System Configuration Checklist
              </h2>
              <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800 text-xs">
                {Object.entries(data.systemHealth).map(([key, val]) => (
                  <div key={key} className="py-2.5 flex items-center justify-between gap-3">
                    <span className="capitalize font-medium">{key.replace(/([A-Z])/g, ' $1')}</span>
                    <span className={val === true || String(val).includes('active') ? 'text-[#238B57] font-semibold' : 'text-neutral-500'}>
                      {val === true ? 'Connected' : val === false ? 'Not configured' : String(val)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
