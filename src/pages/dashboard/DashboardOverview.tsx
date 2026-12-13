import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BedDouble,
  ChefHat,
  ClipboardCheck,
  Download,
  MessageSquareText,
  QrCode,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DashboardLayout } from '../../components/DashboardLayout.tsx';
import { useApp } from '../../context/AppContext.tsx';
import { apiFetch } from '../../lib/firebase.ts';
import { formatNpr, t } from '../../lib/i18n.ts';

interface DashboardData {
  property: {
    id: string;
    name: string;
    slug: string;
    isDemo: boolean;
    verificationStatus: string;
    isPublished: boolean;
  };
  metrics: {
    totalRooms: number;
    availableRooms: number;
    occupiedRooms: number;
    outOfServiceRooms: number;
    occupancyPct: number;
    upcomingArrivals: number;
    upcomingDepartures: number;
    pendingReservations: number;
    activeGuestRequests: number;
    pendingHousekeeping: number;
    activeFoodOrders: number;
    openMaintenance: number;
    lowStockCount: number;
    monthlyRevenueNpr: number | null;
    monthlyExpensesNpr: number | null;
    estimatedNetNpr: number | null;
    adrNpr: number | null;
    revParNpr: number | null;
    guestSatisfaction: number | null;
    reviewCount: number;
    avgResponseMinutes: number | null;
    aiRequestsCount: number;
  };
  bookingSources: Array<{ source: string; count: number }>;
  recentReservations: Array<{
    id: string;
    reservationCode: string;
    guestName: string;
    checkInDate: string;
    checkOutDate: string;
    status: string;
    totalAmountNpr: number;
  }>;
  recentRequests: Array<{
    id: string;
    category: string;
    originalMessage: string;
    translatedMessage: string;
    status: string;
    priority: string;
    department: string;
  }>;
}

const CHART_COLORS = ['#123D32', '#D4B477', '#238B57', '#D97706', '#525252'];

