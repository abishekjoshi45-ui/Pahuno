import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { ASSETS } from '../lib/i18n.ts';
import { PWAInstallButton } from './PWAInstall.tsx';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useApp();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { to: '/explore', label: 'Explore Stays' },
    { to: '/for-hotels', label: 'For Hotels' },
    { to: '/features', label: 'Features' },
    { to: '/about', label: 'About' },
    { to: '/help', label: 'Help Center' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F0] text-[#171717]">
      {/* Strict 3-Zone Top Bar Contract: Brand — 5 single-line nav links — 1 primary CTA */}
      <header className="sticky top-0 z-40 bg-[#FAF7F0]/95 backdrop-blur-md border-b border-[#E7E3DB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <img
              src={ASSETS.logo}
              alt="PAHUNO"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-md object-cover bg-[#123D32]"
            />
            <span className="font-serif text-xl font-semibold tracking-tight text-[#123D32]">
              PAHUNO
            </span>
          </Link>

          {/* Zone 2: 5 Concise Single-Line Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-neutral-700">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#123D32] ${
                  location.pathname === item.to ? 'text-[#123D32] underline underline-offset-8 decoration-[#D4B477] decoration-2' : ''
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="hidden lg:flex items-center gap-5 shrink-0">
            {user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium hover:bg-[#0E3027] transition-colors whitespace-nowrap shrink-0"
              >
                Open Dashboard
              </Link>
            ) : (
              <Link
                to="/register"
                className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium hover:bg-[#0E3027] transition-colors whitespace-nowrap shrink-0"
              >
                Register Your Hotel
              </Link>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden p-2.5 rounded-lg text-[#171717] hover:bg-[#E7E3DB]/60"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E7E3DB] bg-[#FAF7F0] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block py-2.5 text-sm font-medium text-neutral-800 hover:text-[#123D32]"
              >
                {item.label}
              </Link>
            ))}
            <div className="pt-3 border-t border-[#E7E3DB] flex flex-col gap-2">
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="block text-center py-2.5 rounded-lg border border-[#E7E3DB] text-sm font-medium text-[#123D32]"
              >
                {user ? 'Open PAHUNO OS' : 'Try Demo Dashboard'}
              </Link>
              <Link
                to={user ? '/onboarding' : '/register'}
                onClick={() => setMobileOpen(false)}
                className="block text-center py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-medium"
              >
                {user ? 'Add New Hotel' : 'Register Your Hotel — Free'}
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      {/* Editorial Quiet Footer */}
      <footer className="bg-[#123D32] text-[#FAF7F0] mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src={ASSETS.logo}
                  alt="PAHUNO"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-md object-cover bg-[#0E3027]"
                />
                <div>
                  <div className="font-serif text-xl font-semibold tracking-tight text-[#FAF7F0]">
                    PAHUNO · पाहुनो
                  </div>
                  <div className="text-xs text-[#D4B477]">Hospitality, Reimagined.</div>
                </div>
              </div>
              <p className="text-sm text-[#FAF7F0]/80 max-w-sm leading-relaxed">
                Born in Nepal, built for hospitality worldwide. One connected ecosystem uniting hotel operations, direct bookings, room QR guest portals, and multilingual AI concierge — free to launch with 0% booking commission.
              </p>
              <div className="pt-1">
                <PWAInstallButton compact />
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#D4B477] mb-3">Ecosystem</h4>
              <ul className="space-y-2.5 text-sm text-[#FAF7F0]/80">
                <li><Link to="/explore" className="hover:text-white transition-colors">PAHUNO Stay</Link></li>
                <li><Link to="/explore?tab=travel" className="hover:text-white transition-colors">PAHUNO Travel</Link></li>
                <li><Link to="/dashboard" className="hover:text-white transition-colors">PAHUNO OS (Demo)</Link></li>
                <li><Link to="/guest/himalayan-courtyard-demo/demo-room-101" className="hover:text-white transition-colors">PAHUNO Guest Portal</Link></li>
                <li><Link to="/scan" className="hover:text-white transition-colors">Scan Room QR Code</Link></li>
                <li><Link to="/dashboard/kitchen" className="hover:text-white transition-colors">PAHUNO Kitchen</Link></li>
                <li><Link to="/staff" className="hover:text-white transition-colors">PAHUNO Staff</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#D4B477] mb-3">Platform</h4>
              <ul className="space-y-2.5 text-sm text-[#FAF7F0]/80">
                <li><Link to="/for-hotels" className="hover:text-white transition-colors">For Hotels &amp; Resorts</Link></li>
                <li><Link to="/features" className="hover:text-white transition-colors">All Features</Link></li>
                <li><Link to="/onboarding" className="hover:text-white transition-colors">Hotel Onboarding</Link></li>
                <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
                <li><Link to="/admin" className="hover:text-white transition-colors">Super Admin Console</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-[#D4B477] mb-3">Support &amp; Legal</h4>
              <ul className="space-y-2.5 text-sm text-[#FAF7F0]/80">
                <li><Link to="/help" className="hover:text-white transition-colors">Help Center</Link></li>
                <li><Link to="/about" className="hover:text-white transition-colors">About PAHUNO</Link></li>
                <li><Link to="/privacy" className="hover:text-white transition-colors">Privacy Policy (Draft)</Link></li>
                <li><Link to="/terms" className="hover:text-white transition-colors">Terms of Service (Draft)</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#FAF7F0]/70">
            <p>&copy; {new Date().getFullYear()} PAHUNO (पाहुनो) Hospitality Technologies · Kathmandu, Nepal · Currency: NPR · Timezone: Asia/Kathmandu</p>
            <p>Core platform free at launch · Fair-usage limits apply to AI services</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
