import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, QrCode, ShieldCheck, LocateFixed, Navigation, X } from 'lucide-react';
import { eventsApi } from '../../api/events.api';
import {
  HERO_IMAGE,
  CATEGORY_HORIZON_IMAGE,
  SHOWCASE_CROWD_IMAGE,
  FALLBACK_EVENT_IMAGE,
  CATEGORIES
} from '../../mocks/eventImages';
import { FEATURED_HUB_CITIES, extractEventLatLng, haversineDistanceKm } from '../../utils/geo';
import { useUserLocation } from '../../context/LocationContext';
import EventCard from '../../components/customer/EventCard';
import CategoryCard from '../../components/customer/CategoryCard';
import SearchFilterBar from '../../components/customer/SearchFilterBar';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Button from '../../components/ui/Button';
import { useTheme } from '../../context/ThemeContext';
import useScrollReveal from '../../hooks/useScrollReveal';

// Demo showcase matches the featured festival/concert/comedy cards when DB has fewer than 3 events
const DEMO_EVENTS = [
  {
    _id: 'demo-sunburn-festival',
    isDemo: true,
    categoryLabel: 'Festival',
    title: 'Sunburn Music Festival',
    venue: 'Pune',
    coordinates: { lat: 18.5204, lng: 73.8567 },
    startsAt: new Date(Date.now() + 86400000 * 18).toISOString(),
    status: 'published',
    ticketTypes: [{ name: 'Festival Pass', price: 299900, isActive: true }]
  },
  {
    _id: 'demo-diljit-tour',
    isDemo: true,
    categoryLabel: 'Concert',
    title: 'Diljit Dosanjh India Tour',
    venue: 'Mumbai',
    coordinates: { lat: 19.0654, lng: 72.8677 },
    startsAt: new Date(Date.now() + 86400000 * 6).toISOString(),
    status: 'published',
    ticketTypes: [{ name: 'Silver', price: 349900, isActive: true }]
  },
  {
    _id: 'demo-standup-bengaluru',
    isDemo: true,
    categoryLabel: 'Comedy',
    title: 'Midnight Comedy Live',
    venue: 'Bengaluru',
    coordinates: { lat: 12.9784, lng: 77.6408 },
    startsAt: new Date(Date.now() + 86400000 * 13).toISOString(),
    status: 'published',
    ticketTypes: [{ name: 'Standard', price: 89900, isActive: true }]
  }
];

