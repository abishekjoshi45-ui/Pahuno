/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { OfflineIndicator } from './components/PWAInstall.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { ExploreStayPage } from './pages/ExploreStayPage.tsx';
import { HotelWebsitePage } from './pages/HotelWebsitePage.tsx';
import {
  AboutPage,
  DigitalCheckInPage,
  FeaturesPage,
  ForHotelsPage,
  HelpCenterPage,
  LegalDocPage,
  LoginPage,
  RegisterPage,
} from './pages/AuthAndInfoPages.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { DashboardOverview } from './pages/dashboard/DashboardOverview.tsx';
import {
  CalendarView,
  GuestRequestsView,
  GuestsAndCheckInView,
  HousekeepingView,
  MaintenanceView,
  ReservationsView,
  RoomsView,
} from './pages/dashboard/DashboardOperations.tsx';
import {
  BillingView,
  ExpensesView,
  InventoryView,
  KitchenDisplayView,
  ReportsView,
  RestaurantMenuView,
  StaffView,
} from './pages/dashboard/DashboardDiningAndBackoffice.tsx';
import {
  AiConciergePlaygroundView,
  HotelWebsiteBuilderView,
  KnowledgeBaseView,
  NotificationsView,
  QrCodesView,
  ReviewsView,
  SettingsView,
} from './pages/dashboard/DashboardDigitalAndAI.tsx';
import { GuestPortalPage } from './pages/GuestPortalPage.tsx';
import { StaffPortalPage } from './pages/StaffPortalPage.tsx';
import { AdminPortalPage } from './pages/AdminPortalPage.tsx';
import { ScanQrPage } from './pages/ScanQrPage.tsx';
import { ASSETS } from './lib/i18n.ts';

const NotFoundPage: React.FC = () => (
  <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] flex items-center justify-center p-6">
    <div className="max-w-md text-center space-y-4">
      <img src={ASSETS.logo} alt="PAHUNO" className="h-12 w-12 rounded-lg mx-auto" />
      <h1 className="font-serif text-3xl">Page Not Found</h1>
      <p className="text-sm text-neutral-600 dark:text-neutral-400">
        The route you requested could not be found on PAHUNO.
      </p>
      <div className="flex justify-center gap-3">
        <Link to="/" className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold">
          Go Home
        </Link>
        <Link to="/explore" className="px-4 py-2 rounded-lg border border-[#E7E3DB] dark:border-neutral-700 text-xs font-medium">
          Explore PAHUNO Stay
        </Link>
      </div>
    </div>
  </div>
);

