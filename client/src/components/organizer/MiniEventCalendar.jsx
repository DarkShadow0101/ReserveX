import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

export default function MiniEventCalendar({ events = [], isDemo = false }) {
  const { isDark } = useTheme();
  const initialDate = useMemo(() => {
    const firstDated = events.find((ev) => ev.startsAt);
    return firstDated ? new Date(firstDated.startsAt) : new Date();
  }, [events]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDay, setSelectedDay] = useState(initialDate.getDate());

  const eventsByDay = useMemo(() => {
    const map = {};
    events.forEach((ev) => {
      if (ev.startsAt) {
        const dt = new Date(ev.startsAt);
        if (!Number.isNaN(dt.getTime()) && dt.getFullYear() === viewYear && dt.getMonth() === viewMonth) {
          const day = dt.getDate();
          if (!map[day]) {
            map[day] = `${ev.title}${ev.venue ? `, ${ev.venue}` : ''}`;
          }
        }
      } else if (isDemo && ev.demoDay) {
        const now = new Date();
        if (viewYear === now.getFullYear() && viewMonth === now.getMonth()) {
          map[ev.demoDay] = ev.title;
        }
      }
    });
    return map;
  }, [events, viewYear, viewMonth, isDemo]);

  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const shortMonth = MONTH_NAMES[viewMonth].slice(0, 3);
  const selectedEventText = eventsByDay[selectedDay] || null;

  const handlePrev = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNext = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const blanks = Array.from({ length: firstDayOfWeek });
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  return (
    <div className="rx-panel rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous month"
          className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-xl bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] text-[var(--rx-muted)] hover:text-[var(--rx-text)] flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-xs font-bold text-[var(--rx-text)]">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </span>
        <button
          type="button"
          onClick={handleNext}
          aria-label="Next month"
          className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-xl bg-[var(--rx-control-bg)] border border-[var(--rx-control-border)] text-[var(--rx-muted)] hover:text-[var(--rx-text)] flex items-center justify-center cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 text-center text-xs font-bold text-[var(--rx-muted)] mb-2">
        <span>S</span>
        <span>M</span>
        <span>T</span>
        <span>W</span>
        <span>T</span>
        <span>F</span>
        <span>S</span>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center text-xs font-mono">
        {blanks.map((_, idx) => (
          <span key={`b-${idx}`} />
        ))}
        {days.map((day) => {
          const hasEvent = Boolean(eventsByDay[day]);
          const isSelected = day === selectedDay;
          let cls = isDark
            ? 'text-slate-300 hover:bg-white/10'
            : 'text-slate-700 hover:bg-slate-200/70';

          if (isSelected) {
            cls = isDark
              ? 'bg-[#38BDF8] text-[#0B0D13] font-extrabold'
              : 'bg-[#0369A1] text-white font-extrabold';
          } else if (hasEvent) {
            cls = isDark
              ? 'bg-[#FB923C]/20 text-[#FDBA74] font-bold hover:bg-[#FB923C]/30'
              : 'bg-[#FFEDD5] text-[#C2410C] font-bold hover:bg-[#FED7AA]';
          }

          return (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
              data-photo-overlay={isSelected ? 'true' : undefined}
              aria-label={`${shortMonth} ${day}${hasEvent ? `: ${eventsByDay[day]}` : ''}`}
              className={`min-w-[34px] min-h-[34px] md:w-8 md:h-8 mx-auto rounded-full flex items-center justify-center transition-colors cursor-pointer ${cls}`}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-2.5 border-t border-[var(--rx-divider)] flex items-center justify-between gap-2 text-xs">
        {selectedEventText ? (
          <>
            <span className="font-semibold text-[var(--rx-text)] truncate">
              {selectedEventText}
            </span>
            <span
              className={`font-bold shrink-0 ${
                isDark ? 'text-[#7DD3FC]' : 'text-[#0369A1]'
              }`}
            >
              {shortMonth} {selectedDay}
            </span>
          </>
        ) : (
          <span className="text-[var(--rx-muted)]">
            {shortMonth} {selectedDay}: No scheduled events
          </span>
        )}
      </div>
    </div>
  );
}
