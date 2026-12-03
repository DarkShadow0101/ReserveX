import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Grid, ArrowUpDown, Calendar, X, LocateFixed, Navigation } from 'lucide-react';
import { eventsApi } from '../../api/events.api';
import EventCard from '../../components/customer/EventCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Button from '../../components/ui/Button';
import SelectDropdown from '../../components/ui/SelectDropdown';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { useUserLocation } from '../../context/LocationContext';
import { FEATURED_HUB_CITIES, RADIUS_OPTIONS } from '../../utils/geo';

const LOCATION_OPTIONS = [
  { value: '', label: 'All Cities' },
  { value: 'Mumbai', label: 'Mumbai' },
  { value: 'Delhi', label: 'Delhi' },
  { value: 'Pune', label: 'Pune' },
  { value: 'Goa', label: 'Goa' },
  { value: 'Bengaluru', label: 'Bengaluru' },
  { value: 'Hyderabad', label: 'Hyderabad' }
];

const DATE_OPTIONS = [
  { value: '', label: 'Any Date' },
  { value: 'weekend', label: 'This Weekend' },
  { value: 'month', label: 'This Month' }
];

const CATEGORY_OPTIONS = [
  { value: '', label: 'All Categories' },
  { value: 'concerts', label: 'Concerts' },
  { value: 'festivals', label: 'Festivals' },
  { value: 'comedy', label: 'Comedy' },
  { value: 'sports', label: 'Sports' },
  { value: 'workshops', label: 'Workshops' },
  { value: 'arts', label: 'Arts & Culture' }
];

const SORT_OPTIONS = [
  { value: 'soonest', label: 'Sort: Soonest' },
  { value: 'nearest', label: 'Sort: Nearest First' },
  { value: 'latest', label: 'Sort: Newest' },
  { value: 'title', label: 'Sort: Title A–Z' }
];

