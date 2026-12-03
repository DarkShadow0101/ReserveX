import React, { useState, useEffect } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  Ticket,
  Receipt,
  Users,
  Settings,
  Building2,
  ChevronDown,
  Plus,
  ExternalLink,
  ScanLine,
  ArrowUpRight
} from 'lucide-react';
import Logo from '../common/Logo';
import { useOrg } from '../../context/OrgContext';
import { useAuth } from '../../context/AuthContext';
import Modal from '../ui/Modal';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const { user } = useAuth();
  const { organizations, activeOrg, switchOrganization, createOrganization, userRole } = useOrg();

  const [orgDropdownOpen, setOrgDropdownOpen] = useState(false);
  const [createOrgModalOpen, setCreateOrgModalOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgDesc, setNewOrgDesc] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  useEffect(() => {
    if (!orgDropdownOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOrgDropdownOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orgDropdownOpen]);

  // Each route gets a distinct high-contrast active pill color paired with #14171D text
  const navItems = [
    { label: 'Dashboard', path: '/organizer', icon: LayoutDashboard, end: true, activeClass: 'bg-[#D2F45A] text-[#14171D] font-bold' },
    { label: 'Events', path: '/organizer/events', icon: Calendar, activeClass: 'bg-[#7DD3FC] text-[#14171D] font-bold' },
    { label: 'Issued Tickets', path: '/organizer/tickets', icon: Ticket, activeClass: 'bg-[#6EE7B7] text-[#14171D] font-bold' },
    { label: 'Bookings', path: '/organizer/bookings', icon: Receipt, activeClass: 'bg-[#FDBA74] text-[#14171D] font-bold' },
    { label: 'QR Check-In', path: '/organizer/check-in', icon: ScanLine, liveDot: true, activeClass: 'bg-[#BEF264] text-[#14171D] font-bold' },
    { label: 'Team', path: '/organizer/team', icon: Users, activeClass: 'bg-[#F9A8D4] text-[#14171D] font-bold' },
    { label: 'Settings', path: '/organizer/settings', icon: Settings, activeClass: 'bg-[#FDE047] text-[#14171D] font-bold' }
  ];

  const handleCreateOrg = async (e) => {
    e.preventDefault();
    if (!newOrgName) return;

    try {
      setCreating(true);
      setCreateError(null);
      await createOrganization({ name: newOrgName, description: newOrgDesc });
      setCreateOrgModalOpen(false);
      setNewOrgName('');
      setNewOrgDesc('');
    } catch (err) {
      setCreateError(err.response?.data?.message || err.message || 'Failed to create organization');
    } finally {
      setCreating(false);
    }
  };

  const roleLabel = userRole === 'owner' ? 'Owner' : userRole === 'staff' ? 'Staff' : 'Organizer';
  const initials = user?.fullName
    ? user.fullName.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'OR';

  return (
    <>
      <aside
        data-photo-overlay="true"
        className={`rx-sidebar fixed md:sticky md:top-3 inset-y-3 left-3 md:inset-auto z-40 w-[238px] md:h-auto md:self-start md:max-h-[calc(100vh-1.5rem)] shrink-0 rounded-2xl p-3.5 flex flex-col transition-transform duration-200 overflow-hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-[120%] md:translate-x-0'
        }`}
      >
        <div className="flex flex-col overflow-y-auto overflow-x-hidden rx-sidebar-scroll">
          {/* Brand Logo + Studio tag */}
          <div className="px-0.5 pt-0.5 pb-3.5 flex items-center justify-between gap-2">
            <Logo light={true} className="shrink-0" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-200 bg-white/10 border border-white/10 px-2 py-0.5 rounded-md shrink-0">
              Studio
            </span>
          </div>

          {/* Organization Switcher */}
          <div className="mb-3.5 relative">
            <button
              type="button"
              aria-expanded={orgDropdownOpen}
              aria-haspopup="listbox"
              onClick={() => setOrgDropdownOpen(!orgDropdownOpen)}
              className="w-full min-h-[42px] flex items-center justify-between p-2 rounded-xl bg-white/[0.06] border border-white/10 hover:bg-white/[0.1] transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#38BDF8]/20 text-[#7DD3FC] flex items-center justify-center shrink-0">
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-white truncate">
                    {activeOrg ? activeOrg.name : 'Select Organization'}
                  </h4>
                  <span className="text-[11px] text-slate-300 block">
                    {roleLabel}
                  </span>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
            </button>

            {orgDropdownOpen && (
              <div
                role="listbox"
                className="absolute top-full left-0 right-0 mt-2 bg-[#1E222E] border border-white/15 rounded-xl shadow-2xl p-1.5 z-50"
              >
                <div className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Your Organizations
                </div>
                <div className="max-h-48 overflow-y-auto rx-sidebar-scroll space-y-1">
                  {organizations.map((item) => {
                    const org = item.organization;
                    const isActive = activeOrg?._id === org?._id;
                    return (
                      <button
                        key={org?._id}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={() => {
                          switchOrganization(org?._id);
                          setOrgDropdownOpen(false);
                        }}
                        className={`w-full min-h-[38px] px-3 py-1.5 rounded-lg text-left text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#7DD3FC] text-[#14171D] font-bold'
                            : 'text-slate-200 hover:bg-white/[0.08]'
                        }`}
                      >
                        <span className="truncate">{org?.name}</span>
                        <span className="text-[11px] opacity-80 capitalize">{item.role}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-white/10 mt-1.5 pt-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOrgDropdownOpen(false);
                      setCreateOrgModalOpen(true);
                    }}
                    className="w-full min-h-[38px] flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#7DD3FC] hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> New Organization
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Navigation Links (Page-distinct high-contrast active pills) */}
          <nav className="space-y-1.5" aria-label="Organizer navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.end}
                  onClick={() => onCloseMobile && onCloseMobile()}
                  className={({ isActive }) =>
                    `min-h-[38px] flex items-center justify-between px-3 py-1.5 rounded-full text-xs transition-colors ${
                      isActive
                        ? item.activeClass
                        : 'text-slate-200 font-medium hover:text-white hover:bg-white/[0.08]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.liveDot && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isActive ? 'bg-[#14171D]' : 'bg-[#6EE7B7]'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>

          {/* Bottom Gate QR Scanner Card + Account Footer */}
          <div className="mt-6 pt-3 space-y-2.5 shrink-0">
            <Link
              to="/organizer/check-in"
              onClick={() => onCloseMobile && onCloseMobile()}
              className="rx-lime group block relative rounded-2xl p-3 pt-4 transition-colors"
            >
              <span
                data-preserve-bg="true"
                className="absolute -top-3.5 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white border-[3.5px] border-[var(--rx-sidebar)] flex items-center justify-center text-[#14171D] shadow-md transition-transform group-hover:scale-105"
                aria-hidden="true"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
              </span>

              <div className="flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold leading-tight text-[#14171D]">
                    Gate QR
                    <br />
                    Scanner
                  </p>
                  <p className="text-[11px] font-semibold text-[#14171D]/80 mt-0.5">
                    Instant admit
                  </p>
                </div>
                <svg width="40" height="32" viewBox="0 0 52 44" fill="none" className="shrink-0 opacity-85" aria-hidden="true">
                  <rect x="26" y="4" width="22" height="36" rx="5" fill="#181B22" fillOpacity="0.14" />
                  <path d="M31 12H43M31 18H43M31 24H39M31 30H43" stroke="#181B22" strokeWidth="2.2" strokeLinecap="round" />
                  <path d="M4 34C9 29 14 29 19 34" stroke="#181B22" strokeWidth="2" strokeLinecap="round" />
                  <path d="M7 27C10 24 14 24 17 27" stroke="#181B22" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
            </Link>

            <div className="flex items-center gap-2.5 min-w-0 px-1">
              <div className="w-7 h-7 rounded-full bg-[#181B22] border border-[#7DD3FC]/60 text-[#7DD3FC] flex items-center justify-center text-xs font-bold shrink-0">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white truncate">
                  {user?.fullName || 'Organizer'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">{roleLabel}</p>
              </div>
            </div>

            <Link
              to="/"
              className="w-full min-h-[36px] flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 hover:bg-white/[0.12] text-xs font-semibold text-slate-200 hover:text-white transition-colors"
            >
              <span>Customer Storefront</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-300" />
            </Link>
          </div>
        </div>
      </aside>

      {/* Create Organization Modal */}
      <Modal
        isOpen={createOrgModalOpen}
        onClose={() => setCreateOrgModalOpen(false)}
        title="Create New Organization"
        description="Launch a new event organization on ReserveX."
      >
        <form onSubmit={handleCreateOrg} className="space-y-4">
          {createError && (
            <div className="p-3 bg-rose-500/15 text-rose-500 text-xs rounded-xl border border-rose-400/30 font-semibold">
              {createError}
            </div>
          )}
          <Input
            label="Organization Name"
            required
            placeholder="e.g. Dream Events Co."
            value={newOrgName}
            onChange={(e) => setNewOrgName(e.target.value)}
          />
          <Input
            label="Description (Optional)"
            placeholder="Brief bio or mission statement"
            value={newOrgDesc}
            onChange={(e) => setNewOrgDesc(e.target.value)}
          />

          <div className="flex justify-end gap-3 pt-3">
            <Button variant="secondary" size="sm" onClick={() => setCreateOrgModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="ink" size="sm" loading={creating}>
              Create Organization
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
