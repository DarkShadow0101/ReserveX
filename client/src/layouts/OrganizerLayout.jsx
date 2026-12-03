import React, { useState, useEffect } from 'react';
import { Outlet, Navigate, Link, useLocation } from 'react-router-dom';
import Sidebar from '../components/organizer/Sidebar';
import Topbar from '../components/organizer/Topbar';
import { useAuth } from '../context/AuthContext';
import { useOrg } from '../context/OrgContext';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import Button from '../components/ui/Button';
import { Building2, Plus } from 'lucide-react';

export default function OrganizerLayout() {
  const location = useLocation();
  const { loading: authLoading, isAuthenticated } = useAuth();
  const {
    organizations,
    loading: orgLoading,
    error: orgError,
    refreshOrganizations,
    createOrganization
  } = useOrg();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  useEffect(() => {
    if (!mobileSidebarOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  if (authLoading || orgLoading) {
    return (
      <div className="organizer-studio min-h-screen flex items-center justify-center">
        <LoadingSpinner text="Connecting to ReserveX Organizer Studio..." size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const redirect = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?redirect=${redirect}`} replace />;
  }

  if (orgError && organizations.length === 0) {
    return (
      <div className="organizer-studio min-h-screen flex items-center justify-center p-4 text-center">
        <div className="rx-panel-elevated rounded-2xl p-8 max-w-md w-full space-y-4">
          <h2 className="text-xl font-bold text-[var(--rx-text)]">Failed to load organizations</h2>
          <p className="text-sm text-[var(--rx-muted)]">{orgError}</p>
          <Button type="button" variant="lime" onClick={refreshOrganizations}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (organizations.length === 0) {
    const handleQuickCreate = async (e) => {
      e.preventDefault();
      if (!newOrgName) return;
      try {
        setCreating(true);
        setCreateError(null);
        await createOrganization({ name: newOrgName });
      } catch (err) {
        setCreateError(err.response?.data?.message || err.message || 'Could not create organization');
      } finally {
        setCreating(false);
      }
    };

    return (
      <div className="organizer-studio min-h-screen flex items-center justify-center p-4">
        <div className="rx-panel-elevated rounded-2xl p-8 max-w-md w-full text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-[#E0F2FE] dark:bg-[#38BDF8]/15 text-[#0369A1] dark:text-[#38BDF8] flex items-center justify-center mx-auto">
            <Building2 className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-2xl font-extrabold text-[var(--rx-text)]">
              Organizer Studio Setup
            </h2>
            <p className="text-xs text-[var(--rx-muted)] mt-2">
              To start creating events and managing ticket tiers, create your organization profile.
            </p>
          </div>

          <form onSubmit={handleQuickCreate} className="space-y-4 text-left">
            {createError && (
              <div className="p-3 bg-rose-500/15 border border-rose-400/30 rounded-xl text-xs text-rose-500 font-semibold">
                {createError}
              </div>
            )}
            <div>
              <label
                htmlFor="quickOrgName"
                className="block text-xs font-semibold uppercase tracking-wider text-[var(--rx-muted)] mb-1.5"
              >
                Organization Name
              </label>
              <input
                id="quickOrgName"
                type="text"
                required
                placeholder="e.g. Apex Music & Events"
                value={newOrgName}
                onChange={(e) => setNewOrgName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] text-sm text-[var(--rx-text)] placeholder-slate-400"
              />
            </div>
            <Button type="submit" variant="lime" size="lg" loading={creating} className="w-full rounded-xl">
              Launch Organization <Plus className="w-4 h-4 ml-1" />
            </Button>
          </form>

          <Link to="/" className="block text-xs font-semibold text-[var(--rx-muted)] hover:text-[var(--rx-text)]">
            Return to Customer Storefront
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="organizer-studio min-h-screen flex p-2 sm:p-3.5 lg:p-4 gap-0 md:gap-5">
      {/* Floating Obsidian Sidebar */}
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Mobile Drawer Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 max-w-[1400px] mx-auto">
        <Topbar onToggleMobile={() => setMobileSidebarOpen(!mobileSidebarOpen)} />
        <main className="flex-1 py-4 px-1 sm:px-2">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
