import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Logo from './Logo';
import { useTheme } from '../../context/ThemeContext';

export default function Footer() {
  const { isDark } = useTheme();

  return (
    <footer
      className={`relative z-10 ${
        isDark
          ? '-mt-12 pt-20 pb-10 bg-gradient-to-b from-transparent via-[#05070C]/90 via-[25%] to-[#030406] text-slate-300'
          : 'pt-16 pb-10 bg-slate-50 border-t border-slate-200 text-slate-700'
      }`}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b items-start ${
            isDark ? 'border-white/10' : 'border-slate-900/12'
          }`}
        >
          {/* Col 1: Brand Info */}
          <div className="md:col-span-4 space-y-3">
            <Logo className="mb-2" />
            <p className={`text-sm leading-relaxed max-w-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Stage-side ticketing for live music, comedy, sports, and festivals across India.
            </p>
            <div className="flex gap-3">
              <a href="#" className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                isDark ? 'bg-white/[0.06] border-white/10 text-slate-200 hover:text-white hover:bg-white/[0.12]' : 'bg-white border-slate-200 text-slate-700 hover:text-[#D9381E] hover:bg-[#D9381E]/10'
              }`} aria-label="Instagram">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.071 3.252.144 4.771 1.691 4.919 4.528.099 2.362-.584 3.876-1.532 5.126-.199.262-.417.492-.658.684-1.13.897-2.588 1.406-4.123 1.406-1.163 0-2.228-.288-3.18-.748-1.071-.52-1.737-1.425-1.829-2.6-.046-.628.074-1.295.33-1.81.584-1.177 1.625-1.849 2.829-1.849 1.063 0 1.822.438 2.273 1.034.41.539.626 1.095.626 1.76 0 .697-.262 1.328-.719 1.773-.485.475-1.275.78-2.196.78-1.206 0-2.09-.548-2.418-1.288-.341-.77-.33-1.757.074-2.547.708-1.373 2.045-2.154 3.437-2.154 1.433 0 2.724.722 3.282 1.31.405.426.662.977.662 1.58 0 .653-.233 1.195-.595 1.598-.496.549-1.342.92-2.31.92-1.357 0-2.332-.64-2.73-1.424-.356-.701-.414-1.377-.13-1.955.666-1.354 2.205-2.177 3.607-2.177M9.193 10.287c1.033-.863 2.53-.863 3.564 0 .98.82 1.472 2.018 1.472 3.297 0 1.28-.492 2.478-1.473 3.298-1.033.862-2.53.862-3.564 0-.98-.82-1.472-2.018-1.472-3.298 0-1.28.492-2.478 1.473-3.297zM12 6.823c-1.709 0-2.842.85-3.076 2.34-.034.213-.052.41-.052.618 0 .208.018.406.052.618.234 1.49 1.367 2.34 3.076 2.34 1.709 0 2.842-.85 3.076-2.34.034-.212.052-.41.052-.618 0-.208-.017-.406-.052-.618-.234-1.49-1.367-2.34-3.076-2.34z"/></svg>
              </a>
              <a href="#" className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                isDark ? 'bg-white/[0.06] border-white/10 text-slate-200 hover:text-white hover:bg-white/[0.12]' : 'bg-white border-slate-200 text-slate-700 hover:text-[#D9381E] hover:bg-[#D9381E]/10'
              }`} aria-label="Twitter">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231z"/></svg>
              </a>
              <a href="#" className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                isDark ? 'bg-white/[0.06] border-white/10 text-slate-200 hover:text-white hover:bg-white/[0.12]' : 'bg-white border-slate-200 text-slate-700 hover:text-[#D9381E] hover:bg-[#D9381E]/10'
              }`} aria-label="Facebook">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.088 3.143 9.426 7.544 11.002v-8.285h-2.946v-2.868h2.946v-1.592c0-2.73 1.494-4.392 4.264-4.392 1.424 0 2.407.096 2.648.158v3.063h-1.82c-1.477 0-1.794.717-1.794 1.444v1.784h3.43l-.467 2.868h-2.963v6.01h4.963c2.402 0 4.592-1.328 4.592-3.563v-3.35c0-.148-.01-.284-.025-.426l.003-.001c.013-.693.116-1.396-.223-2.01z"/></svg>
              </a>
            </div>
          </div>

          {/* Col 2: Explore */}
          <div className="md:col-span-3 space-y-2.5">
            <h4 className={`text-xs font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
              Explore
            </h4>
            <ul className={`grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <li>
                <Link to="/events" className="hover:text-[#FF4D2D] transition-colors">
                  All Events
                </Link>
              </li>
              <li>
                <Link to="/events?category=concerts" className="hover:text-[#FF4D2D] transition-colors">
                  Concerts
                </Link>
              </li>
              <li>
                <Link to="/events?category=festivals" className="hover:text-[#FF4D2D] transition-colors">
                  Festivals
                </Link>
              </li>
              <li>
                <Link to="/events?category=comedy" className="hover:text-[#FF4D2D] transition-colors">
                  Comedy
                </Link>
              </li>
              <li>
                <Link to="/events?category=sports" className="hover:text-[#FF4D2D] transition-colors">
                  Sports
                </Link>
              </li>
              <li>
                <Link to="/events?category=workshops" className="hover:text-[#FF4D2D] transition-colors">
                  Workshops
                </Link>
              </li>
              <li className="col-span-2">
                <Link to="/events?category=arts" className="hover:text-[#FF4D2D] transition-colors">
                  Arts &amp; Culture
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Account & Gate */}
          <div className="md:col-span-2 space-y-2.5">
            <h4 className={`text-xs font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
              Account
            </h4>
            <ul className={`space-y-1.5 text-xs sm:text-sm ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
              <li>
                <Link to="/my-tickets" className="hover:text-[#38BDF8] transition-colors">
                  My Tickets
                </Link>
              </li>
              <li>
                <Link to="/my-bookings" className="hover:text-[#38BDF8] transition-colors">
                  My Bookings
                </Link>
              </li>
              <li>
                <Link to="/organizer" className="hover:text-[#D2F45A] transition-colors">
                  Organizer Studio
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 4: Host CTA */}
          <div className="md:col-span-3 space-y-3">
            <h4 className={`text-xs font-mono font-semibold uppercase tracking-wider ${isDark ? 'text-white' : 'text-slate-950'}`}>
              Host an Event
            </h4>
            <p className={`text-sm leading-relaxed ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              Create, promote, and sell tickets in minutes with live QR check-in.
            </p>
            <div className="flex items-center gap-2.5">
              <Link
                to="/organizer/events/new"
                data-photo-overlay="true"
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl bg-gradient-to-r from-[#FF4D2D] to-[#D9381E] hover:from-[#FF6246] hover:to-[#E63E20] text-white text-sm font-semibold transition-all active:scale-95 shadow-[0_0_20px_rgba(255,77,45,0.28)] whitespace-nowrap"
              >
                <span>Create Event</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/events"
                className={`inline-flex items-center px-4 py-3 rounded-xl border text-sm font-semibold transition-all active:scale-95 whitespace-nowrap ${
                  isDark
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-slate-200 hover:border-[#38BDF8] hover:text-white'
                    : 'bg-white/80 hover:bg-white border-slate-900/15 text-slate-800 hover:border-[#D9381E] hover:text-[#D9381E]'
                }`}
              >
                Browse
              </Link>
            </div>
          </div>
        </div>

        <div className={`pt-6 flex flex-col sm:flex-row items-center justify-between text-xs gap-3 ${isDark ? 'text-slate-500' : 'text-slate-600'}`}>
          <p className="font-mono text-[11px]">© {new Date().getFullYear()} ReserveX. Verified live ticketing.</p>
          <div className="flex items-center gap-5 font-mono text-[11px]">
            <Link to="/events" className="hover:text-[#FF4D2D] transition-colors">
              Live Lineup
            </Link>
            <Link to="/my-tickets" className="hover:text-[#38BDF8] transition-colors">
              Ticket Wallet
            </Link>
            <Link to="/organizer" className="hover:text-[#D2F45A] transition-colors">
              Studio
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
