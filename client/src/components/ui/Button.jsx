import React from 'react';
import { Loader2 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

export default function Button({
  children,
  type = 'button',
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  className = '',
  onClick,
  ...props
}) {
  const { isDark } = useTheme();

  const baseStyles =
    'inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer active:scale-[0.97] active:translate-y-[1px] select-none';

  const variants = {
    primary: isDark
      ? 'bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-600 hover:from-indigo-400 hover:via-indigo-500 hover:to-purple-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.35)] btn-shine'
      : 'bg-gradient-to-r from-indigo-500 via-indigo-600 to-purple-600 hover:from-indigo-400 hover:via-indigo-500 hover:to-purple-500 text-white shadow-[0_0_20px_rgba(99,102,241,0.35)] btn-shine',
    secondary: isDark
      ? 'bg-white/[0.08] hover:bg-white/[0.15] text-[#F4F1EA] border border-white/10'
      : 'bg-slate-900/[0.07] hover:bg-slate-900/[0.12] text-slate-900 border border-slate-900/12',
    outline: isDark
      ? 'border border-indigo-500/40 hover:border-indigo-400 bg-transparent hover:bg-indigo-500/10 text-indigo-300 hover:text-white'
      : 'border border-indigo-500/40 hover:border-indigo-400 bg-transparent hover:bg-indigo-500/10 text-indigo-600 hover:text-indigo-800',
    ghost: isDark
      ? 'hover:bg-white/[0.08] text-slate-300 hover:text-white'
      : 'hover:bg-slate-900/[0.06] text-slate-600 hover:text-slate-950',
    dark: isDark
      ? 'bg-[#090A0E] hover:bg-[#12151E] text-[#F4F1EA] border border-white/15'
      : 'bg-[#11131B] hover:bg-[#1E2230] text-white border border-slate-900/20',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white focus-visible:ring-rose-500',
    coral: 'bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-500 hover:to-orange-500 text-white',
    lime: 'bg-[#D2F45A] hover:bg-[#DCF874] text-[#14171D] font-bold border border-[#14171D]/10 focus-visible:ring-[#0369A1]',
    ink: isDark
      ? 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0B0D13] font-bold focus-visible:ring-[#38BDF8]'
      : 'bg-[#181B22] hover:bg-[#262B36] text-white font-bold focus-visible:ring-[#0369A1]',
    sky: isDark
      ? 'bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#0B0D13] font-bold'
      : 'bg-[#0369A1] hover:bg-[#0284C7] text-white font-bold',
    tangerine: isDark
      ? 'bg-[#FDBA74] hover:bg-[#FED7AA] text-[#14171D] font-bold'
      : 'bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold',
    ivory: isDark
      ? 'bg-[#F4F1EA] hover:bg-white text-[#060709]'
      : 'bg-[#11131B] hover:bg-[#1E2230] text-white'
  };

  const sizes = {
    sm: 'text-xs px-3 py-1.5 rounded-lg gap-1.5',
    md: 'text-sm px-4 py-2 rounded-xl gap-2',
    lg: 'text-base px-6 py-3 rounded-xl gap-2.5 font-semibold',
    pill: 'text-sm px-5 py-2.5 rounded-full gap-2 font-semibold',
    icon: 'p-2 rounded-xl'
  };

  const isSolidColor = ['primary', 'dark', 'danger', 'coral', 'ink', 'sky', 'tangerine', 'ivory'].includes(variant);

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      data-photo-overlay={isSolidColor ? 'true' : undefined}
      className={`${baseStyles} ${isDark ? 'focus-visible:ring-offset-[#060709]' : 'focus-visible:ring-offset-[#F8FAFC]'} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
