import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Bookmark,
  Compass,
  Hotel,
  List,
  Map as MapIcon,
  MapPin,
  Scale,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { PublicLayout } from '../components/PublicLayout.tsx';
import { LeafletMap } from '../components/LeafletMap.tsx';
import { useApp } from '../context/AppContext.tsx';
import { apiFetch } from '../lib/firebase.ts';
import { ASSETS, formatNpr } from '../lib/i18n.ts';

interface StayProperty {
  id: string;
  slug: string;
  name: string;
  propertyType: string;
  description: string;
  district?: string;
  municipality?: string;
  country: string;
  latitude: number;
  longitude: number;
  coverImageUrl?: string;
  facilities: string[];
  breakfastIncluded: boolean;
  familyFriendly: boolean;
  petFriendly: boolean;
  verificationStatus: string;
  startingRateNpr: number;
  averageRating: number | null;
  reviewCount: number;
}

interface TravelListing {
  id: string;
  title: string;
  category: string;
  destination: string;
  duration: string;
  priceNpr: number;
  description: string;
  photoUrl?: string;
  providerName: string;
  requirements?: string;
  cancellationPolicy?: string;
  safetyInfo?: string;
}

interface ItineraryPlan {
  title?: string;
  disclaimer?: string;
  estimatedTotalNprRange?: string;
  days?: {
    day: number;
    theme: string;
    morning: string;
    afternoon: string;
    evening: string;
    foodSuggestion: string;
    estimatedCostNpr: string;
  }[];
}

