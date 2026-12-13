import React, { useState } from 'react';
import { Link, Navigate, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BedDouble,
  Bell,
  BookOpen,
  CalendarDays,
  ChefHat,
  ClipboardCheck,
  DollarSign,
  ExternalLink,
  Globe,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  Package,
  Plus,
  QrCode,
  Receipt,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  UserCheck,
  Users,
  UtensilsCrossed,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ASSETS, t } from '../lib/i18n.ts';
import { PWAInstallButton } from './PWAInstall.tsx';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children, title }) => {
  const { user, authLoading, theme, toggleTheme, lang, setLang, properties, activeProperty, setActivePropertyId, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-sm text-neutral-500">Loading your PAHUNO workspace...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/register" replace state={{ from: location.pathname }} />;
  }

  const navGroups = [
    {
      label: lang === 'ne' ? 'दैनिक सञ्चालन' : 'Operations',
      items: [
        { to: '/dashboard', label: t(lang, 'overview'), icon: LayoutDashboard, end: true },
        { to: '/dashboard/reservations', label: t(lang, 'reservations'), icon: ClipboardCheck },
        { to: '/dashboard/calendar', label: t(lang, 'calendar'), icon: CalendarDays },
        { to: '/dashboard/rooms', label: t(lang, 'rooms'), icon: BedDouble },
        { to: '/dashboard/guests', label: t(lang, 'guests'), icon: Users },
        { to: '/dashboard/check-in-out', label: t(lang, 'checkInOut'), icon: UserCheck },
      ],
    },
    {
      label: lang === 'ne' ? 'पाहुना र भान्सा' : 'Guest & Kitchen',
      items: [
        { to: '/dashboard/requests', label: t(lang, 'guestRequests'), icon: MessageSquareText },
        { to: '/dashboard/housekeeping', label: t(lang, 'housekeeping'), icon: Sparkles },
        { to: '/dashboard/restaurant', label: t(lang, 'restaurant'), icon: UtensilsCrossed },
        { to: '/dashboard/kitchen', label: t(lang, 'kitchen'), icon: ChefHat },
        { to: '/dashboard/maintenance', label: t(lang, 'maintenance'), icon: Wrench },
        { to: '/dashboard/inventory', label: t(lang, 'inventory'), icon: Package },
      ],
    },
    {
      label: lang === 'ne' ? 'वित्तीय र टोली' : 'Finance & Team',
      items: [
        { to: '/dashboard/billing', label: t(lang, 'billing'), icon: Receipt },
        { to: '/dashboard/expenses', label: t(lang, 'expenses'), icon: DollarSign },
        { to: '/dashboard/reports', label: t(lang, 'reports'), icon: BarChart3 },
        { to: '/dashboard/staff', label: t(lang, 'staff'), icon: Users },
      ],
    },
    {
      label: lang === 'ne' ? 'डिजिटल र एआई' : 'Digital & AI',
      items: [
        { to: '/dashboard/ai-concierge', label: t(lang, 'aiConcierge'), icon: Sparkles },
        { to: '/dashboard/knowledge-base', label: t(lang, 'knowledgeBase'), icon: BookOpen },
        { to: '/dashboard/website', label: t(lang, 'hotelWebsite'), icon: Globe },
        { to: '/dashboard/qr-codes', label: t(lang, 'qrCodes'), icon: QrCode },
        { to: '/dashboard/reviews', label: t(lang, 'reviews'), icon: Star },
        { to: '/dashboard/notifications', label: t(lang, 'notifications'), icon: Bell },
        { to: '/dashboard/settings', label: t(lang, 'settings'), icon: Settings },
        { to: '/help', label: t(lang, 'helpCenter'), icon: HelpCircle },
      ],
    },
  ];

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#123D32] text-[#FAF7F0]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link to="/" className="flex items-center gap-2.5">
          <img src={ASSETS.logo} alt="PAHUNO" className="h-9 w-9 rounded-lg object-cover bg-[#171717]" />
          <div>
            <div className="font-serif text-base font-semibold tracking-tight leading-none">PAHUNO OS</div>
            <div className="text-[11px] text-[#D4B477] mt-0.5">पाहुनो · Hotel Operating System</div>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Property Switcher */}
      <div className="p-3 border-b border-white/10 shrink-0">
        <label className="block text-[10px] uppercase tracking-wider text-white/60 mb-1">Active Property</label>
        <select
          value={activeProperty?.id || ''}
          onChange={(e) => setActivePropertyId(e.target.value)}
          disabled={properties.length === 0}
          className="w-full px-2.5 py-2 rounded-lg bg-white/10 border border-white/15 text-xs font-medium text-[#FAF7F0] focus:outline-none disabled:opacity-60"
        >
          {properties.length === 0 ? (
            <option value="" className="text-[#171717] bg-white">
              No property yet
            </option>
          ) : (
            properties.map((p) => (
              <option key={p.id} value={p.id} className="text-[#171717] bg-white">
                {p.name}
              </option>
            ))
          )}
        </select>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <Link to="/onboarding" className="inline-flex items-center gap-1 text-[#D4B477] hover:underline">
            <Plus className="w-3 h-3" /> Add Property
          </Link>
          {activeProperty && (
            <Link
              to={`/hotel/${activeProperty.slug}`}
              className="inline-flex items-center gap-1 text-white/75 hover:text-white"
            >
              Website <ExternalLink className="w-3 h-3" />
            </Link>
          )}
        </div>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            <div className="px-2.5 text-[10px] uppercase tracking-wider text-white/50 font-semibold mb-1.5">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[#D4B477] text-[#171717] font-semibold'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {/* Quick Ecosystem Switches */}
        <div className="pt-2 border-t border-white/10 space-y-1">
          <div className="px-2.5 text-[10px] uppercase tracking-wider text-white/50 font-semibold mb-1.5">
            Connected Apps
          </div>
          <Link
            to="/staff"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-white/80 hover:bg-white/10"
          >
            <Smartphone className="w-4 h-4 shrink-0" /> PAHUNO Staff Mobile App
          </Link>
          <Link
            to="/scan"
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-white/80 hover:bg-white/10"
          >
            <QrCode className="w-4 h-4 shrink-0" /> Scan Room QR Code
          </Link>
          {user?.role === 'super_admin' && (
            <Link
              to="/admin"
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#D4B477] hover:bg-white/10"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" /> Super Admin Console
            </Link>
          )}
        </div>
      </nav>

      {/* Footer User */}
      <div className="p-3 border-t border-white/10 text-xs shrink-0 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-medium truncate">{user ? user.fullName : 'Hotel Team Access'}</div>
          <div className="text-[11px] text-white/60 truncate">{user ? user.email : 'Sign in to manage your property'}</div>
        </div>
        {user ? (
          <button
            type="button"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        ) : (
          <Link to="/login" className="px-2.5 py-1 rounded bg-[#D4B477] text-[#171717] font-semibold text-[11px]">
            Sign In
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{SidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="h-16 bg-white/95 dark:bg-[#161918]/95 backdrop-blur border-b border-[#E7E3DB] dark:border-neutral-800 sticky top-0 z-20 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-serif text-lg sm:text-xl font-semibold truncate">
                {title || activeProperty?.name || 'PAHUNO OS'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ne' : 'en')}
              className="px-2.5 py-1.5 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs font-medium hover:bg-[#FAF7F0] dark:hover:bg-neutral-800"
              title="Switch English / नेपाली"
            >
              {lang === 'en' ? 'नेपाली' : 'English'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 hover:bg-[#FAF7F0] dark:hover:bg-neutral-800"
              aria-label="Toggle Light/Dark theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-[#D4B477]" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {authLoading ? (
            <div className="p-12 text-center text-sm text-neutral-500">Loading your PAHUNO workspace...</div>
          ) : !user ? (
            <div className="max-w-lg mx-auto mt-10 p-8 rounded-2xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-center space-y-4">
              <img src={ASSETS.logo} alt="PAHUNO" className="w-12 h-12 rounded-xl object-cover mx-auto bg-[#123D32]" />
              <h2 className="font-serif text-2xl">Sign in to PAHUNO OS</h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Sign in with your hotel owner or staff account to manage rooms, reservations, room QR codes, kitchen orders, and guest services.
              </p>
              <div className="flex flex-col sm:flex-row justify-center gap-3 pt-2">
                <Link
                  to="/login"
                  className="px-5 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0D2E25]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-5 py-2.5 rounded-lg border border-[#123D32] dark:border-[#D4B477] text-[#123D32] dark:text-[#D4B477] text-sm font-semibold"
                >
                  Register Your Hotel Free
                </Link>
              </div>
            </div>
          ) : !activeProperty ? (
            <div className="max-w-lg mx-auto mt-10 p-8 rounded-2xl bg-white dark:bg-[#181B1A] border border-[#E7E3DB] dark:border-neutral-800 text-center space-y-4">
              <img src={ASSETS.logo} alt="PAHUNO" className="w-12 h-12 rounded-xl object-cover mx-auto bg-[#123D32]" />
              <h2 className="font-serif text-2xl">Create Your First Property</h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400">
                Launch your hotel in minutes — generate your direct booking website, room QR codes with your custom hotel PIN, kitchen display, and AI concierge.
              </p>
              <div className="pt-2">
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0D2E25]"
                >
                  <Plus className="w-4 h-4" /> Start Hotel Setup
                </Link>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
};