export default function Home() {
  const navigate = useNavigate();
  const { isDark } = useTheme();
  const {
    userLocation,
    locating,
    locationError,
    requestBrowserLocation,
    selectCityLocation,
    clearLocation
  } = useUserLocation();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [nearbyEvents, setNearbyEvents] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [hasDemoFallback, setHasDemoFallback] = useState(false);
  const [heroImgSrc, setHeroImgSrc] = useState(HERO_IMAGE);

  // Scroll-reveal for sections below the fold
  useScrollReveal({ threshold: 0.05, rootMargin: '0px 0px -20px 0px' });

  useEffect(() => {
    async function loadEvents() {
      try {
        setLoading(true);
        const res = await eventsApi.getPublicEvents({ limit: 6 });
        const list = res.data?.events || [];

        if (list.length >= 3) {
          setEvents(list.slice(0, 3));
          setHasDemoFallback(false);
        } else if (list.length > 0) {
          setEvents([...list, ...DEMO_EVENTS.slice(0, 3 - list.length)]);
          setHasDemoFallback(true);
        } else {
          setEvents(DEMO_EVENTS);
          setHasDemoFallback(true);
        }
      } catch {
        setEvents(DEMO_EVENTS);
        setHasDemoFallback(true);
      } finally {
        setLoading(false);
      }
    }

    loadEvents();
  }, []);

  useEffect(() => {
    if (!userLocation) {
      setNearbyEvents([]);
      return;
    }

    let cancelled = false;
    async function loadNearby() {
      try {
        setNearbyLoading(true);
        const res = await eventsApi.getPublicEvents({
          lat: userLocation.lat,
          lng: userLocation.lng,
          sort: 'nearest',
          limit: 3
        });
        const list = res.data?.events || [];
        if (!cancelled) {
          if (list.length > 0) {
            setNearbyEvents(list);
          } else {
            const rankedDemo = DEMO_EVENTS.map((ev) => {
              const coords = extractEventLatLng(ev);
              return {
                ...ev,
                distanceKm: coords
                  ? haversineDistanceKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng)
                  : null
              };
            }).sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
            setNearbyEvents(rankedDemo);
          }
        }
      } catch {
        if (!cancelled) {
          const rankedDemo = DEMO_EVENTS.map((ev) => {
            const coords = extractEventLatLng(ev);
            return {
              ...ev,
              distanceKm: coords
                ? haversineDistanceKm(userLocation.lat, userLocation.lng, coords.lat, coords.lng)
                : null
            };
          }).sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
          setNearbyEvents(rankedDemo);
        }
      } finally {
        if (!cancelled) setNearbyLoading(false);
      }
    }

    loadNearby();
    return () => {
      cancelled = true;
    };
  }, [userLocation?.lat, userLocation?.lng]);

  const handleSearch = ({ search, location, nearby, date, category }) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (nearby) {
      params.set('nearby', '1');
      params.set('sort', 'nearest');
    } else if (location) {
      params.set('location', location);
    }
    if (date) params.set('date', date);
    if (category) params.set('category', category);
    const qs = params.toString();
    navigate(qs ? `/events?${qs}` : '/events');
  };

  const featuredCards = events.length >= 3 ? events.slice(0, 3) : DEMO_EVENTS;
  const closestDistanceKm = nearbyEvents.find((e) => e.distanceKm !== null && e.distanceKm !== undefined)?.distanceKm;
  const hasLocalMatchWithin100Km = closestDistanceKm !== undefined && closestDistanceKm <= 100;

  return (
    <div className={`bg-transparent relative overflow-hidden ${isDark ? 'text-[#F4F1EA]' : 'text-[#0F172A]'}`}>
      {/* =====================
           1. HERO — Lighting-effect stage backdrop, gradient headline, glass search
           ===================== */}
      <section className="relative pt-20 sm:pt-28 pb-24 overflow-hidden">
        {/* Ambient lighting orbs behind hero content */}
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <div
            className="glow-orb glow-orb--primary"
            style={{ top: '-10%', left: '-8%' }}
          />
          <div
            className="glow-orb glow-orb--secondary"
            style={{ top: '60%', right: '-10%' }}
          />
          <div
            className="glow-orb glow-orb--tertiary"
            style={{ top: '20%', left: '45%' }}
          />
        </div>

        {isDark ? (
          <div
            className="absolute inset-x-0 top-0 h-[820px] z-0 pointer-events-none overflow-hidden"
            style={{
              WebkitMaskImage: 'linear-gradient(to bottom, black 32%, rgba(0, 0, 0, 0.56) 68%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, black 32%, rgba(0, 0, 0, 0.56) 68%, transparent 100%)'
            }}
          >
            <img
              src={heroImgSrc}
              alt="Concert stage lasers and illuminated arena silhouettes"
              onError={() => {
                if (heroImgSrc !== FALLBACK_EVENT_IMAGE) {
                  setHeroImgSrc(FALLBACK_EVENT_IMAGE);
                }
              }}
              className="w-full h-full object-cover object-center animate-hero-zoom opacity-90 contrast-[1.08] saturate-[1.15]"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#06080E]/55 via-[#06080E]/30 to-[#06080E]/65" />
          </div>
        ) : (
          <div
            className="absolute inset-x-0 top-0 h-[720px] z-0 pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 65% 45% at 50% 0%, rgba(217, 56, 30, 0.07), transparent 72%), linear-gradient(to bottom, #ffffff 0%, #f8fafc 100%)'
            }}
          />
        )}

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center">
          {/* Customer-focused stage eyebrow */}
          <div
            className={`animate-fade-up inline-flex items-center justify-center gap-2 px-3.5 py-1 rounded-full border backdrop-blur-md font-mono text-[11px] uppercase tracking-[0.18em] whitespace-nowrap ${
              isDark
                ? 'bg-white/[0.06] border-white/15 text-[#7DD3FC] shadow-[0_0_20px_rgba(56,189,248,0.12)]'
                : 'bg-white border-slate-200 text-slate-700 shadow-sm'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0" aria-hidden="true" />
            <span>[ Live Shows • Comedy • QR Pass ]</span>
          </div>

          {/* Towering condensed + editorial italic headline */}
          <h1 className="animate-fade-up-delay-1 mt-4 w-full text-center text-[2.45rem] sm:text-6xl lg:text-[4.75rem] leading-none">
            <span
              className={`block font-display uppercase font-bold tracking-tight leading-[0.94] ${
                isDark ? 'text-white drop-shadow-[0_6px_30px_rgba(0,0,0,0.85)]' : 'text-[#0F172A]'
              }`}
            >
              Unforgettable Live
            </span>
            <span
              className={`block font-serif italic font-normal text-[2.15rem] sm:text-5xl lg:text-[4.25rem] leading-[1.0] mt-1 text-gradient-stage ${
                isDark ? 'drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]' : ''
              }`}
            >
              Nights, Reserved.
            </span>
          </h1>

          <p
            className={`animate-fade-up-delay-2 mt-3 text-base sm:text-lg text-center max-w-2xl leading-relaxed ${
              isDark ? 'text-slate-200' : 'text-slate-600'
            }`}
          >
            Discover concerts, festivals, sports, and theater events near you. Book tickets in seconds.
          </p>

          {/* Primary CTA + My Tickets */}
          <div className="animate-fade-up-delay-2 mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/events">
              <Button
                variant="primary"
                size="lg"
                className="px-8 py-3 text-sm font-semibold"
              >
                <span>Explore Events</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>

            <Link
              to="/my-tickets"
              className={`px-6 py-3 rounded-xl border text-sm font-semibold transition-all active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] ${
                isDark
                  ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/20 hover:border-white/35 text-white'
                  : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-900 shadow-sm'
              }`}
            >
              My Tickets
            </Link>
          </div>

          {/* Compact Integrated Search Strip */}
          <div className="animate-fade-up-delay-2 w-full max-w-4xl mt-10">
            <SearchFilterBar onSearch={handleSearch} variant="dark-glass" />
          </div>

          {/* 3-Column Featured Shows Bento Cards inside Hero Fold */}
          <div className="w-full mt-12 space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <h2
                  className={`font-mono text-xs uppercase tracking-[0.18em] font-semibold whitespace-nowrap ${
                    isDark ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  Featured Shows
                </h2>
                {hasDemoFallback && !loading && (
                  <span
                    className={`font-mono text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
                      isDark
                        ? 'text-[#FDBA74] bg-[#FB923C]/10 border-[#FB923C]/25'
                        : 'text-[#C2410C] bg-[#FFEDD5] border-[#C2410C]/15'
                    }`}
                  >
                    Sample Lineup
                  </span>
                )}
              </div>

              <Link
                to="/events"
                className={`group inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-wider transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                  isDark ? 'text-slate-300 hover:text-white' : 'text-slate-600 hover:text-slate-950'
                }`}
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#FF4D2D] transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-16">
                <LoadingSpinner theme={isDark ? 'dark' : 'light'} text="Loading featured events..." />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {featuredCards.map((event) => (
                  <EventCard
                    key={event._id || event.id}
                    event={event}
                    variant="bento-open"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================
           1B. NEARBY EVENTS — Live distance discovery via GPS or city hub
           ===================== */}
      <section id="nearby" className="relative z-10 pb-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  className={`font-display uppercase tracking-tight text-3xl sm:text-4xl font-bold ${
                    isDark ? 'text-white' : 'text-[#0F172A]'
                  }`}
                >
                  Events Near You
                </h2>
                {userLocation && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-mono text-[11px] font-semibold border ${
                      isDark
                        ? 'bg-[#38BDF8]/15 border-[#38BDF8]/30 text-[#7DD3FC]'
                        : 'bg-sky-50 border-sky-200 text-[#0369A1]'
                    }`}
                  >
                    <Navigation className="w-3 h-3" />
                    <span>{userLocation.label}</span>
                    {userLocation.source === 'gps' && <span className="opacity-75">• GPS</span>}
                  </span>
                )}
              </div>
              <p className={`text-xs sm:text-sm max-w-2xl ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {!userLocation
                  ? 'Share your location or tap a city below to discover upcoming shows ranked by distance.'
                  : hasLocalMatchWithin100Km
                  ? `Showing the closest upcoming live shows near ${userLocation.label}.`
                  : `Ranked closest from ${userLocation.label} — no shows within 100 km, or tap a city hub to preview local venues.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={userLocation?.source === 'gps' ? 'sky' : 'outline'}
                size="sm"
                loading={locating}
                onClick={() => requestBrowserLocation()}
                className="rounded-full"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>{userLocation?.source === 'gps' ? 'Refresh GPS' : 'Use My Location'}</span>
              </Button>

              {userLocation && (
                <>
                  <Link
                    to="/events?nearby=1&sort=nearest"
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all active:scale-95 ${
                      isDark
                        ? 'bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/15'
                        : 'bg-white hover:bg-slate-50 text-slate-900 border border-slate-200 shadow-sm'
                    }`}
                  >
                    <span>Explore All Nearby</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[#FF4D2D]" />
                  </Link>
                  <button
                    type="button"
                    onClick={clearLocation}
                    title="Clear saved location"
                    aria-label="Clear saved location"
                    className={`p-1.5 rounded-full border transition-colors cursor-pointer ${
                      isDark
                        ? 'border-white/15 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick Hub Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`font-mono text-[11px] uppercase tracking-wider mr-1 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Quick Cities:
            </span>
            {FEATURED_HUB_CITIES.map((city) => {
              const isSelected = userLocation?.cityName === city;
              return (
                <button
                  key={city}
                  type="button"
                  onClick={() => selectCityLocation(city)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-all active:scale-95 cursor-pointer ${
                    isSelected
                      ? 'bg-[#D9381E] border-[#D9381E] text-white shadow-sm'
                      : isDark
                      ? 'bg-white/[0.04] border-white/10 text-slate-300 hover:bg-white/[0.09] hover:text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:text-slate-950 shadow-sm'
                  }`}
                >
                  {city}
                </button>
              );
            })}
          </div>

          {locationError && (
            <div
              className={`px-4 py-3 rounded-xl border text-xs ${
                isDark
                  ? 'bg-amber-500/10 border-amber-400/25 text-amber-200'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {locationError}
            </div>
          )}

          {userLocation ? (
            nearbyLoading ? (
              <div className="py-12">
                <LoadingSpinner theme={isDark ? 'dark' : 'light'} text={`Finding events near ${userLocation.label}...`} />
              </div>
            ) : (
              <div
                key={`${userLocation.lat}-${userLocation.lng}`}
                className="animate-swap-in grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                {nearbyEvents.slice(0, 3).map((ev) => (
                  <EventCard key={`nearby-${ev._id || ev.id}`} event={ev} variant="dark-grid" />
                ))}
              </div>
            )
          ) : (
            <div
              className={`glass-card rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border ${
                isDark ? 'border-white/10' : 'border-slate-200'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
                    isDark
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/25 text-[#38BDF8]'
                      : 'bg-sky-50 border-sky-200 text-[#0369A1]'
                  }`}
                >
                  <LocateFixed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-base font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>
                    Find live concerts &amp; shows closest to you
                  </h3>
                  <p className={`text-xs sm:text-sm mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                    Allow browser location once to calculate exact distances to venues in kilometers.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={locating}
                onClick={() => requestBrowserLocation()}
                className="rounded-xl shrink-0"
              >
                <LocateFixed className="w-4 h-4" />
                <span>Detect My Location</span>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* =====================
           2. BROWSE BY CATEGORY — glass category tiles with reveal
           ===================== */}
      <section
        id="categories"
        className={`relative z-10 overflow-hidden ${
          isDark ? '-mt-12 pt-16 pb-20 rounded-3xl' : 'pt-4 pb-16'
        }`}
      >
        {isDark && (
          <div
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            style={{
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 78%, transparent 100%)'
            }}
          >
            <img
              src={CATEGORY_HORIZON_IMAGE}
              alt=""
              aria-hidden="true"
              className="w-full h-full object-cover object-center opacity-[0.35] saturate-125"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-[#07090F]/55" />
          </div>
        )}

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div className="reveal reveal-delay-1">
              <h2
                className={`font-display uppercase tracking-tight text-3xl sm:text-4xl font-bold ${
                  isDark ? 'text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]' : 'text-[#0F172A]'
                }`}
              >
                Browse by Category
              </h2>
              <p className={`mt-1 text-xs sm:text-sm ${isDark ? 'text-slate-200' : 'text-slate-600'}`}>
                Explore curated nights across live music, stand-up, stadium sports, and cultural stages.
              </p>
            </div>
            <Link
              className={`reveal reveal-delay-2 group inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold transition-all active:scale-95 ${
                isDark ? 'text-slate-200 hover:text-white' : 'text-slate-700 hover:text-slate-950'
              }`}
              to="/events"
            >
              <span>View All Events</span>
              <ArrowRight className="w-4 h-4 text-[#FF4D2D] transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {CATEGORIES.map((cat) => (
              <CategoryCard key={cat.id} category={cat} variant="dark-tile" className="reveal" />
            ))}
          </div>
        </div>
      </section>

      {/* =====================
           3. VENUE GATE SHOWCASE
           ===================== */}
      {isDark ? (
        <section className="relative z-10 -mt-14 pt-24 pb-28 overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
            style={{
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 80%, transparent 100%)',
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 80%, transparent 100%)'
            }}
          >
            <img
              src={SHOWCASE_CROWD_IMAGE}
              alt="Night stadium crowd illuminated under concert confetti and stage lights"
              className="w-full h-full object-cover object-center contrast-[1.08] saturate-110 opacity-85"
              loading="lazy"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to right, rgba(5,7,12,0.92) 0%, rgba(5,7,12,0.6) 55%, transparent 100%)'
              }}
            />
          </div>

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="reveal reveal-delay-1 max-w-xl space-y-6">
              <h2 className="font-display uppercase tracking-tight text-3xl sm:text-5xl font-bold text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
                Built for the Venue Gate
              </h2>
              <p className="text-sm sm:text-base leading-relaxed text-slate-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)]">
                Every confirmed booking issues signed single-use QR entry passes inside your ticket wallet, while organizers track live capacity and door check-ins from Organizer Studio.
              </p>

              <div className="flex flex-wrap gap-3 pt-1 text-xs sm:text-sm">
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl backdrop-blur-md border bg-black/40 border-white/15 text-slate-100">
                  <QrCode className="w-5 h-5 text-[#38BDF8] shrink-0" />
                  <span>Instant verified QR ticket wallet</span>
                </div>
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl backdrop-blur-md border bg-black/40 border-white/15 text-slate-100">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>Real-time Razorpay &amp; gate sync</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/organizer">
                  <Button
                    variant="primary"
                    size="md"
                    className="px-6 py-3 text-sm font-semibold"
                  >
                    <span>Open Organizer Studio</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link
                  to="/events"
                  className="px-6 py-3 rounded-xl backdrop-blur-md border text-sm font-semibold transition-all active:scale-95 bg-black/40 hover:bg-black/60 border-white/20 text-white"
                >
                  Browse All Events
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative z-10 pt-2 pb-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-white border border-slate-200/90 shadow-[0_20px_50px_rgba(15,23,42,0.07)] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-7 p-8 sm:p-10 lg:p-12 flex flex-col justify-center space-y-6">
                <h2 className="font-display uppercase tracking-tight text-3xl sm:text-4xl lg:text-[2.75rem] font-bold text-[#0F172A]">
                  Built for the Venue Gate
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-slate-600 max-w-xl">
                  Every confirmed booking issues signed single-use QR entry passes inside your ticket wallet, while organizers track live capacity and door check-ins from Organizer Studio.
                </p>

                <div className="flex flex-wrap gap-3 pt-1 text-xs sm:text-sm">
                  <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border bg-slate-50 border-slate-200 text-slate-800">
                    <QrCode className="w-5 h-5 text-[#0369A1] shrink-0" />
                    <span>Instant verified QR ticket wallet</span>
                  </div>
                  <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl border bg-slate-50 border-slate-200 text-slate-800">
                    <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Real-time Razorpay &amp; gate sync</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Link to="/organizer">
                    <Button
                      variant="primary"
                      size="md"
                      className="px-6 py-3 text-sm font-semibold shadow-sm"
                    >
                      <span>Open Organizer Studio</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link
                    to="/events"
                    className="px-6 py-3 rounded-xl border bg-white hover:bg-slate-50 border-slate-200 text-slate-800 text-sm font-semibold transition-all active:scale-95"
                  >
                    Browse All Events
                  </Link>
                </div>
              </div>

              <div data-photo-overlay="true" className="lg:col-span-5 relative min-h-[240px] lg:min-h-full bg-[#090B11] overflow-hidden">
                <img
                  src={SHOWCASE_CROWD_IMAGE}
                  alt="Night stadium crowd illuminated under concert confetti and stage lights"
                  className="w-full h-full object-cover object-center contrast-[1.08] saturate-110"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between text-white">
                  <span className="font-mono text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-sm border border-white/15">
                    Live Gate Check-In
                  </span>
                  <span className="font-mono text-xs font-semibold text-[#10B981]">
                    99.9% Uptime
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
