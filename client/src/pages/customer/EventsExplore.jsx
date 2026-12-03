import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Grid, ArrowUpDown, Calendar, X } from 'lucide-react';
import { eventsApi } from '../../api/events.api';
import EventCard from '../../components/customer/EventCard';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Button from '../../components/ui/Button';
import SelectDropdown from '../../components/ui/SelectDropdown';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';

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
  { value: 'latest', label: 'Sort: Newest' },
  { value: 'title', label: 'Sort: Title A–Z' }
];

export default function EventsExplore() {
  const { showToast } = useToast();
  const { isDark } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('search') || '');
  const [locationFilter, setLocationFilter] = useState(searchParams.get('location') || '');
  const [dateFilter, setDateFilter] = useState(searchParams.get('date') || '');
  const [categoryFilter, setCategoryFilter] = useState(searchParams.get('category') || '');
  const [sortBy, setSortBy] = useState(searchParams.get('sort') || 'soonest');

  const searchKeyword = searchParams.get('search') || '';
  const locationParam = searchParams.get('location') || '';
  const dateParam = searchParams.get('date') || '';
  const categoryParam = searchParams.get('category') || '';

  useEffect(() => {
    setSearchTerm(searchKeyword);
    setLocationFilter(locationParam);
    setDateFilter(dateParam);
    setCategoryFilter(categoryParam);
  }, [searchKeyword, locationParam, dateParam, categoryParam]);

  useEffect(() => {
    async function fetchEvents() {
      try {
        setLoading(true);
        const params = { limit: 30 };
        if (searchKeyword) params.search = searchKeyword;
        if (locationParam) params.location = locationParam;
        if (dateParam) params.date = dateParam;
        if (categoryParam) params.category = categoryParam;

        const res = await eventsApi.getPublicEvents(params);
        setEvents(res.data?.events || []);
      } catch {
        setEvents([]);
      } finally {
        setLoading(false);
      }
    }

    fetchEvents();
  }, [searchKeyword, locationParam, dateParam, categoryParam]);

  const sortedEvents = useMemo(() => {
    const copy = [...events];
    if (sortBy === 'soonest') {
      copy.sort((a, b) => new Date(a.startsAt || 0) - new Date(b.startsAt || 0));
    } else if (sortBy === 'latest') {
      copy.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortBy === 'title') {
      copy.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    }
    return copy;
  }, [events, sortBy]);

  const pushFilterParams = (overrides = {}) => {
    const next = {
      search: overrides.search !== undefined ? overrides.search : searchTerm,
      location: overrides.location !== undefined ? overrides.location : locationFilter,
      date: overrides.date !== undefined ? overrides.date : dateFilter,
      category: overrides.category !== undefined ? overrides.category : categoryFilter,
      sort: overrides.sort !== undefined ? overrides.sort : sortBy
    };
    const params = new URLSearchParams();
    if (next.search) params.set('search', next.search);
    if (next.location) params.set('location', next.location);
    if (next.date) params.set('date', next.date);
    if (next.category) params.set('category', next.category);
    if (next.sort && next.sort !== 'soonest') params.set('sort', next.sort);
    setSearchParams(params);
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    pushFilterParams();
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setLocationFilter('');
    setDateFilter('');
    setCategoryFilter('');
    setSortBy('soonest');
    setSearchParams({});
    showToast('Filters reset', 'info');
  };

  const hasActiveFilters = !!(searchKeyword || locationParam || dateParam || categoryParam);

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
            value={locationFilter}
            onChange={(val) => {
              setLocationFilter(val);
              pushFilterParams({ location: val });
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

      {/* Secondary Sort Strip */}
      <div className="flex items-center justify-end -mt-4">
        <div className="w-44">
          <SelectDropdown
            value={sortBy}
            onChange={setSortBy}
            options={SORT_OPTIONS}
            icon={ArrowUpDown}
            variant="boxed"
            ariaLabel="Sort events"
            menuAlign="right"
          />
        </div>
      </div>

      {/* Events Grid */}
      {loading ? (
        <LoadingSpinner text="Searching live events..." />
      ) : sortedEvents.length > 0 ? (
        <div
          key={`${searchKeyword}-${locationParam}-${dateParam}-${categoryParam}-${sortBy}`}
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
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClearFilters}
            >
              Reset Filters
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