export default function EventsExplore() {
  const { showToast } = useToast();
  const { isDark } = useTheme();
  const {
    userLocation,
    locating,
    requestBrowserLocation,
    selectCityLocation,
    clearLocation
  } = useUserLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  const searchKeyword = searchParams.get('search') || '';
  const locationParam = searchParams.get('location') || '';
  const dateParam = searchParams.get('date') || '';
  const categoryParam = searchParams.get('category') || '';
  const nearbyParam = searchParams.get('nearby') === '1';
  const radiusParam = searchParams.get('radius') || '';
  const sortParam = searchParams.get('sort') || (nearbyParam ? 'nearest' : 'soonest');

  const [searchTerm, setSearchTerm] = useState(searchKeyword);
  const [locationFilter, setLocationFilter] = useState(locationParam);
  const [dateFilter, setDateFilter] = useState(dateParam);
  const [categoryFilter, setCategoryFilter] = useState(categoryParam);
  const [radiusFilter, setRadiusFilter] = useState(radiusParam);
  const [sortBy, setSortBy] = useState(sortParam);

  useEffect(() => {
    setSearchTerm(searchKeyword);
    setLocationFilter(locationParam);
    setDateFilter(dateParam);
    setCategoryFilter(categoryParam);
    setRadiusFilter(radiusParam);
    setSortBy(sortParam);
  }, [searchKeyword, locationParam, dateParam, categoryParam, radiusParam, sortParam]);

  useEffect(() => {
    async function fetchEvents() {
      try {
        setLoading(true);
        const params = { limit: 30 };
        if (searchKeyword) params.search = searchKeyword;
        if (locationParam) params.location = locationParam;
        if (dateParam) params.date = dateParam;
        if (categoryParam) params.category = categoryParam;
        if (nearbyParam && userLocation) {
          params.lat = userLocation.lat;
          params.lng = userLocation.lng;
          if (radiusParam) params.radiusKm = radiusParam;
          params.sort = sortParam || 'nearest';
        }

        const res = await eventsApi.getPublicEvents(params);
        setEvents(res.data?.events || []);
      } catch {
        setEvents([]);
      } finally {
        setLoading(false);
      }
    }

    fetchEvents();
  }, [
    searchKeyword,
    locationParam,
    dateParam,
    categoryParam,
    nearbyParam,
    radiusParam,
    sortParam,
    userLocation?.lat,
    userLocation?.lng
  ]);

  const sortedEvents = useMemo(() => {
    const copy = [...events];
    if (sortBy === 'nearest') {
      copy.sort((a, b) => {
        const aDist = a.distanceKm ?? Number.POSITIVE_INFINITY;
        const bDist = b.distanceKm ?? Number.POSITIVE_INFINITY;
        if (aDist !== bDist) return aDist - bDist;
        return new Date(a.startsAt || 0) - new Date(b.startsAt || 0);
      });
    } else if (sortBy === 'soonest') {
      copy.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
    } else if (sortBy === 'latest') {
      copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === 'title') {
      copy.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }
    return copy;
  }, [events, sortBy]);

  const pushFilterParams = (overrides = {}) => {
    const nextNearby = overrides.nearby !== undefined ? overrides.nearby : nearbyParam;
    const next = {
      search: overrides.search !== undefined ? overrides.search : searchTerm,
      location: overrides.location !== undefined ? overrides.location : locationFilter,
      date: overrides.date !== undefined ? overrides.date : dateFilter,
      category: overrides.category !== undefined ? overrides.category : categoryFilter,
      nearby: nextNearby,
      radius: overrides.radius !== undefined ? overrides.radius : radiusFilter,
      sort: overrides.sort !== undefined ? overrides.sort : sortBy
    };
    const params = new URLSearchParams();
    if (next.search) params.set('search', next.search);
    if (!next.nearby && next.location) params.set('location', next.location);
    if (next.date) params.set('date', next.date);
    if (next.category) params.set('category', next.category);
    if (next.nearby) params.set('nearby', '1');
    if (next.nearby && next.radius) params.set('radius', next.radius);
    if (next.sort && next.sort !== 'soonest') params.set('sort', next.sort);
    setSearchParams(params);
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    pushFilterParams();
  };

  const handleToggleNearMe = async () => {
    if (nearbyParam) {
      setSortBy('soonest');
      setRadiusFilter('');
      pushFilterParams({ nearby: false, radius: '', sort: 'soonest' });
      showToast('Showing all cities', 'info');
      return;
    }

    let loc = userLocation;
    if (!loc) {
      loc = await requestBrowserLocation();
    }
    if (loc) {
      setLocationFilter('');
      setSortBy('nearest');
      pushFilterParams({ nearby: true, location: '', sort: 'nearest' });
    }
  };

  const handlePickHubCity = (city) => {
    selectCityLocation(city);
    setLocationFilter('');
    setSortBy('nearest');
    pushFilterParams({ nearby: true, location: '', sort: 'nearest' });
  };

  const handleSortChange = async (val) => {
    if (val === 'nearest' && !userLocation) {
      const detected = await requestBrowserLocation();
      if (!detected) return;
      setLocationFilter('');
      setSortBy('nearest');
      pushFilterParams({ nearby: true, location: '', sort: 'nearest' });
      return;
    }
    setSortBy(val);
    pushFilterParams({
      nearby: val === 'nearest' ? true : nearbyParam,
      sort: val
    });
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setLocationFilter('');
    setDateFilter('');
    setCategoryFilter('');
    setRadiusFilter('');
    setSortBy('soonest');
    setSearchParams({});
    showToast('Filters reset', 'info');
  };

  const hasActiveFilters = !!(
    searchKeyword ||
    locationParam ||
    dateParam ||
    categoryParam ||
    nearbyParam ||
    radiusParam
  );

  return (
    <div className="pt-28 pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
      {/* Editorial Header */}
      <div
        className={`flex flex-col md:flex-row md:items-end justify-between gap-4 border-b pb-8 animate-page-enter ${
          isDark ? 'border-white/10' : 'border-slate-200'
        }`}
      >
        <div className="space-y-2">
          <h1
            className={`font-display uppercase text-4xl sm:text-5xl font-bold tracking-tight ${
              isDark ? 'text-white' : 'text-slate-950'
            }`}
          >
            Discover Events
          </h1>
          <p className={`text-sm max-w-xl ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
            Browse upcoming live concerts, comedy shows, sports, and festivals across India.
          </p>
        </div>

        <div className={`text-xs font-mono ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
          {!loading && (
            <span>
              Showing <strong className={isDark ? 'text-white' : 'text-slate-950'}>{sortedEvents.length}</strong> published{' '}
              {sortedEvents.length === 1 ? 'event' : 'events'}
            </span>
          )}
        </div>
      </div>

      {/* Glass Search, Filter & Sort Bar */}
      <form
        onSubmit={handleApplyFilters}
        className="glass-card p-3 rounded-2xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center"
      >
        <div
          className={`lg:col-span-4 relative flex items-center border rounded-xl px-3.5 py-2.5 transition-colors ${
            isDark
              ? 'bg-[#090A0E]/60 border-white/10 focus-within:border-[#FF4D2D]/60 backdrop-blur-sm'
              : 'bg-slate-50 border-slate-200 focus-within:border-[#D9381E]/60'
          }`}
        >
          <Search className={`w-4 h-4 shrink-0 mr-2.5 ${isDark ? 'text-[#FF4D2D]' : 'text-[#D9381E]'}`} />
          <input
            type="text"
            aria-label="Search events"
            placeholder="Search event, artist, or keyword..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`w-full bg-transparent text-sm focus:outline-none ${
              isDark ? 'text-[#F4F1EA] placeholder-slate-400' : 'text-slate-900 placeholder-slate-500'
            }`}
          />
        </div>

        <div className="lg:col-span-2">
          <SelectDropdown
            value={nearbyParam ? '' : locationFilter}
            onChange={(val) => {
              setLocationFilter(val);
              const nextSort = sortBy === 'nearest' ? 'soonest' : sortBy;
              setSortBy(nextSort);
              pushFilterParams({ location: val, nearby: false, radius: '', sort: nextSort });
            }}
            options={LOCATION_OPTIONS}
            icon={MapPin}
            iconClassName={isDark ? 'text-[#FF4D2D]' : 'text-[#D9381E]'}
            variant="boxed"
            ariaLabel="Filter by location"
          />
        </div>

        <div className="lg:col-span-2">
          <SelectDropdown
            value={dateFilter}
            onChange={(val) => {
              setDateFilter(val);
              pushFilterParams({ date: val });
            }}
            options={DATE_OPTIONS}
            icon={Calendar}
            iconClassName={isDark ? 'text-slate-300' : 'text-slate-600'}
            variant="boxed"
            ariaLabel="Filter by date"
          />
        </div>

        <div className="lg:col-span-2">
          <SelectDropdown
            value={categoryFilter}
            onChange={(val) => {
              setCategoryFilter(val);
              pushFilterParams({ category: val });
            }}
            options={CATEGORY_OPTIONS}
            icon={Grid}
            iconClassName={isDark ? 'text-[#38BDF8]' : 'text-[#0369A1]'}
            variant="boxed"
            ariaLabel="Filter by category"
          />
        </div>

        <div className="lg:col-span-2 flex items-center gap-2">
          <Button type="submit" variant="primary" size="md" className="flex-1 rounded-xl">
            Apply
          </Button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                isDark
                  ? 'border-white/15 bg-white/[0.05] text-slate-300 hover:bg-white/10 hover:text-white'
                  : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-950'
              }`}
              title="Clear all filters"
              aria-label="Clear all filters"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </form>

      {/* Secondary Proximity & Sort Strip */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 -mt-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={handleToggleNearMe}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all active:scale-95 cursor-pointer ${
              nearbyParam && userLocation
                ? 'bg-[#D9381E] border-[#D9381E] text-white shadow-sm'
                : isDark
                ? 'bg-[#0B0D12] border-white/15 text-slate-200 hover:border-[#38BDF8]/50 hover:text-white'
                : 'bg-white border-slate-200 text-slate-800 hover:border-[#D9381E] shadow-sm'
            }`}
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Locating...' : nearbyParam && userLocation ? 'Near Me: On' : 'Near Me'}</span>
          </button>

          {nearbyParam && userLocation && (
            <>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-mono text-[11px] font-medium ${
                  isDark
                    ? 'bg-[#38BDF8]/10 border-[#38BDF8]/25 text-[#7DD3FC]'
                    : 'bg-sky-50 border-sky-200 text-[#0369A1]'
                }`}
              >
                <Navigation className="w-3 h-3" />
                <span>{userLocation.label}</span>
                <button
                  type="button"
                  onClick={() => {
                    clearLocation();
                    pushFilterParams({ nearby: false, radius: '', sort: 'soonest' });
                  }}
                  aria-label="Clear active location"
                  className="ml-0.5 hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>

              <div className="w-40">
                <SelectDropdown
                  value={radiusFilter}
                  onChange={(val) => {
                    setRadiusFilter(val);
                    pushFilterParams({ nearby: true, radius: val });
                  }}
                  options={RADIUS_OPTIONS}
                  icon={Navigation}
                  variant="boxed"
                  ariaLabel="Filter by radius"
                />
              </div>
            </>
          )}

          {!nearbyParam && (
            <div className="hidden sm:flex items-center gap-1.5 flex-wrap">
              {FEATURED_HUB_CITIES.slice(0, 4).map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => handlePickHubCity(city)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                    isDark
                      ? 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white hover:bg-white/[0.08]'
                      : 'bg-white border-slate-200 text-slate-600 hover:text-slate-950 hover:border-slate-300'
                  }`}
                >
                  Near {city}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="w-48 self-end md:self-auto">
          <SelectDropdown
            value={sortBy}
            onChange={handleSortChange}
            options={SORT_OPTIONS}
            icon={ArrowUpDown}
            variant="boxed"
            ariaLabel="Sort events"
            menuAlign="right"
          />
        </div>
      </div>

      {/* Location prompt when /events?nearby=1 opened without active coordinates */}
      {nearbyParam && !userLocation && (
        <div
          className={`glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border ${
            isDark ? 'border-[#38BDF8]/25' : 'border-sky-200'
          }`}
        >
          <div className="space-y-1">
            <h3 className={`text-sm font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>
              Share your location to sort nearby events
            </h3>
            <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Allow GPS access or pick a city hub below to calculate distances.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {FEATURED_HUB_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => handlePickHubCity(city)}
                  className={`px-2.5 py-1 rounded-full text-xs border transition-colors cursor-pointer ${
                    isDark
                      ? 'border-white/15 bg-white/[0.05] text-slate-200 hover:bg-white/10'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>
          <Button
            type="button"
            variant="primary"
            size="sm"
            loading={locating}
            onClick={() => requestBrowserLocation()}
            className="rounded-xl shrink-0"
          >
            <LocateFixed className="w-4 h-4" />
            <span>Detect My Location</span>
          </Button>
        </div>
      )}

      {/* Events Grid */}
      {loading ? (
        <LoadingSpinner text="Searching live events..." />
      ) : sortedEvents.length > 0 ? (
        <div
          key={`${searchKeyword}-${locationParam}-${dateParam}-${categoryParam}-${nearbyParam}-${radiusParam}-${userLocation?.lat || ''}-${sortBy}`}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7"
        >
          {sortedEvents.map((event) => (
            <EventCard
              key={event._id || event.id}
              event={event}
              variant="dark-grid"
            />
          ))}
        </div>
      ) : (
        <div
          key="empty-events"
          className="animate-swap-in text-center py-24 glass-card rounded-2xl p-8 space-y-4"
        >
          <div className="w-16 h-16 rounded-full bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 text-[#D9381E] dark:text-[#FF4D2D] flex items-center justify-center mx-auto">
            <Search className="w-8 h-8" />
          </div>
          <h2 className={`text-xl font-sans font-bold ${isDark ? 'text-white' : 'text-slate-950'}`}>
            No matching events found
          </h2>
          <p className={`text-sm max-w-md mx-auto ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
            {hasActiveFilters
              ? "We couldn't find any published events matching your current search filters. Try clearing filters or searching another city."
              : 'There are no published events available right now. Check back soon or create one in Organizer Studio.'}
          </p>
          {hasActiveFilters && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {nearbyParam && radiusParam && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setRadiusFilter('');
                    pushFilterParams({ nearby: true, radius: '', sort: 'nearest' });
                  }}
                >
                  Show Closest Across India
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={handleClearFilters}
              >
                Reset Filters
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
