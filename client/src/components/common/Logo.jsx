import React from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';

export default function Logo({ light, className = '' }) {
  const { isDark } = useTheme();
  const useLightText = typeof light === 'boolean' ? light : isDark;
  const strokeColor = useLightText ? '#FFFFFF' : '#161922';
  const accentColor = useLightText ? '#D2F45A' : '#4D7C0F';
  const tearColor = useLightText ? '#94A3B8' : '#64748B';

  return (
    <Link
      to="/"
      className={`group inline-flex items-center gap-2.5 font-sans font-bold tracking-tight select-none transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 ${
        useLightText ? 'focus-visible:ring-[#D2F45A]' : 'focus-visible:ring-[#5B45D6]'
      } rounded-lg ${className}`}
    >
      {/* Bespoke Perforated Ticket-Stub Monogram */}
      <svg
        width="32"
        height="24"
        viewBox="0 0 32 24"
        fill="none"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-200 group-hover:scale-105"
      >
        <path
          d="M5 3.5H27C28.105 3.5 29 4.395 29 5.5V9C27.343 9 26 10.343 26 12C26 13.657 27.343 15 29 15V18.5C29 19.605 28.105 20.5 27 20.5H5C3.895 20.5 3 19.605 3 18.5V15C4.657 15 6 13.657 6 12C6 10.343 4.657 9 3 9V5.5C3 4.395 3.895 3.5 5 3.5Z"
          stroke={strokeColor}
          strokeWidth="2"
        />
        <line
          x1="10.5"
          y1="6.5"
          x2="10.5"
          y2="17.5"
          stroke={tearColor}
          strokeWidth="1.5"
          strokeDasharray="2 2"
          strokeLinecap="round"
        />
        <path
          d="M14.5 8.5L22 15.5"
          stroke={strokeColor}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M22 8.5L14.5 15.5"
          stroke={accentColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span className="inline-flex items-baseline text-lg sm:text-xl tracking-[-0.03em]">
        <span className={useLightText ? 'text-white' : 'text-[#161922]'}>Reserve</span>
        <span className="font-extrabold" style={{ color: accentColor }}>
          X
        </span>
      </span>
    </Link>
  );
}
