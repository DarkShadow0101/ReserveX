import React from 'react';
import { useTheme } from '../../context/ThemeContext';

export default function Badge({
  children,
  variant = 'default',
  dot = false,
  theme,
  className = ''
}) {
  const { isDark } = useTheme();
  const resolvedTheme = theme || (isDark ? 'dark' : 'light');
  const lightVariants = {
    default: 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1]/15',
    published: 'bg-[#D1FAE5] text-[#047857] border-[#047857]/15',
    confirmed: 'bg-[#D1FAE5] text-[#047857] border-[#047857]/15',
    valid: 'bg-[#D1FAE5] text-[#047857] border-[#047857]/15',
    draft: 'bg-[#FFEDD5] text-[#C2410C] border-[#C2410C]/15',
    pending: 'bg-[#FFEDD5] text-[#C2410C] border-[#C2410C]/15',
    pending_payment: 'bg-[#FFEDD5] text-[#C2410C] border-[#C2410C]/15',
    refund_pending: 'bg-[#FEF3C7] text-[#B45309] border-[#B45309]/15',
    refunded: 'bg-[#F1F5F9] text-[#334155] border-slate-300',
    cancelled: 'bg-[#FFE4E6] text-[#BE123C] border-[#BE123C]/15',
    expired: 'bg-[#F1F5F9] text-[#475569] border-slate-300',
    used: 'bg-[#E0F2FE] text-[#0369A1] border-[#0369A1]/15',
    neutral: 'bg-[#F1F5F9] text-[#334155] border-slate-300',
    dark: 'bg-[#181B22] text-white border-white/15'
  };

  const darkVariants = {
    default: 'bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/30',
    published: 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/30',
    confirmed: 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/30',
    valid: 'bg-[#34D399]/15 text-[#6EE7B7] border-[#34D399]/30',
    draft: 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/30',
    pending: 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/30',
    pending_payment: 'bg-[#FB923C]/15 text-[#FDBA74] border-[#FB923C]/30',
    refund_pending: 'bg-[#FBBF24]/15 text-[#FDE047] border-[#FBBF24]/30',
    refunded: 'bg-white/10 text-slate-300 border-white/15',
    cancelled: 'bg-[#FB7185]/15 text-[#FDA4AF] border-[#FB7185]/30',
    expired: 'bg-white/10 text-slate-300 border-white/15',
    used: 'bg-[#38BDF8]/15 text-[#7DD3FC] border-[#38BDF8]/30',
    neutral: 'bg-white/10 text-slate-300 border-white/15',
    dark: 'bg-[#090A0E] text-white border-white/15'
  };

  const dotColors = {
    published: resolvedTheme === 'light' ? 'bg-[#047857]' : 'bg-[#6EE7B7]',
    confirmed: resolvedTheme === 'light' ? 'bg-[#047857]' : 'bg-[#6EE7B7]',
    valid: resolvedTheme === 'light' ? 'bg-[#047857]' : 'bg-[#6EE7B7]',
    draft: resolvedTheme === 'light' ? 'bg-[#C2410C]' : 'bg-[#FDBA74]',
    pending: resolvedTheme === 'light' ? 'bg-[#C2410C]' : 'bg-[#FDBA74]',
    pending_payment: resolvedTheme === 'light' ? 'bg-[#C2410C]' : 'bg-[#FDBA74]',
    refund_pending: resolvedTheme === 'light' ? 'bg-[#B45309]' : 'bg-[#FDE047]',
    refunded: 'bg-slate-400',
    cancelled: resolvedTheme === 'light' ? 'bg-[#BE123C]' : 'bg-[#FDA4AF]',
    expired: 'bg-slate-400',
    used: resolvedTheme === 'light' ? 'bg-[#0369A1]' : 'bg-[#7DD3FC]',
    default: resolvedTheme === 'light' ? 'bg-[#0369A1]' : 'bg-[#7DD3FC]',
    neutral: 'bg-slate-400',
    dark: 'bg-white'
  };

  const key = String(variant || 'default').toLowerCase();
  const palette = resolvedTheme === 'light' ? lightVariants : darkVariants;
  const v = palette[key] || palette.default;
  const d = dotColors[key] || dotColors.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${v} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${d}`} />}
      {children}
    </span>
  );
}
