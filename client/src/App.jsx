import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { LocationProvider } from './context/LocationContext';
import { AuthProvider } from './context/AuthContext';
import { OrgProvider } from './context/OrgContext';
import AppRoutes from './routes/AppRoutes';
import GlowLayer from './components/common/GlowLayer';

/**
 * Main Application Root Component
 *
 * Provider Hierarchy (outside to inside):
 * 1. BrowserRouter: Client-side routing across customer, auth, and organizer views.
 * 2. ThemeProvider: Persistent Dark / Light theme switching with smooth transitions.
 * 3. ToastProvider: Instant interactive click/action toast feedback.
 * 4. LocationProvider: Persistent browser geolocation / city center state for nearby discovery.
 * 5. AuthProvider: User authentication and active session state.
 * 6. OrgProvider: Active organization and gate/team roles.
 */
export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <LocationProvider>
            <AuthProvider>
              <OrgProvider>
                <GlowLayer />
                <AppRoutes />
              </OrgProvider>
            </AuthProvider>
          </LocationProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
