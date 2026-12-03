import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Menu, LogOut, ExternalLink, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import ThemeToggle from '../common/ThemeToggle';

export default function Topbar({ onToggleMobile }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const profileRef = useRef(null);

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
  }, [searchParams]);

  useEffect(() => {
    if (!profileOpen) return undefined;
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [profileOpen]);

  const initials = user?.fullName
    ? user.fullName
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'OR';

  const handleLogout = () => {
    logout();
    showToast('Signed out of Organizer Studio', 'info');
    navigate('/login');
  };

  return (
    <header className="h-16 border-b border-[var(--rx-divider)] flex items-center justify-between px-1 sm:px-2">
      {/* Left: Labeled Mobile Menu trigger & quick search */}
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <button
          type="button"
          onClick={onToggleMobile}
          aria-label="Open organizer menu"
          className="md:hidden min-h-[44px] px-3 rounded-xl bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] text-[var(--rx-text)] inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = searchQuery.trim();
            navigate(q ? `/organizer/events?q=${encodeURIComponent(q)}` : '/organizer/events');
          }}
          className="relative w-full hidden sm:block"
        >
          <Search className="w-4 h-4 text-[var(--rx-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            aria-label="Search organizer events"
            placeholder="Search events or venues..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] rounded-full pl-10 pr-9 py-2 text-xs sm:text-sm text-[var(--rx-text)] placeholder-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                navigate('/organizer/events');
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--rx-muted)] hover:text-[var(--rx-text)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </form>
      </div>

      {/* Right: Theme Toggle, Gate Scanner shortcut & Profile menu */}
      <div className="flex items-center gap-2.5">
        <ThemeToggle compact={false} className="min-h-[40px]" />

        <Link
          to="/organizer/check-in"
          className="hidden sm:inline-flex items-center gap-2 min-h-[40px] px-3.5 py-1.5 rounded-full bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] hover:border-[#0369A1] text-xs font-semibold text-[var(--rx-text)] transition-colors"
        >
          <span className="w-2 h-2 rounded-full bg-[#047857] dark:bg-[#6EE7B7]" aria-hidden="true" />
          <span>Gate Scanner</span>
        </Link>

        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 cursor-pointer active:scale-95 transition-transform rounded-full"
            aria-label="Open organizer profile menu"
            aria-expanded={profileOpen}
          >
            <div
              data-photo-overlay="true"
              data-avatar-badge="true"
              className="w-10 h-10 rounded-full bg-[#181B22] border-2 border-[#0369A1] dark:border-[#38BDF8] text-white font-bold flex items-center justify-center text-xs"
            >
              {initials}
            </div>
          </button>

          {profileOpen && (
            <div
              className="animate-dropdown-in absolute right-0 mt-2 w-56 bg-[var(--rx-card)] text-[var(--rx-text)] rounded-2xl shadow-2xl border border-[var(--rx-card-border)] py-2 z-50"
              onClick={() => setProfileOpen(false)}
            >
              <div className="px-4 py-2 border-b border-[var(--rx-divider)]">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--rx-muted)]">
                  Organizer Profile
                </p>
                <p className="text-sm font-bold truncate text-[var(--rx-text)] mt-0.5">
                  {user?.fullName || 'User'}
                </p>
                <p className="text-xs text-[var(--rx-muted)] truncate">{user?.email}</p>
              </div>

              <Link
                to="/"
                className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-[var(--rx-text)] hover:bg-[var(--rx-card-subtle)]"
              >
                <ExternalLink className="w-4 h-4 text-[#0369A1] dark:text-[#38BDF8]" /> Customer Storefront
              </Link>

              <div className="border-t border-[var(--rx-divider)] my-1" />

              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
