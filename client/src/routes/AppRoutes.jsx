import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/ui/LoadingSpinner';

// Eager shell + landing page for fast first paint
import CustomerLayout from '../layouts/CustomerLayout';
import Home from '../pages/customer/Home';

// Lazy customer & auth routes
const EventsExplore = lazy(() => import('../pages/customer/EventsExplore'));
const EventDetail = lazy(() => import('../pages/customer/EventDetail'));
const Checkout = lazy(() => import('../pages/customer/Checkout'));
const MyTickets = lazy(() => import('../pages/customer/MyTickets'));
const MyBookings = lazy(() => import('../pages/customer/MyBookings'));
const Login = lazy(() => import('../pages/auth/Login'));
const Register = lazy(() => import('../pages/auth/Register'));

// Lazy organizer studio bundle (keeps customer initial payload small)
const OrganizerLayout = lazy(() => import('../layouts/OrganizerLayout'));
const Dashboard = lazy(() => import('../pages/organizer/Dashboard'));
const EventsManage = lazy(() => import('../pages/organizer/EventsManage'));
const CreateEvent = lazy(() => import('../pages/organizer/CreateEvent'));
const EventDetailManage = lazy(() => import('../pages/organizer/EventDetailManage'));
const TicketsManage = lazy(() => import('../pages/organizer/TicketsManage'));
const BookingsManage = lazy(() => import('../pages/organizer/BookingsManage'));
const CheckInScanner = lazy(() => import('../pages/organizer/CheckInScanner'));
const TeamManage = lazy(() => import('../pages/organizer/TeamManage'));
const OrgSettings = lazy(() => import('../pages/organizer/OrgSettings'));

function RouteLoader() {
  return (
    <div className="min-h-[65vh] flex items-center justify-center">
      <LoadingSpinner text="Loading view..." size="md" />
    </div>
  );
}

function RequireAuth({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <RouteLoader />;
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  return children;
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[65vh] flex flex-col items-center justify-center p-6 text-center">
          <h2 className="text-xl font-semibold text-[#F4F4F5] mb-2">Something went wrong</h2>
          <p className="text-sm text-[#A1A1AA] mb-4">
            An unexpected error occurred while rendering this page.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#6366F1] text-white text-sm font-medium hover:bg-[#5558E6]"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteLoader />}>
        <Routes>
          {/* Customer Storefront & Public Routes */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/events" element={<EventsExplore />} />
            <Route path="/events/:id" element={<EventDetail />} />
            <Route
              path="/checkout/:bookingId"
              element={
                <RequireAuth>
                  <Checkout />
                </RequireAuth>
              }
            />
            <Route
              path="/my-tickets"
              element={
                <RequireAuth>
                  <MyTickets />
                </RequireAuth>
              }
            />
            <Route
              path="/my-bookings"
              element={
                <RequireAuth>
                  <MyBookings />
                </RequireAuth>
              }
            />
          </Route>

        {/* Auth Routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Organizer Portal Routes */}
        <Route path="/organizer" element={<OrganizerLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="events" element={<EventsManage />} />
          <Route path="events/new" element={<CreateEvent />} />
          <Route path="events/:id" element={<EventDetailManage />} />
          <Route path="tickets" element={<TicketsManage />} />
          <Route path="bookings" element={<BookingsManage />} />
          <Route path="check-in" element={<CheckInScanner />} />
          <Route path="team" element={<TeamManage />} />
          <Route path="settings" element={<OrgSettings />} />
        </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
