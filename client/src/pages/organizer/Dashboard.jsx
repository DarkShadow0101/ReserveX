import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  IndianRupee,
  Ticket,
  Calendar,
  Users,
  ArrowRight,
  MoreVertical,
  Plus,
  Eye,
  X,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useOrg } from '../../context/OrgContext';
import { useTheme } from '../../context/ThemeContext';
import { organizationsApi } from '../../api/organizations.api';
import { bookingsApi } from '../../api/bookings.api';
import { ticketTypesApi } from '../../api/ticketTypes.api';
import { DEMO_ORGANIZER_DATA } from '../../mocks/demoData';
import { getEventImage, FALLBACK_EVENT_IMAGE } from '../../mocks/eventImages';
import { formatPaiseToINR } from '../../utils/currency';
import { formatEventDate } from '../../utils/date';
import { extractErrorMessage } from '../../utils/errors';
import KPICard from '../../components/organizer/KPICard';
import RevenueChart from '../../components/organizer/RevenueChart';
import TicketSalesDonut from '../../components/organizer/TicketSalesDonut';
import MiniEventCalendar from '../../components/organizer/MiniEventCalendar';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { activeOrg, activeOrgId } = useOrg();
  const { isDark } = useTheme();

  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [capacityMap, setCapacityMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [eventFilter, setEventFilter] = useState('all');

  const loadDashboardData = useCallback(async () => {
    if (!activeOrgId) {
      setEvents([]);
      setBookings([]);
      setCapacityMap({});
      setLoadError(null);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setLoadError(null);
      const eventsRes = await organizationsApi.getOrganizationEvents(activeOrgId);
      const eventList = eventsRes.data?.events || [];
      setEvents(eventList);

      if (eventList.length === 0) {
        setBookings([]);
        setCapacityMap({});
        return;
      }

      const [bookingResponses, tierResponses] = await Promise.all([
        Promise.all(
          eventList.map((ev) =>
            bookingsApi
              .getEventBookings(ev._id)
              .then((res) =>
                (res.data?.bookings || []).map((bk) => ({
                  ...bk,
                  eventTitle: bk.event?.title || ev.title
                }))
              )
              .catch(() => [])
          )
        ),
        Promise.all(
          eventList.slice(0, 6).map((ev) =>
            ticketTypesApi
              .getTicketTypesForEvent(ev._id, true)
              .then((res) => ({
                eventId: ev._id,
                tiers: res.data?.ticketTypes || []
              }))
              .catch(() => ({ eventId: ev._id, tiers: [] }))
          )
        )
      ]);

      const mergedBookings = bookingResponses
        .flat()
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      const nextCapMap = {};
      tierResponses.forEach(({ eventId, tiers }) => {
        const capacity = tiers.reduce((acc, t) => acc + (t.totalCapacity || 0), 0);
        const soldCount = tiers.reduce((acc, t) => acc + (t.soldCount || 0), 0);
        nextCapMap[eventId] = { capacity, soldCount };
      });

      setBookings(mergedBookings);
      setCapacityMap(nextCapMap);
    } catch (err) {
      setEvents([]);
      setBookings([]);
      setCapacityMap({});
      setLoadError(extractErrorMessage(err, 'Could not load organization analytics.'));
    } finally {
      setLoading(false);
    }
  }, [activeOrgId]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const activeEventsCount = events.filter((e) => e.status === 'published').length;
  const totalBookingsCount = bookings.length;
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const totalRevenuePaise = confirmedBookings.reduce((sum, b) => sum + (b.totalAmount || 0), 0);
  const totalTicketsSold = confirmedBookings.reduce(
    (sum, b) => sum + (b.items?.reduce((iSum, item) => iSum + (item.quantity || 0), 0) || 0),
    0
  );

  const realRevenueChartData = (() => {
    if (confirmedBookings.length === 0) return [];
    const byDate = {};
    [...confirmedBookings]
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
      .forEach((bk) => {
        const label = formatEventDate(bk.createdAt, 'MMM d');
        byDate[label] = (byDate[label] || 0) + Math.round((bk.totalAmount || 0) / 100);
      });
    return Object.entries(byDate).map(([period, thisPeriod]) => ({
      period,
      thisPeriod
    }));
  })();

  const realDonutData = (() => {
    if (totalTicketsSold === 0) return [];
    const byEvent = {};
    confirmedBookings.forEach((bk) => {
      const title = bk.eventTitle || bk.event?.title || 'Event';
      const qty = bk.items?.reduce((acc, item) => acc + (item.quantity || 0), 0) || 0;
      byEvent[title] = (byEvent[title] || 0) + qty;
    });
    return Object.entries(byEvent)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, qty]) => ({
        name,
        value: Math.round((qty / totalTicketsSold) * 100)
      }));
  })();

  const kpis = demoMode
    ? DEMO_ORGANIZER_DATA.kpis
    : {
        revenue: totalRevenuePaise,
        revenueTrend: confirmedBookings.length > 0 ? `${confirmedBookings.length} paid orders` : 'No paid orders',
        ticketsSold: totalTicketsSold,
        ticketsTrend: totalTicketsSold > 0 ? 'Confirmed passes' : 'Awaiting sales',
        activeEvents: activeEventsCount,
        eventsTrend: events.length > 0 ? `${events.length} total org events` : '0 org events',
        totalBookings: totalBookingsCount,
        bookingsTrend: totalBookingsCount > 0 ? `${totalBookingsCount} recorded` : 'No bookings yet'
      };

  const baseEventsList = demoMode ? DEMO_ORGANIZER_DATA.upcomingEvents : events;
  const filteredEventsList = baseEventsList
    .filter((ev) => eventFilter === 'all' || ev.status === eventFilter)
    .slice(0, 4);

  const recentBookingsList = demoMode ? DEMO_ORGANIZER_DATA.recentBookings : bookings.slice(0, 4);
  const firstName = user?.fullName ? user.fullName.split(' ')[0] : 'Organizer';

  const ringCirc = 2 * Math.PI * 16;
  const ringStrokes = isDark
    ? { published: '#38BDF8', draft: '#FB923C', cancelled: '#FB7185' }
    : { published: '#0284C7', draft: '#EA580C', cancelled: '#BE123C' };

  if (loading) {
    return <LoadingSpinner text="Loading organization analytics..." size="lg" />;
  }

  if (loadError && !demoMode) {
    return (
      <div className="rx-panel-elevated rounded-2xl p-8 max-w-lg mx-auto my-8 text-center space-y-3">
        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
            isDark ? 'bg-[#F59E7A]/15 text-[#FDB294]' : 'bg-[#FFEAD8] text-[#9A3412]'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" /> Connection Error
        </div>
        <h2 className="text-lg font-extrabold text-[var(--rx-text)]">
          Could not load dashboard analytics
        </h2>
        <p className="text-xs text-[var(--rx-muted)]">{loadError}</p>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Button type="button" variant="lime" size="sm" onClick={loadDashboardData}>
            <RefreshCw className="w-3.5 h-3.5" /> Retry
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setDemoMode(true)}>
            Preview Sample Data
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-sans font-extrabold tracking-tight text-[var(--rx-text)]">
            Welcome back, {firstName}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--rx-muted)] mt-0.5">
            Live ticketing pulse for{' '}
            <span className="font-semibold text-[var(--rx-text)]">
              {activeOrg?.name || 'your organization'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDemoMode((prev) => !prev)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
              demoMode
                ? isDark
                  ? 'bg-[#F59E7A]/15 border-[#F59E7A]/35 text-[#FDB294]'
                  : 'bg-[#FFEAD8] border-[#9A3412]/20 text-[#9A3412]'
                : 'bg-[var(--rx-control-bg)] border-[var(--rx-control-border)] text-[var(--rx-text)] hover:border-[#6347E5]'
            }`}
          >
            {demoMode ? <X className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{demoMode ? 'Exit Sample Mode' : 'Preview Sample Data'}</span>
          </button>

          <Link to="/organizer/events/new">
            <Button variant="ink" size="md" className="rounded-full px-4 gap-1.5 min-h-[40px]">
              <Plus className="w-4 h-4" /> Create Event
            </Button>
          </Link>
        </div>
      </div>

      {/* Explicit Sample Mode Honesty Banner */}
      {demoMode && (
        <div
          className={`px-4 py-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs ${
            isDark
              ? 'bg-[#F59E7A]/15 border-[#F59E7A]/30 text-[#FDB294]'
              : 'bg-[#FFEAD8] border-[#9A3412]/20 text-[#9A3412]'
          }`}
        >
          <div className="flex items-center gap-2">
            <Eye className="w-4 h-4 shrink-0" />
            <span>
              <strong>Sample Preview Active:</strong> Illustrative numbers are shown. Live organization records are hidden.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDemoMode(false)}
            className="shrink-0 font-extrabold underline cursor-pointer text-left"
          >
            Return to Live Data
          </button>
        </div>
      )}

      {/* Main 12-Column Asymmetric Studio Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT / MAIN COLUMN (8/12) */}
        <div className="xl:col-span-8 space-y-5 min-w-0">
          {/* Four KPI Cards */}
          <section aria-label="Overview metrics">
            <div className="flex items-center justify-between mb-3 px-0.5">
              <h2 className="text-sm font-bold text-[var(--rx-text)]">Overview Metrics</h2>
              <Link
                to="/organizer/events"
                className="text-xs font-semibold text-[var(--rx-muted)] hover:text-[var(--rx-text)] hover:underline underline-offset-4"
              >
                View All Events
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <KPICard
                title="Confirmed Revenue"
                value={formatPaiseToINR(kpis.revenue)}
                trend={kpis.revenueTrend}
                icon={IndianRupee}
                tone="tangerine"
                chipTone={demoMode || confirmedBookings.length > 0 ? 'tangerine' : 'neutral'}
                elevated={true}
              />
              <KPICard
                title="Tickets Issued"
                value={Number(kpis.ticketsSold).toLocaleString('en-IN')}
                trend={kpis.ticketsTrend}
                icon={Ticket}
                tone="mint"
                chipTone={demoMode || totalTicketsSold > 0 ? 'mint' : 'neutral'}
              />
              <KPICard
                title="Published Events"
                value={kpis.activeEvents}
                trend={kpis.eventsTrend}
                icon={Calendar}
                tone="sky"
                chipTone="sky"
              />
              <KPICard
                title="Total Bookings"
                value={Number(kpis.totalBookings).toLocaleString('en-IN')}
                trend={kpis.bookingsTrend}
                icon={Users}
                tone="rose"
                chipTone="neutral"
              />
            </div>
          </section>

          {/* Middle Analytics Split: RevenueChart + TicketSalesDonut */}
          <section className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-7">
              <RevenueChart
                data={demoMode ? DEMO_ORGANIZER_DATA.revenueChart : realRevenueChartData}
                isDemo={demoMode}
              />
            </div>
            <div className="md:col-span-5">
              <TicketSalesDonut
                data={demoMode ? DEMO_ORGANIZER_DATA.ticketSalesByEvent : realDonutData}
                totalTickets={
                  demoMode ? '12.6K' : Number(totalTicketsSold).toLocaleString('en-IN')
                }
                isDemo={demoMode}
              />
            </div>
          </section>

          {/* Organization Events with Circular Sell-Through Rings */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3 px-0.5">
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-bold text-[var(--rx-text)]">
                  {demoMode ? 'Sample Upcoming Events' : 'Organization Events'}
                </h2>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] text-[var(--rx-muted)]">
                  {filteredEventsList.length} shown
                </span>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="dashEventFilter" className="sr-only">
                  Filter events by status
                </label>
                <select
                  id="dashEventFilter"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                  className="bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] rounded-xl px-3 py-1.5 text-xs font-semibold text-[var(--rx-text)] cursor-pointer"
                >
                  <option value="all">All Status</option>
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
                <Link
                  to="/organizer/events/new"
                  aria-label="Create new event"
                  data-photo-overlay="true"
                  className={`min-w-[40px] min-h-[40px] md:min-w-[34px] md:min-h-[34px] rounded-full flex items-center justify-center font-bold transition-colors ${
                    isDark
                      ? 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0B0D13]'
                      : 'bg-[#0369A1] hover:bg-[#0284C7] text-white'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {filteredEventsList.length === 0 ? (
              <div className="rx-panel rounded-2xl p-8 text-center space-y-3">
                <p className="text-sm font-bold text-[var(--rx-text)]">
                  {eventFilter !== 'all' ? `No ${eventFilter} events found` : 'No events created yet'}
                </p>
                <p className="text-xs text-[var(--rx-muted)]">
                  {eventFilter !== 'all'
                    ? 'Switch the status filter or create a new event.'
                    : 'Create your first event to start issuing QR tickets.'}
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  {eventFilter !== 'all' && (
                    <Button type="button" variant="outline" size="sm" onClick={() => setEventFilter('all')}>
                      Show All
                    </Button>
                  )}
                  <Link to="/organizer/events/new">
                    <Button variant="lime" size="sm">
                      <Plus className="w-3.5 h-3.5" /> Create Event
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredEventsList.map((ev, idx) => {
                  const img = ev.image || getEventImage(ev);
                  const dateText =
                    ev.date ||
                    `${formatEventDate(ev.startsAt, 'EEE, dd MMM')}${ev.venue ? `, ${ev.venue}` : ''}`;

                  const capStats = demoMode
                    ? { soldCount: ev.soldCount || 0, capacity: ev.capacity || 0 }
                    : capacityMap[ev._id] || { soldCount: 0, capacity: 0 };

                  const pct =
                    capStats.capacity > 0
                      ? Math.min(100, Math.round((capStats.soldCount / capStats.capacity) * 100))
                      : 0;
                  const dash = (pct / 100) * ringCirc;
                  const ringColor = ringStrokes[ev.status] || ringStrokes.published;

                  return (
                    <div
                      key={ev.id || ev._id || idx}
                      className="rx-panel rounded-2xl p-3.5 sm:px-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <img
                          src={img}
                          alt={ev.title}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_EVENT_IMAGE;
                          }}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-[var(--rx-card-border)]"
                        />
                        <div className="min-w-0">
                          {demoMode ? (
                            <p className="text-sm font-bold text-[var(--rx-text)] truncate">{ev.title}</p>
                          ) : (
                            <Link
                              to={`/organizer/events/${ev._id}`}
                              className="text-sm font-bold text-[var(--rx-text)] hover:text-[#0369A1] dark:hover:text-[#38BDF8] transition-colors truncate block"
                            >
                              {ev.title}
                            </Link>
                          )}
                          <p className="text-xs text-[var(--rx-muted)] mt-0.5 truncate">{dateText}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 ml-auto shrink-0">
                        {capStats.capacity > 0 && (
                          <div className="text-right hidden sm:block">
                            <div className="text-[11px] text-[var(--rx-muted)]">Capacity</div>
                            <div className="text-xs font-bold font-mono text-[var(--rx-text)]">
                              {capStats.soldCount.toLocaleString('en-IN')} / {capStats.capacity.toLocaleString('en-IN')}
                            </div>
                          </div>
                        )}

                        <Badge variant={ev.status} dot={true}>
                          {ev.status === 'published' ? 'Published' : ev.status || 'Draft'}
                        </Badge>

                        <div className="flex items-center gap-1.5" aria-label={`${pct}% tickets sold`}>
                          <svg viewBox="0 0 40 40" className="w-9 h-9 -rotate-90" aria-hidden="true">
                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke="var(--rx-ring-track)"
                              strokeWidth="4"
                            />
                            <circle
                              cx="20"
                              cy="20"
                              r="16"
                              fill="none"
                              stroke={ringColor}
                              strokeWidth="4"
                              strokeDasharray={`${dash} ${ringCirc}`}
                              strokeLinecap="round"
                            />
                          </svg>
                          <span className="text-xs font-extrabold font-mono text-[var(--rx-text)] w-8">
                            {pct}%
                          </span>
                        </div>

                        {!demoMode && (
                          <button
                            type="button"
                            onClick={() => navigate(`/organizer/events/${ev._id}`)}
                            aria-label={`Manage ${ev.title}`}
                            className="p-1.5 rounded-lg text-[var(--rx-muted)] hover:text-[var(--rx-text)] cursor-pointer"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT RAIL (4/12): Hero Action Card + Calendar + Recent Bookings */}
        <div className="xl:col-span-4 space-y-5 min-w-0">
          {/* Dark Hero Action Card */}
          <div
            data-photo-overlay="true"
            className="rx-hero-card rounded-2xl text-white p-5 flex items-center justify-between gap-3"
          >
            <div className="space-y-2.5 max-w-[60%]">
              <div className="text-xs font-semibold text-slate-300">ReserveX Studio</div>
              <h2 className="text-lg font-extrabold leading-tight tracking-tight text-white">
                Launch Next Event
              </h2>
              <p className="text-xs text-slate-300 leading-relaxed">
                Zero-oversell holds, Razorpay checkout, and QR gate passes.
              </p>
              <Link to="/organizer/events/new" className="inline-block">
                <Button variant="lime" size="sm" className="rounded-full px-4 py-2 text-xs font-extrabold">
                  <Plus className="w-3.5 h-3.5" /> Create Event
                </Button>
              </Link>
            </div>

            <svg width="96" height="96" viewBox="0 0 110 110" fill="none" className="shrink-0" aria-hidden="true">
              <g transform="rotate(-8 56 56)">
                <rect x="24" y="22" width="60" height="42" rx="10" fill="#38BDF8" />
                <circle cx="24" cy="43" r="5" fill="#181B22" />
                <circle cx="84" cy="43" r="5" fill="#181B22" />
              </g>
              <g transform="rotate(6 58 64)">
                <rect x="24" y="42" width="64" height="44" rx="11" fill="#FDBA74" stroke="#181B22" strokeWidth="2.5" />
                <circle cx="24" cy="64" r="5" fill="#181B22" />
                <circle cx="88" cy="64" r="5" fill="#181B22" />
                <rect x="34" y="52" width="18" height="18" rx="3" fill="#181B22" />
                <rect x="37" y="55" width="5" height="5" rx="1" fill="#FDBA74" />
                <rect x="44" y="55" width="5" height="5" rx="1" fill="#FDBA74" />
                <rect x="37" y="62" width="5" height="5" rx="1" fill="#FDBA74" />
                <line x1="58" y1="56" x2="78" y2="56" stroke="#181B22" strokeWidth="3" strokeLinecap="round" />
                <rect x="58" y="70" width="18" height="6" rx="3" fill="#34D399" />
              </g>
            </svg>
          </div>

          {/* Interactive Event Calendar */}
          <MiniEventCalendar events={baseEventsList} isDemo={demoMode} />

          {/* Recent Bookings Rail */}
          <div>
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <h2 className="text-sm font-bold text-[var(--rx-text)]">
                {demoMode ? 'Sample Recent Bookings' : 'Recent Bookings'}
              </h2>
              <Link
                to="/organizer/bookings"
                aria-label="View all bookings"
                data-photo-overlay="true"
                className={`min-w-[40px] min-h-[40px] md:min-w-[30px] md:min-h-[30px] rounded-full flex items-center justify-center font-bold transition-colors ${
                  isDark
                    ? 'bg-[#FB923C] hover:bg-[#FDBA74] text-[#0B0D13]'
                    : 'bg-[#EA580C] hover:bg-[#C2410C] text-white'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {recentBookingsList.length === 0 ? (
              <div className="rx-panel rounded-2xl p-6 text-center text-xs text-[var(--rx-muted)]">
                No bookings recorded for your events yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentBookingsList.map((bk, idx) => {
                  const custName = bk.customer || bk.user?.fullName || 'Customer';
                  const evTitle = bk.eventTitle || bk.event?.title || bk.event || 'Event';
                  const amt = bk.amount ?? bk.totalAmount ?? 0;
                  const st = bk.status || 'PENDING_PAYMENT';
                  const initials = custName
                    .replace(' (Sample)', '')
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .toUpperCase()
                    .slice(0, 2);

                  const avatarClass =
                    st === 'CONFIRMED'
                      ? idx % 2 === 0
                        ? isDark
                          ? 'bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/30'
                          : 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1]/15'
                        : isDark
                        ? 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/30'
                        : 'bg-[#D1FAE5] text-[#047857] border-[#047857]/15'
                      : isDark
                      ? 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/30'
                      : 'bg-[#FFEDD5] text-[#C2410C] border-[#C2410C]/15';

                  return (
                    <div
                      key={bk.id || bk._id || idx}
                      className="rx-panel rounded-2xl p-3.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-xl border flex items-center justify-center text-xs font-extrabold shrink-0 ${avatarClass}`}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--rx-text)] truncate">
                            {custName}
                          </div>
                          <div className="text-xs text-[var(--rx-muted)] truncate">{evTitle}</div>
                        </div>
                      </div>

                      <div className="text-right shrink-0 space-y-1">
                        <div className="text-xs font-extrabold font-mono text-[var(--rx-text)]">
                          {formatPaiseToINR(amt)}
                        </div>
                        <Badge variant={st} dot={true}>
                          {st === 'PENDING_PAYMENT' ? 'PENDING' : st}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
