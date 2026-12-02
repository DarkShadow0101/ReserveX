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
    default: 'bg-[#EFEAFF] text-[#5B45D6] border-[#5B45D6]/15',
    published: 'bg-[#ECFACD] text-[#3F6212] border-[#3F6212]/15',
    confirmed: 'bg-[#ECFACD] text-[#3F6212] border-[#3F6212]/15',
    valid: 'bg-[#ECFACD] text-[#3F6212] border-[#3F6212]/15',
    draft: 'bg-[#FFEAD8] text-[#9A3412] border-[#9A3412]/15',
    pending: 'bg-[#FFEAD8] text-[#9A3412] border-[#9A3412]/15',
    pending_payment: 'bg-[#FFEAD8] text-[#9A3412] border-[#9A3412]/15',
    refund_pending: 'bg-[#FFEAD8] text-[#9A3412] border-[#9A3412]/15',
    refunded: 'bg-[#F1F3F9] text-[#334155] border-slate-300',
    cancelled: 'bg-rose-100 text-rose-800 border-rose-200',
    expired: 'bg-[#F1F3F9] text-[#475569] border-slate-300',
    used: 'bg-[#EFEAFF] text-[#5B45D6] border-[#5B45D6]/15',
    neutral: 'bg-[#F1F3F9] text-[#334155] border-slate-300',
    dark: 'bg-[#181B22] text-white border-white/15'
  };

  const darkVariants = {
    default: 'bg-[#A78BFA]/15 text-[#C4B5FD] border-[#A78BFA]/30',
    published: 'bg-[#D2F45A]/15 text-[#D2F45A] border-[#D2F45A]/30',
    confirmed: 'bg-[#D2F45A]/15 text-[#D2F45A] border-[#D2F45A]/30',
    valid: 'bg-[#D2F45A]/15 text-[#D2F45A] border-[#D2F45A]/30',
    draft: 'bg-[#F59E7A]/15 text-[#FDB294] border-[#F59E7A]/30',
    pending: 'bg-[#F59E7A]/15 text-[#FDB294] border-[#F59E7A]/30',
    pending_payment: 'bg-[#F59E7A]/15 text-[#FDB294] border-[#F59E7A]/30',
    refund_pending: 'bg-[#F59E7A]/15 text-[#FDB294] border-[#F59E7A]/30',
    refunded: 'bg-white/10 text-slate-300 border-white/15',
    cancelled: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    expired: 'bg-white/10 text-slate-300 border-white/15',
    used: 'bg-[#A78BFA]/15 text-[#C4B5FD] border-[#A78BFA]/30',
    neutral: 'bg-white/10 text-slate-300 border-white/15',
    dark: 'bg-[#090A0E] text-white border-white/15'
  };

  const dotColors = {
    published: resolvedTheme === 'light' ? 'bg-[#3F6212]' : 'bg-[#D2F45A]',
    confirmed: resolvedTheme === 'light' ? 'bg-[#3F6212]' : 'bg-[#D2F45A]',
    valid: resolvedTheme === 'light' ? 'bg-[#3F6212]' : 'bg-[#D2F45A]',
    draft: resolvedTheme === 'light' ? 'bg-[#9A3412]' : 'bg-[#F59E7A]',
    pending: resolvedTheme === 'light' ? 'bg-[#9A3412]' : 'bg-[#F59E7A]',
    pending_payment: resolvedTheme === 'light' ? 'bg-[#9A3412]' : 'bg-[#F59E7A]',
    refund_pending: resolvedTheme === 'light' ? 'bg-[#9A3412]' : 'bg-[#F59E7A]',
    refunded: 'bg-slate-400',
    cancelled: resolvedTheme === 'light' ? 'bg-rose-700' : 'bg-rose-400',
    expired: 'bg-slate-400',
    used: resolvedTheme === 'light' ? 'bg-[#5B45D6]' : 'bg-[#C4B5FD]',
    default: resolvedTheme === 'light' ? 'bg-[#5B45D6]' : 'bg-[#C4B5FD]',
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