const RequireRegisteredRoute: React.FC = () => {
  const { user, authLoading } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F0] dark:bg-[#111312] text-[#171717] dark:text-[#FAF7F0] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <img src={ASSETS.logo} alt="PAHUNO" className="h-10 w-10 rounded-lg mx-auto bg-[#123D32]" />
          <div className="text-sm text-neutral-500">Verifying your PAHUNO account...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/register" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
};

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <OfflineIndicator />
        <Routes>
          {/* Public Flagship & Marketing Routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExploreStayPage />} />
          <Route path="/stay" element={<ExploreStayPage />} />
          <Route path="/travel" element={<ExploreStayPage />} />
          <Route path="/for-hotels" element={<ForHotelsPage />} />
          <Route path="/features" element={<FeaturesPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/help" element={<HelpCenterPage />} />
          <Route path="/scan" element={<ScanQrPage />} />
          <Route path="/privacy" element={<LegalDocPage type="privacy" />} />
          <Route path="/terms" element={<LegalDocPage type="terms" />} />

          {/* Authentication & Digital Check-In */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/check-in/:code" element={<DigitalCheckInPage />} />

          {/* Automatic Direct Booking Hotel Websites */}
          <Route path="/hotel/:slug" element={<HotelWebsitePage />} />
          <Route path="/hotel/:slug/*" element={<HotelWebsitePage />} />

          {/* Protected PAHUNO OS, Onboarding & Staff Routes (Registered Users Only) */}
          <Route element={<RequireRegisteredRoute />}>
            <Route path="/onboarding" element={<OnboardingPage />} />

            {/* PAHUNO OS Hotel Management Dashboard */}
            <Route path="/dashboard" element={<DashboardOverview />} />
            <Route path="/dashboard/reservations" element={<ReservationsView />} />
            <Route path="/dashboard/calendar" element={<CalendarView />} />
            <Route path="/dashboard/rooms" element={<RoomsView />} />
            <Route path="/dashboard/guests" element={<GuestsAndCheckInView mode="guests" />} />
            <Route path="/dashboard/check-in-out" element={<GuestsAndCheckInView mode="checkin" />} />
            <Route path="/dashboard/requests" element={<GuestRequestsView />} />
            <Route path="/dashboard/housekeeping" element={<HousekeepingView />} />
            <Route path="/dashboard/maintenance" element={<MaintenanceView />} />
            <Route path="/dashboard/restaurant" element={<RestaurantMenuView />} />
            <Route path="/dashboard/kitchen" element={<KitchenDisplayView />} />
            <Route path="/dashboard/inventory" element={<InventoryView />} />
            <Route path="/dashboard/staff" element={<StaffView />} />
            <Route path="/dashboard/expenses" element={<ExpensesView />} />
            <Route path="/dashboard/billing" element={<BillingView />} />
            <Route path="/dashboard/reports" element={<ReportsView />} />
            <Route path="/dashboard/ai-concierge" element={<AiConciergePlaygroundView />} />
            <Route path="/dashboard/knowledge-base" element={<KnowledgeBaseView />} />
            <Route path="/dashboard/website" element={<HotelWebsiteBuilderView />} />
            <Route path="/dashboard/qr-codes" element={<QrCodesView />} />
            <Route path="/dashboard/reviews" element={<ReviewsView />} />
            <Route path="/dashboard/notifications" element={<NotificationsView />} />
            <Route path="/dashboard/settings" element={<SettingsView />} />

            {/* PAHUNO Staff Mobile Workspace */}
            <Route path="/staff" element={<StaffPortalPage initialTab="tasks" />} />
            <Route path="/staff/tasks" element={<StaffPortalPage initialTab="tasks" />} />
            <Route path="/staff/requests" element={<StaffPortalPage initialTab="requests" />} />
            <Route path="/staff/notifications" element={<StaffPortalPage initialTab="notifications" />} />
            <Route path="/staff/profile" element={<StaffPortalPage initialTab="profile" />} />
          </Route>

          {/* Mobile-First Room QR Guest Portal */}
          <Route path="/guest/:propertySlug/:roomToken" element={<GuestPortalPage initialTab="home" />} />
          <Route path="/guest/:propertySlug/:roomToken/services" element={<GuestPortalPage initialTab="services" />} />
          <Route path="/guest/:propertySlug/:roomToken/dining" element={<GuestPortalPage initialTab="dining" />} />
          <Route path="/guest/:propertySlug/:roomToken/assistant" element={<GuestPortalPage initialTab="assistant" />} />
          <Route path="/guest/:propertySlug/:roomToken/explore" element={<GuestPortalPage initialTab="explore" />} />
          <Route path="/guest/:propertySlug/:roomToken/requests" element={<GuestPortalPage initialTab="requests" />} />

          {/* PAHUNO Super Administrator Console */}
          <Route path="/admin" element={<AdminPortalPage initialSection="overview" />} />
          <Route path="/admin/properties" element={<AdminPortalPage initialSection="properties" />} />
          <Route path="/admin/verifications" element={<AdminPortalPage initialSection="properties" />} />
          <Route path="/admin/users" element={<AdminPortalPage initialSection="users" />} />
          <Route path="/admin/marketplace" element={<AdminPortalPage initialSection="marketplace" />} />
          <Route path="/admin/reviews" element={<AdminPortalPage initialSection="reviews" />} />
          <Route path="/admin/usage" element={<AdminPortalPage initialSection="settings" />} />
          <Route path="/admin/support" element={<AdminPortalPage initialSection="support" />} />
          <Route path="/admin/settings" element={<AdminPortalPage initialSection="settings" />} />

          {/* Fallback 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}