export const DashboardOverview: React.FC = () => {
  const { activeProperty, lang, toast } = useApp();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!activeProperty) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/api/properties/${activeProperty.id}/dashboard`);
      if (res.ok) {
        setData(await res.json());
      }
    } catch {
      toast('Unable to load overview metrics', 'error');
    } finally {
      setLoading(false);
    }
  }, [activeProperty, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const exportCsv = () => {
    if (!data) return;
    const m = data.metrics;
    const rows = [
      ['Metric', 'Value'],
      ['Property', data.property.name],
      ['Total Rooms', m.totalRooms],
      ['Occupied Rooms', m.occupiedRooms],
      ['Occupancy %', `${m.occupancyPct}%`],
      ['ADR (NPR)', m.adrNpr ?? 'Restricted'],
      ['RevPAR (NPR)', m.revParNpr ?? 'Restricted'],
      ['Collected Revenue (NPR)', m.monthlyRevenueNpr ?? 'Restricted'],
      ['Recorded Expenses (NPR)', m.monthlyExpensesNpr ?? 'Restricted'],
      ['Active Guest Requests', m.activeGuestRequests],
      ['Active Kitchen Orders', m.activeFoodOrders],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pahuno-summary-${data.property.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const m = data?.metrics;

  const financeChartData = m
    ? [
        { name: 'Collected Revenue', amount: m.monthlyRevenueNpr || 0 },
        { name: 'Recorded Expenses', amount: m.monthlyExpensesNpr || 0 },
        { name: 'Net Cashflow', amount: Math.max(0, m.estimatedNetNpr || 0) },
      ]
    : [];

  return (
    <DashboardLayout title={t(lang, 'overview')}>
      {loading || !data || !m ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Header Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-neutral-500 dark:text-neutral-400">
                {data.property.name} · Verification: <span className="capitalize font-medium">{data.property.verificationStatus}</span> ·{' '}
                {data.property.isPublished ? 'Website Published' : 'Website Draft'}
              </div>
              <h2 className="font-serif text-2xl sm:text-3xl mt-0.5">Live Operations Summary</h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 bg-white dark:bg-[#181B1A] text-xs font-medium hover:bg-[#FAF7F0] dark:hover:bg-neutral-800"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <Link
                to="/dashboard/reservations"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold hover:bg-[#0D2E25]"
              >
                + New Reservation
              </Link>
            </div>
          </div>

          {/* Primary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{t(lang, 'occupancy')}</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums">{m.occupancyPct}%</div>
              <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                {m.occupiedRooms} occupied · {m.availableRooms} available · {m.totalRooms} total
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{t(lang, 'monthlyRevenue')}</div>
              <div className="mt-2 font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#123D32] dark:text-[#D4B477]">
                {m.monthlyRevenueNpr !== null ? formatNpr(m.monthlyRevenueNpr) : 'Restricted'}
              </div>
              <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                ADR {m.adrNpr !== null ? formatNpr(m.adrNpr) : '—'} · RevPAR {m.revParNpr !== null ? formatNpr(m.revParNpr) : '—'}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{t(lang, 'activeRequests')}</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums">{m.activeGuestRequests}</div>
              <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                {m.pendingHousekeeping} housekeeping · {m.activeFoodOrders} kitchen · {m.openMaintenance} maint.
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="text-xs text-neutral-500 dark:text-neutral-400">{t(lang, 'guestSatisfaction')}</div>
              <div className="mt-2 font-mono text-3xl font-semibold tabular-nums">
                {m.guestSatisfaction !== null ? `${m.guestSatisfaction}/5` : 'No reviews'}
              </div>
              <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 tabular-nums">
                {m.reviewCount} verified review(s) · {m.aiRequestsCount} AI chats
              </div>
            </div>
          </div>

          {/* Quick Operational Jump Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Arrivals', val: m.upcomingArrivals, to: '/dashboard/check-in-out', icon: ClipboardCheck },
              { label: 'Kitchen KDS', val: m.activeFoodOrders, to: '/dashboard/kitchen', icon: ChefHat },
              { label: 'Housekeeping', val: m.pendingHousekeeping, to: '/dashboard/housekeeping', icon: Sparkles },
              { label: 'Maintenance', val: m.openMaintenance, to: '/dashboard/maintenance', icon: Wrench },
              { label: 'Low Stock', val: m.lowStockCount, to: '/dashboard/inventory', icon: BedDouble },
              { label: 'Room QR Kit', val: m.totalRooms, to: '/dashboard/qr-codes', icon: QrCode },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className="p-3.5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 hover:border-[#123D32] dark:hover:border-[#D4B477] transition-colors flex items-center justify-between"
                >
                  <div>
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400">{item.label}</div>
                    <div className="font-mono text-xl font-semibold tabular-nums mt-0.5">{item.val}</div>
                  </div>
                  <Icon className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" />
                </Link>
              );
            })}
          </div>

          {/* Charts Row */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-serif text-lg">Financial Position (NPR)</h3>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Computed from verified payments & recorded operational expenses
                  </p>
                </div>
                <Link to="/dashboard/expenses" className="text-xs font-medium text-[#123D32] dark:text-[#D4B477] inline-flex items-center gap-1">
                  Ledger <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {m.monthlyRevenueNpr !== null ? (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={financeChartData}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val) => formatNpr(Number(val))} />
                      <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                        {financeChartData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 flex items-center justify-center text-sm text-neutral-500">
                  Financial charts are restricted to Hotel Owners, Managers, and Accountants.
                </div>
              )}
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <h3 className="font-serif text-lg">Booking Sources</h3>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4">Direct 0% commission vs walk-in & manual</p>
              {data.bookingSources.length > 0 ? (
                <>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.bookingSources}
                          dataKey="count"
                          nameKey="source"
                          cx="50%"
                          cy="50%"
                          innerRadius={42}
                          outerRadius={70}
                        >
                          {data.bookingSources.map((_, i) => (
                            <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="space-y-1.5 mt-2">
                    {data.bookingSources.map((item, i) => (
                      <div key={item.source} className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 capitalize">
                          <span
                            className="w-2.5 h-2.5 rounded-sm inline-block"
                            style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }}
                          />
                          {item.source.replace('_', ' ')}
                        </span>
                        <span className="font-mono tabular-nums font-medium">{item.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="h-44 flex items-center justify-center text-xs text-neutral-500">No reservations yet.</div>
              )}
            </div>
          </div>

          {/* Recent Activity Tables */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif text-lg">Recent Reservations</h3>
                <Link to="/dashboard/reservations" className="text-xs font-medium text-[#123D32] dark:text-[#D4B477]">
                  View all
                </Link>
              </div>
              <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
                {data.recentReservations.length === 0 ? (
                  <p className="py-6 text-sm text-neutral-500">No reservations recorded yet.</p>
                ) : (
                  data.recentReservations.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium truncate">{r.guestName}</div>
                        <div className="text-xs text-neutral-500 font-mono">
                          {r.reservationCode} · {r.checkInDate} → {r.checkOutDate}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xs font-semibold tabular-nums">{formatNpr(r.totalAmountNpr)}</div>
                        <div className="text-[11px] uppercase tracking-wide text-[#123D32] dark:text-[#D4B477] font-medium">
                          {r.status.replace('_', ' ')}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="p-5 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-serif text-lg flex items-center gap-2">
                  <MessageSquareText className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" /> Live Guest Requests
                </h3>
                <Link to="/dashboard/requests" className="text-xs font-medium text-[#123D32] dark:text-[#D4B477]">
                  Manage queue
                </Link>
              </div>
              <div className="divide-y divide-[#E7E3DB] dark:divide-neutral-800">
                {data.recentRequests.length === 0 ? (
                  <p className="py-6 text-sm text-neutral-500">All guest requests are cleared.</p>
                ) : (
                  data.recentRequests.map((req) => (
                    <div key={req.id} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold uppercase tracking-wide text-[#123D32] dark:text-[#D4B477]">
                          {req.category.replace('_', ' ')} · {req.department}
                        </span>
                        <span className="text-neutral-500 capitalize">{req.status.replace('_', ' ')}</span>
                      </div>
                      <p className="text-sm text-[#171717] dark:text-[#FAF7F0] line-clamp-2">
                        {req.translatedMessage || req.originalMessage}
                      </p>
                      {req.translatedMessage && (
                        <p className="text-xs text-neutral-500 italic line-clamp-1">Original: {req.originalMessage}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
};
