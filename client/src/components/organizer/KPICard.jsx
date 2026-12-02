import React from 'react';
import { useTheme } from '../../context/ThemeContext';

const TONE_MAP = {
  peach: {
    lightIcon: 'bg-[#FFEAD8] text-[#9A3412] border-[#9A3412]/15',
    darkIcon: 'bg-[#F59E7A]/15 text-[#FDB294] border-[#F59E7A]/30',
    lightChip: 'bg-[#FFEAD8] text-[#9A3412]',
    darkChip: 'bg-[#F59E7A]/15 text-[#FDB294]'
  },
  lime: {
    lightIcon: 'bg-[#ECFACD] text-[#3F6212] border-[#3F6212]/15',
    darkIcon: 'bg-[#D2F45A]/15 text-[#D2F45A] border-[#D2F45A]/30',
    lightChip: 'bg-[#ECFACD] text-[#3F6212]',
    darkChip: 'bg-[#D2F45A]/15 text-[#D2F45A]'
  },
  lavender: {
    lightIcon: 'bg-[#EFEAFF] text-[#5B45D6] border-[#5B45D6]/15',
    darkIcon: 'bg-[#A78BFA]/15 text-[#C4B5FD] border-[#A78BFA]/30',
    lightChip: 'bg-[#EFEAFF] text-[#5B45D6]',
    darkChip: 'bg-[#A78BFA]/15 text-[#C4B5FD]'
  },
  neutral: {
    lightIcon: 'bg-[#F1F3F9] text-[#334155] border-slate-300/60',
    darkIcon: 'bg-white/[0.08] text-slate-200 border-white/15',
    lightChip: 'bg-[#F1F3F9] text-[#334155]',
    darkChip: 'bg-white/[0.08] text-slate-300'
  }
};

export default function KPICard({
  title,
  value,
  trend,
  icon: Icon,
  tone = 'lavender',
  chipTone,
  elevated = false
}) {
  const { isDark } = useTheme();
  const iconPalette = TONE_MAP[tone] || TONE_MAP.lavender;
  const resolvedChipTone = chipTone || (trend?.startsWith('+') || trend?.includes('paid') ? 'lime' : 'neutral');
  const chipPalette = TONE_MAP[resolvedChipTone] || TONE_MAP.neutral;

  return (
    <div
      className={`${
        elevated ? 'rx-panel-elevated' : 'rx-panel'
      } rounded-2xl p-4 flex flex-col justify-between gap-2.5 transition-colors`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--rx-muted)]">
          {title}
        </span>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${
              isDark ? iconPalette.darkIcon : iconPalette.lightIcon
            }`}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <h3 className="text-xl sm:text-2xl font-extrabold text-[var(--rx-text)] tracking-tight font-mono">
        {value}
      </h3>

      {trend && (
        <div className="pt-2 border-t border-[var(--rx-divider)]">
          <span
            className={`inline-block text-xs font-bold px-2.5 py-0.5 rounded-full ${
              isDark ? chipPalette.darkChip : chipPalette.lightChip
            }`}
          >
            {trend}
          </span>
        </div>
      )}
    </div>
  );
}
