/**
 * Isolated sample data for ReserveX Organizer Studio preview mode.
 * Shown ONLY when the organizer explicitly enables Sample Preview Mode.
 */

export const DEMO_ORGANIZER_DATA = {
  kpis: {
    revenue: 42500000, // 4,25,000 in paise
    revenueTrend: '+12% vs Mar',
    ticketsSold: 12580,
    ticketsTrend: '+18% vs Mar',
    activeEvents: 4,
    eventsTrend: '5 total org events',
    totalBookings: 11240,
    bookingsTrend: '+14% vs Mar'
  },
  revenueChart: [
    { period: 'Apr 1', thisPeriod: 140000, lastPeriod: 110000 },
    { period: 'Apr 8', thisPeriod: 220000, lastPeriod: 160000 },
    { period: 'Apr 15', thisPeriod: 210000, lastPeriod: 180000 },
    { period: 'Apr 22', thisPeriod: 320000, lastPeriod: 230000 },
    { period: 'Apr 30', thisPeriod: 425000, lastPeriod: 290000 }
  ],
  ticketSalesByEvent: [
    { name: 'Music Festival', value: 45 },
    { name: 'Tech Summit', value: 30 },
    { name: 'Comedy Night', value: 15 },
    { name: 'Others', value: 10 }
  ],
  upcomingEvents: [
    {
      id: 'demo-1',
      title: 'EDM Paradise 2026',
      date: 'Sat, 14 Dec, Mumbai',
      demoDay: 14,
      status: 'published',
      soldCount: 1840,
      capacity: 2000,
      image: 'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=300&q=80'
    },
    {
      id: 'demo-2',
      title: 'Tech Summit 2026',
      date: 'Fri, 20 Dec, Delhi NCR',
      demoDay: 20,
      status: 'published',
      soldCount: 750,
      capacity: 1000,
      image: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=300&q=80'
    },
    {
      id: 'demo-3',
      title: 'Comedy Night Live',
      date: 'Sat, 27 Dec, Bengaluru',
      demoDay: 27,
      status: 'draft',
      soldCount: 140,
      capacity: 500,
      image: 'https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=300&q=80'
    }
  ],
  recentBookings: [
    {
      id: 'bk-1',
      customer: 'Priya Sharma (Sample)',
      event: 'Music Festival',
      amount: 249900, // paise
      status: 'CONFIRMED'
    },
    {
      id: 'bk-2',
      customer: 'Rahul Mehta (Sample)',
      event: 'Tech Summit',
      amount: 199900, // paise
      status: 'CONFIRMED'
    },
    {
      id: 'bk-3',
      customer: 'Ananya Singh (Sample)',
      event: 'Comedy Night',
      amount: 149900, // paise
      status: 'PENDING_PAYMENT'
    }
  ]
};
