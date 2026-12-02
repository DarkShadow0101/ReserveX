import React from 'react';
import { useTheme } from '../../context/ThemeContext';

const TONE_MAP = {
  tangerine: {
    lightIcon: 'bg-[#FFEDD5] text-[#C2410C] border-[#C2410C]/15',
    darkIcon: 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/30',
    lightChip: 'bg-[#FFEDD5] text-[#C2410C]',
    darkChip: 'bg-[#FB923C]/15 text-[#FDBA74]'
  },
  mint: {
    lightIcon: 'bg-[#D1FAE5] text-[#047857] border-[#047857]/15',
    darkIcon: 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/30',
    lightChip: 'bg-[#D1FAE5] text-[#047857]',
    darkChip: 'bg-[#34D399]/15 text-[#6EE7B7]'
  },
  sky: {
    lightIcon: 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1]/15',
    darkIcon: 'bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/30',
    lightChip: 'bg-[#E0F2FE] text-[#0369A1]',
    darkChip: 'bg-[#38BDF8]/15 text-[#7DD3FC]'
  },
  rose: {
    lightIcon: 'bg-[#FFE4E6] text-[#BE123C] border-[#BE123C]/15',
    darkIcon: 'bg-[#FB7185]/15 text-[#FDA4AF] border-[#FB7185]/30',
    lightChip: 'bg-[#FFE4E6] text-[#BE123C]',
    darkChip: 'bg-[#FB7185]/15 text-[#FDA4AF]'
  },
  amber: {
    lightIcon: 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/15',
    darkIcon: 'bg-[#FBBF24]/15 text-[#FDE047] border-[#FBBF24]/30',
    lightChip: 'bg-[#FEF3C7] text-[#B45309]',
    darkChip: 'bg-[#FBBF24]/15 text-[#FDE047]'
  },
  neutral: {
    lightIcon: 'bg-[#F1F5F9] text-[#334155] border-slate-300/60',
    darkIcon: 'bg-white/[0.08] text-slate-200 border-white/15',
    lightChip: 'bg-[#F1F5F9] text-[#334155]',
    darkChip: 'bg-white/[0.08] text-slate-300'
  }
};

export default function KPICard({
  title,
  value,
  trend,
  icon: Icon,
  tone = 'sky',
  chipTone,
  elevated = false
}) {
  const { isDark } = useTheme();
  const iconPalette = TONE_MAP[tone] || TONE_MAP.sky;
  const resolvedChipTone = chipTone || (trend?.startsWith('+') || trend?.includes('paid') ? 'mint' : 'neutral');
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