export const ExploreStayPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { toast } = useApp();
  const activeTab = (searchParams.get('tab') as 'stay' | 'travel' | 'planner') || 'stay';

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [propertyType, setPropertyType] = useState('all');
  const [maxPrice, setMaxPrice] = useState('');
  const [breakfastOnly, setBreakfastOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'verified' | 'price_asc' | 'price_desc'>('verified');
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const [properties, setProperties] = useState<StayProperty[]>([]);
  const [loading, setLoading] = useState(true);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('pahuno_saved_stays') || '[]');
    } catch {
      return [];
    }
  });
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Travel state
  const [listings, setListings] = useState<TravelListing[]>([]);
  const [bookingListing, setBookingListing] = useState<TravelListing | null>(null);
  const [travelForm, setTravelForm] = useState({
    guestName: '',
    guestEmail: '',
    guestPhone: '',
    travelDate: new Date().toISOString().slice(0, 10),
    guestsCount: 2,
    notes: '',
  });
  const [submittingTravel, setSubmittingTravel] = useState(false);

  // AI Travel Planner state
  const [plannerForm, setPlannerForm] = useState({
    destination: 'Kathmandu Valley & Pokhara',
    days: 3,
    travelers: 2,
    budget: 'Moderate (NPR 8,000 - 15,000 / day)',
    interests: 'Heritage courtyards, Himalayan sunrise views, authentic Nepali food',
    pace: 'Balanced',
    transport: 'Private car & scenic walks',
  });
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [itinerary, setItinerary] = useState<ItineraryPlan | null>(null);
  const [plannerError, setPlannerError] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (propertyType !== 'all') params.set('type', propertyType);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (breakfastOnly) params.set('breakfast', 'true');

    fetch(`/api/public/properties?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => setProperties(d.properties || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [query, propertyType, maxPrice, breakfastOnly]);

  useEffect(() => {
    fetch('/api/public/travel')
      .then((r) => r.json())
      .then((d) => setListings(d.listings || []))
      .catch(() => {});
  }, []);

  const sortedProperties = useMemo(() => {
    const arr = [...properties];
    if (sortBy === 'price_asc') arr.sort((a, b) => a.startingRateNpr - b.startingRateNpr);
    if (sortBy === 'price_desc') arr.sort((a, b) => b.startingRateNpr - a.startingRateNpr);
    return arr;
  }, [properties, sortBy]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('pahuno_saved_stays', JSON.stringify(next));
      return next;
    });
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        toast('You can compare up to 3 properties at a time', 'info');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleBookExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingListing) return;
    setSubmittingTravel(true);
    try {
      const res = await fetch(`/api/public/travel/${bookingListing.id}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(travelForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Booking failed');
      toast(data.notice || 'Experience booking request submitted', 'success');
      setBookingListing(null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Unable to book experience', 'error');
    } finally {
      setSubmittingTravel(false);
    }
  };

  const handleGeneratePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneratingPlan(true);
    setPlannerError('');
    try {
      const res = await apiFetch('/api/ai/travel-planner', {
        method: 'POST',
        body: JSON.stringify(plannerForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate itinerary');
      setItinerary(data.itinerary);
      toast('Personalized itinerary generated & saved', 'success');
    } catch (err) {
      setPlannerError(err instanceof Error ? err.message : 'Unable to generate plan right now.');
    } finally {
      setGeneratingPlan(false);
    }
  };

  const comparedProps = properties.filter((p) => compareIds.includes(p.id));

  return (
    <PublicLayout>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Header & Segmented Module Switch */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E7E3DB]">
          <div>
            <div className="text-xs font-medium text-[#123D32] mb-1.5">
              Zero-Commission Marketplace · Verified Real Inventory Only
            </div>
            <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#171717]">
              {activeTab === 'stay'
                ? 'PAHUNO Stay — Discover Hotels & Stays'
                : activeTab === 'travel'
                  ? 'PAHUNO Travel — Local Tours & Experiences'
                  : 'PAHUNO AI Travel Planner'}
            </h1>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-white border border-[#E7E3DB] self-start">
            {[
              { id: 'stay', label: 'Stays', icon: Hotel },
              { id: 'travel', label: 'Experiences', icon: Compass },
              { id: 'planner', label: 'AI Travel Planner', icon: Sparkles },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSearchParams({ tab: item.id })}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === item.id
                    ? 'bg-[#123D32] text-[#FAF7F0]'
                    : 'text-neutral-600 hover:text-[#171717]'
                }`}
              >
                <item.icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: PAHUNO STAY */}
        {activeTab === 'stay' && (
          <div className="pt-8 space-y-6">
            {/* Search & Filters */}
            <div className="bg-white rounded-xl border border-[#E7E3DB] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-neutral-500 mb-1">Search destination or hotel</label>
                <div className="relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Kathmandu, Pokhara, boutique..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 focus:outline-none focus:border-[#123D32]"
                  />
                </div>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-neutral-500 mb-1">Property Type</label>
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50"
                >
                  <option value="all">All types</option>
                  <option value="hotel">Hotel</option>
                  <option value="boutique_hotel">Boutique Hotel</option>
                  <option value="resort">Resort</option>
                  <option value="homestay">Homestay</option>
                  <option value="guesthouse">Guesthouse</option>
                  <option value="lodge">Lodge</option>
                  <option value="villa">Villa</option>
                  <option value="hostel">Hostel</option>
                  <option value="apartment">Apartment</option>
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-neutral-500 mb-1">Max Nightly (NPR)</label>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50 tabular-nums"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-neutral-500 mb-1">Sort By</label>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'verified' | 'price_asc' | 'price_desc')}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] bg-[#FAF7F0]/50"
                >
                  <option value="verified">Relevance &amp; Verification</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                </select>
              </div>
              <div className="md:col-span-2 flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs text-neutral-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={breakfastOnly}
                    onChange={(e) => setBreakfastOnly(e.target.checked)}
                    className="rounded border-[#E7E3DB] accent-[#123D32]"
                  />
                  Breakfast
                </label>
                <div className="inline-flex rounded-lg border border-[#E7E3DB] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    className={`p-2 ${viewMode === 'list' ? 'bg-[#123D32] text-white' : 'bg-white text-neutral-600'}`}
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('map')}
                    aria-label="Map view"
                    className={`p-2 ${viewMode === 'map' ? 'bg-[#123D32] text-white' : 'bg-white text-neutral-600'}`}
                  >
                    <MapIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {viewMode === 'map' ? (
              <LeafletMap
                heightClass="h-[520px]"
                markers={sortedProperties.map((p) => ({
                  id: p.id,
                  lat: p.latitude || 27.7172,
                  lng: p.longitude || 85.324,
                  title: p.name,
                  subtitle: `${p.district || ''}, ${p.country}`,
                  priceLabel: p.startingRateNpr > 0 ? formatNpr(p.startingRateNpr) : p.name,
                  slug: p.slug,
                }))}
              />
            ) : loading ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-80 rounded-xl bg-[#E7E3DB]/60 animate-pulse" />
                ))}
              </div>
            ) : sortedProperties.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E7E3DB] p-12 text-center space-y-3">
                <h3 className="text-lg font-semibold text-[#171717]">No published properties match your filter</h3>
                <p className="text-sm text-neutral-600 max-w-md mx-auto">
                  PAHUNO Stay only displays genuine published properties. Clear your filters or be among the first hotels to list free with 0% commission.
                </p>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setPropertyType('all');
                      setMaxPrice('');
                      setBreakfastOnly(false);
                    }}
                    className="px-4 py-2 rounded-lg border border-[#E7E3DB] text-sm font-medium"
                  >
                    Reset Filters
                  </button>
                  <Link
                    to="/register"
                    className="px-4 py-2 rounded-lg bg-[#123D32] text-white text-sm font-medium"
                  >
                    Register Your Hotel
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sortedProperties.map((p) => {
                  const isSaved = savedIds.includes(p.id);
                  const isCompared = compareIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      className="bg-white rounded-xl overflow-hidden border border-[#E7E3DB] flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-52 bg-[#123D32]">
                          <img
                            src={p.coverImageUrl || ASSETS.heroCourtyard}
                            alt={p.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                          <div className="absolute top-3 right-3 flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleSave(p.id)}
                              aria-label="Save property"
                              className={`p-2 rounded-lg backdrop-blur-sm transition-colors ${
                                isSaved ? 'bg-[#D4B477] text-[#171717]' : 'bg-black/40 text-white hover:bg-black/60'
                              }`}
                            >
                              <Bookmark className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleCompare(p.id)}
                              aria-label="Compare property"
                              className={`p-2 rounded-lg backdrop-blur-sm transition-colors ${
                                isCompared ? 'bg-[#123D32] text-white' : 'bg-black/40 text-white hover:bg-black/60'
                              }`}
                            >
                              <Scale className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="absolute bottom-3 left-3 text-xs font-medium text-white">
                            {p.verificationStatus === 'verified' ? 'Verified Hotel' : 'Pending Verification'}
                          </div>
                        </div>

                        <div className="p-5 space-y-2.5">
                          <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                            <span className="capitalize">{p.propertyType.replace('_', ' ')}</span>
                            <span aria-hidden="true">·</span>
                            <span>{p.district || p.country}</span>
                            {p.averageRating && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#123D32] font-semibold tabular-nums">{p.averageRating}/5</span>
                              </>
                            )}
                          </div>
                          <h3 className="text-lg font-semibold text-[#171717]">{p.name}</h3>
                          <p className="text-sm text-neutral-600 line-clamp-2">{p.description}</p>
                        </div>
                      </div>

                      <div className="px-5 py-4 border-t border-[#E7E3DB] flex items-center justify-between">
                        <div>
                          <div className="text-sm font-semibold text-[#123D32] tabular-nums">
                            {p.startingRateNpr > 0 ? formatNpr(p.startingRateNpr) : 'Rates on page'}
                          </div>
                          <div className="text-[11px] text-neutral-500">per night · 0% platform fee</div>
                        </div>
                        <Link
                          to={`/hotel/${p.slug}`}
                          className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold hover:bg-[#0E3027] transition-colors whitespace-nowrap"
                        >
                          View &amp; Book
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Comparison Drawer */}
            {comparedProps.length > 0 && (
              <div className="bg-white rounded-xl border border-[#123D32]/30 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#123D32]">Property Comparison ({comparedProps.length}/3)</h3>
                  <button
                    type="button"
                    onClick={() => setCompareIds([])}
                    className="text-xs text-neutral-500 hover:text-neutral-900"
                  >
                    Clear comparison
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  {comparedProps.map((cp) => (
                    <div key={cp.id} className="p-3.5 rounded-lg bg-[#FAF7F0] border border-[#E7E3DB] space-y-1.5">
                      <div className="font-semibold text-sm text-[#171717]">{cp.name}</div>
                      <div className="text-neutral-600">{cp.district}, {cp.country}</div>
                      <div className="font-semibold text-[#123D32] tabular-nums">
                        {cp.startingRateNpr > 0 ? `${formatNpr(cp.startingRateNpr)} / night` : '—'}
                      </div>
                      <div className="text-neutral-600">
                        Breakfast: {cp.breakfastIncluded ? 'Included' : 'Optional'} · Family: {cp.familyFriendly ? 'Yes' : 'No'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PAHUNO TRAVEL EXPERIENCES */}
        {activeTab === 'travel' && (
          <div className="pt-8 space-y-6">
            <p className="text-sm text-neutral-600 max-w-2xl">
              Approved tours, cultural walks, and Himalayan treks published by local partners with 0% PAHUNO launch commission.
            </p>
            {listings.length === 0 ? (
              <div className="bg-white rounded-xl border border-[#E7E3DB] p-12 text-center space-y-3">
                <h3 className="text-lg font-semibold text-[#171717]">No local experiences published yet</h3>
                <p className="text-sm text-neutral-600 max-w-md mx-auto">
                  PAHUNO Travel lists only approved local tours, treks, and cultural walks. Register as a Travel Partner to publish experiences with 0% commission.
                </p>
                <div className="pt-2">
                  <Link
                    to="/register"
                    className="inline-block px-4 py-2 rounded-lg bg-[#123D32] text-white text-sm font-medium"
                  >
                    Register as a Travel Partner
                  </Link>
                </div>
              </div>
            ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {listings.map((item) => (
                <div key={item.id} className="bg-white rounded-xl overflow-hidden border border-[#E7E3DB] flex flex-col justify-between">
                  <div>
                    <div className="relative h-48 bg-[#123D32]">
                      <img
                        src={item.photoUrl || ASSETS.travelHimalaya}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-3 text-xs text-white font-medium">
                        {item.duration} · {item.category}
                      </div>
                    </div>
                    <div className="p-5 space-y-2">
                      <div className="text-xs text-neutral-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{item.destination}</span>
                      </div>
                      <h3 className="text-base font-semibold text-[#171717]">{item.title}</h3>
                      <p className="text-sm text-neutral-600 leading-relaxed">{item.description}</p>
                      <div className="text-xs text-neutral-500 pt-2">
                        Provider: <strong className="text-neutral-700">{item.providerName}</strong>
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-4 border-t border-[#E7E3DB] flex items-center justify-between">
                    <div className="text-sm font-semibold text-[#123D32] tabular-nums">
                      {formatNpr(item.priceNpr)} <span className="text-xs font-normal text-neutral-500">/ guest</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBookingListing(item)}
                      className="px-4 py-2 rounded-lg bg-[#123D32] text-[#FAF7F0] text-xs font-semibold hover:bg-[#0E3027]"
                    >
                      Request Booking
                    </button>
                  </div>
                </div>
              ))}
            </div>
            )}
          </div>
        )}

        {/* TAB 3: AI TRAVEL PLANNER */}
        {activeTab === 'planner' && (
          <div className="pt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleGeneratePlan}
              className="lg:col-span-5 bg-white rounded-xl border border-[#E7E3DB] p-6 space-y-4"
            >
              <div>
                <h2 className="text-lg font-semibold text-[#171717]">Generate Personalized Itinerary</h2>
                <p className="text-xs text-neutral-500 mt-1">
                  Powered by PAHUNO AI. Outputs are suggestions—always confirm availability directly with providers.
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Destination</label>
                <input
                  type="text"
                  required
                  value={plannerForm.destination}
                  onChange={(e) => setPlannerForm({ ...plannerForm, destination: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={plannerForm.days}
                    onChange={(e) => setPlannerForm({ ...plannerForm, days: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Travelers</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={plannerForm.travelers}
                    onChange={(e) => setPlannerForm({ ...plannerForm, travelers: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB] tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Budget Range</label>
                <input
                  type="text"
                  value={plannerForm.budget}
                  onChange={(e) => setPlannerForm({ ...plannerForm, budget: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-600 mb-1">Interests</label>
                <textarea
                  rows={2}
                  value={plannerForm.interests}
                  onChange={(e) => setPlannerForm({ ...plannerForm, interests: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Pace</label>
                  <select
                    value={plannerForm.pace}
                    onChange={(e) => setPlannerForm({ ...plannerForm, pace: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                  >
                    <option>Relaxed</option>
                    <option>Balanced</option>
                    <option>Active</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Transport</label>
                  <input
                    type="text"
                    value={plannerForm.transport}
                    onChange={(e) => setPlannerForm({ ...plannerForm, transport: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                  />
                </div>
              </div>
              {plannerError && <p className="text-xs text-[#DC2626]">{plannerError}</p>}
              <button
                type="submit"
                disabled={generatingPlan}
                className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
              >
                {generatingPlan ? 'Crafting your itinerary...' : 'Generate Travel Plan'}
              </button>
            </form>

            <div className="lg:col-span-7">
              {itinerary ? (
                <div className="bg-white rounded-xl border border-[#E7E3DB] p-6 space-y-5">
                  <div className="border-b border-[#E7E3DB] pb-4">
                    <div className="text-xs text-[#123D32] font-medium">Suggested Itinerary · Saved to PAHUNO</div>
                    <h3 className="font-serif text-2xl font-semibold text-[#171717] mt-1">{itinerary.title}</h3>
                    {itinerary.estimatedTotalNprRange && (
                      <div className="text-xs text-neutral-600 mt-1 tabular-nums">
                        Estimated range: <strong>{itinerary.estimatedTotalNprRange}</strong>
                      </div>
                    )}
                    {itinerary.disclaimer && (
                      <p className="text-xs text-[#D97706] mt-2">{itinerary.disclaimer}</p>
                    )}
                  </div>
                  <div className="space-y-5">
                    {(itinerary.days || []).map((day) => (
                      <div key={day.day} className="pb-4 border-b border-[#E7E3DB] last:border-b-0 space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="font-semibold text-[#123D32]">
                            Day {day.day}: {day.theme}
                          </h4>
                          <span className="text-xs text-neutral-500 tabular-nums">{day.estimatedCostNpr}</span>
                        </div>
                        <div className="text-sm text-neutral-700 space-y-1">
                          <p><strong>Morning:</strong> {day.morning}</p>
                          <p><strong>Afternoon:</strong> {day.afternoon}</p>
                          <p><strong>Evening:</strong> {day.evening}</p>
                          <p className="text-neutral-600"><strong>Dining suggestion:</strong> {day.foodSuggestion}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-[#E7E3DB] p-10 text-center space-y-3">
                  <img
                    src={ASSETS.travelHimalaya}
                    alt="Himalayan ridge trail"
                    referrerPolicy="no-referrer"
                    className="w-full h-56 object-cover rounded-lg mb-4"
                  />
                  <h3 className="text-lg font-semibold text-[#171717]">Plan your Nepal or global journey</h3>
                  <p className="text-sm text-neutral-600 max-w-md mx-auto">
                    Tell PAHUNO AI your destination, dates, budget, and pace to receive a day-by-day cultural and dining suggestion sheet.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Experience Booking Modal */}
      {bookingListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-[#E7E3DB] p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-[#171717]">{bookingListing.title}</h3>
                <p className="text-xs text-neutral-500">
                  {formatNpr(bookingListing.priceNpr)} / guest · Pending provider confirmation
                </p>
              </div>
              <button type="button" onClick={() => setBookingListing(null)} aria-label="Close">
                <X className="w-5 h-5 text-neutral-500" />
              </button>
            </div>
            <form onSubmit={handleBookExperience} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Full name"
                value={travelForm.guestName}
                onChange={(e) => setTravelForm({ ...travelForm, guestName: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
              />
              <input
                type="email"
                required
                placeholder="Email address"
                value={travelForm.guestEmail}
                onChange={(e) => setTravelForm({ ...travelForm, guestEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
              />
              <input
                type="tel"
                required
                placeholder="Phone / WhatsApp (+977...)"
                value={travelForm.guestPhone}
                onChange={(e) => setTravelForm({ ...travelForm, guestPhone: e.target.value })}
                className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={travelForm.travelDate}
                  onChange={(e) => setTravelForm({ ...travelForm, travelDate: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={travelForm.guestsCount}
                  onChange={(e) => setTravelForm({ ...travelForm, guestsCount: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-[#E7E3DB]"
                />
              </div>
              <div className="text-xs text-neutral-600 pt-1">
                Estimated total: <strong className="text-[#123D32] tabular-nums">{formatNpr(bookingListing.priceNpr * travelForm.guestsCount)}</strong> (0% PAHUNO fee)
              </div>
              <button
                type="submit"
                disabled={submittingTravel}
                className="w-full py-2.5 rounded-lg bg-[#123D32] text-[#FAF7F0] text-sm font-semibold hover:bg-[#0E3027] disabled:opacity-50"
              >
                {submittingTravel ? 'Submitting...' : 'Submit Booking Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </PublicLayout>
  );
};
