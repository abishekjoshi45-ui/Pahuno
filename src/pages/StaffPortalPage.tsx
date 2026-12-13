import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bell,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  MessageSquareText,
  Sparkles,
  User,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { ASSETS } from '../lib/i18n.ts';

interface StaffWorkspaceData {
  property: { id: string; name: string } | null;
  requests: Array<{
    id: string;
    roomNumber: string;
    category: string;
    department: string;
    priority: string;
    originalMessage: string;
    translatedMessage: string;
    status: string;
  }>;
  housekeepingTasks: Array<{
    id: string;
    roomNumber: string;
    taskType: string;
    priority: string;
    notes: string;
    status: string;
  }>;
  activeOrders: Array<{
    id: string;
    orderCode: string;
    roomOrTableLabel: string;
    status: string;
  }>;
}

type StaffTab = 'tasks' | 'requests' | 'notifications' | 'profile';

export const StaffPortalPage: React.FC<{ initialTab?: StaffTab }> = ({ initialTab = 'tasks' }) => {
  const { user, activeProperty, toast } = useApp();
  const [tab, setTab] = useState<StaffTab>(initialTab);
  const [data, setData] = useState<StaffWorkspaceData | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setData(null);
      return;
    }
    const q = activeProperty ? `?propertyId=${activeProperty.id}` : '';
    const res = await apiFetch(`/api/staff/workspace${q}`);
    if (res.ok) setData(await res.json());
  }, [user, activeProperty]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const updateRequest = async (reqId: string, status: string) => {
    if (!data?.property) return;
    const res = await apiFetch(`/api/properties/${data.property.id}/requests/${reqId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(`Request updated to ${status.replace('_', ' ')}`, 'success');
      load();
    }
  };

  const updateHk = async (taskId: string, status: string) => {
    if (!data?.property) return;
    const res = await apiFetch(`/api/properties/${data.property.id}/housekeeping/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      toast(`Room cleaning marked ${status.replace('_', ' ')}`, 'success');
      load();
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] pb-20">
      <header className="bg-[#123D32] text-[#FAF7F0] sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img src={ASSETS.logo} alt="PAHUNO" className="h-9 w-9 rounded-lg object-cover bg-[#171717]" />
            <div>
              <div className="font-serif text-base font-semibold">PAHUNO Staff</div>
              <div className="text-[11px] text-[#D4B477]">
                {data?.property?.name || (user ? 'No property assigned yet' : 'Sign in required')}
              </div>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-xs font-medium hover:bg-white/20"
          >
            <LayoutDashboard className="w-3.5 h-3.5" /> Full OS
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">
        {!user ? (
          <div className="p-8 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-center space-y-4">
            <h1 className="font-serif text-2xl">Sign in to PAHUNO Staff</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
              Access your assigned property&apos;s housekeeping tasks, translated guest service requests, and live kitchen updates.
            </p>
            <Link
              to="/login"
              className="inline-block px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
            >
              Sign In
            </Link>
          </div>
        ) : data && !data.property ? (
          <div className="p-8 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-center space-y-4">
            <h1 className="font-serif text-2xl">No Property Assigned Yet</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-md mx-auto">
              Ask your hotel owner to invite your email under PAHUNO OS → Staff, or register your own hotel property.
            </p>
            <Link
              to="/onboarding"
              className="inline-block px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold"
            >
              Register a Hotel
            </Link>
          </div>
        ) : (
        <>
        {tab === 'tasks' && (
          <div className="space-y-4">
            <h1 className="font-serif text-2xl">Housekeeping & Floor Tasks</h1>
            {(data?.housekeepingTasks || []).length === 0 ? (
              <div className="p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-sm text-neutral-500">
                No pending housekeeping tasks right now.
              </div>
            ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {(data?.housekeepingTasks || []).map((tk) => (
                <div
                  key={tk.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-serif text-lg flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#123D32] dark:text-[#D4B477]" /> Room {tk.roomNumber}
                    </div>
                    <span className="text-xs uppercase font-semibold text-[#123D32] dark:text-[#D4B477]">
                      {tk.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    {tk.taskType} · {tk.notes || 'Standard room preparation'}
                  </p>
                  <div className="flex gap-2">
                    {tk.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => updateHk(tk.id, 'in_progress')}
                        className="flex-1 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                      >
                        Start Cleaning
                      </button>
                    )}
                    {tk.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => updateHk(tk.id, 'completed')}
                        className="flex-1 py-2 rounded-lg bg-[#238B57] text-white text-xs font-semibold"
                      >
                        Mark Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {tab === 'requests' && (
          <div className="space-y-4">
            <h1 className="font-serif text-2xl">Guest Service Requests</h1>
            {(data?.requests || []).length === 0 ? (
              <div className="p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-sm text-neutral-500">
                All guest service requests are cleared.
              </div>
            ) : (
            <div className="space-y-3">
              {(data?.requests || []).map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#123D32] dark:text-[#D4B477] uppercase">
                      Room {req.roomNumber} · {req.category.replace('_', ' ')} · {req.department}
                    </span>
                    <span className="capitalize">{req.status.replace('_', ' ')}</span>
                  </div>
                  <div className="text-sm font-medium">{req.translatedMessage || req.originalMessage}</div>
                  {req.translatedMessage && (
                    <div className="text-xs text-neutral-500 italic">Original: {req.originalMessage}</div>
                  )}
                  <div className="flex gap-2 pt-1">
                    {req.status === 'new' && (
                      <button
                        type="button"
                        onClick={() => updateRequest(req.id, 'accepted')}
                        className="px-3.5 py-1.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold"
                      >
                        Accept
                      </button>
                    )}
                    {req.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => updateRequest(req.id, 'completed')}
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[#238B57] text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {tab === 'notifications' && (
          <div className="space-y-4">
            <h1 className="font-serif text-2xl">Live Kitchen & Delivery Alerts</h1>
            {(data?.activeOrders || []).length === 0 ? (
              <div className="p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-sm text-neutral-500">
                No active kitchen orders right now.
              </div>
            ) : (
            <div className="space-y-3">
              {(data?.activeOrders || []).map((o) => (
                <div
                  key={o.id}
                  className="p-4 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <ChefHat className="w-5 h-5 text-[#D4B477]" />
                    <div>
                      <div className="font-medium text-sm">
                        {o.roomOrTableLabel} · {o.orderCode}
                      </div>
                      <div className="text-xs text-neutral-500 capitalize">Kitchen status: {o.status}</div>
                    </div>
                  </div>
                  <Link to="/dashboard/kitchen" className="text-xs font-semibold text-[#123D32] dark:text-[#D4B477]">
                    Open KDS
                  </Link>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {tab === 'profile' && (
          <div className="p-6 rounded-xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 space-y-2">
            <h1 className="font-serif text-xl">{user?.fullName || 'Hotel Staff'}</h1>
            <p className="text-xs text-neutral-500">{user?.email || 'Sign in with your invited hotel staff account'}</p>
            <p className="text-xs text-neutral-500 capitalize">Role: {(user?.role || 'staff').replace('_', ' ')}</p>
          </div>
        )}
        </>
        )}
      </main>

      <nav className="fixed bottom-0 inset-x-0 bg-white dark:bg-[#161918] border-t border-[#E7E3DB] dark:border-neutral-800 grid grid-cols-4 z-30 max-w-4xl mx-auto">
        {[
          { key: 'tasks', label: 'Tasks', icon: ClipboardList },
          { key: 'requests', label: 'Requests', icon: MessageSquareText },
          { key: 'notifications', label: 'Kitchen', icon: Bell },
          { key: 'profile', label: 'Profile', icon: User },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key as StaffTab)}
              className={`py-2.5 flex flex-col items-center gap-1 text-[11px] font-medium ${
                tab === item.key ? 'text-[#123D32] dark:text-[#D4B477]' : 'text-neutral-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
