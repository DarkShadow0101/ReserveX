/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#060709',
          dark: '#050507',
          sidebar: '#090A0E',
          surface: '#101219',
          card: '#141720',
          purple: '#8B5CF6',
          indigo: '#6366F1',
          cyan: '#22D3EE',
          accent: '#A855F7',
          glow: '#6366F1',
        },
        warm: {
          50: '#F4F1EA',
          100: '#EAE5DB',
          200: '#D8D1C4',
          300: '#B5ADA0',
          800: '#1D1E24',
          900: '#0D0E12',
        }
      },
      fontFamily: {
        display: ['"Inter"', '"Antonio"', 'Impact', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"Inter"', '"Schibsted Grotesk"', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'soft': '0 4px 20px -2px rgba(0, 0, 0, 0.35), 0 2px 6px -1px rgba(0, 0, 0, 0.25)',
        'card': '0 14px 36px -6px rgba(0, 0, 0, 0.55), 0 4px 12px -2px rgba(0, 0, 0, 0.35)',
        'glow': '0 0 40px rgba(99, 102, 241, 0.35), 0 0 80px rgba(34, 211, 238, 0.15)',
        'glow-purple': '0 0 40px rgba(168, 85, 247, 0.35)',
        'glow-cyan': '0 0 40px rgba(34, 211, 238, 0.35)',
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic': 'conic-gradient(from 225deg, #6366f1, #a855f7, #22d3ee, #6366f1)',
        'gradient-orbs': 'radial-gradient(circle at 50% 0%, rgba(99, 102, 241, 0.15), transparent 40%), radial-gradient(circle at 100% 100%, rgba(34, 211, 238, 0.12), transparent 40%), radial-gradient(circle at 0% 100%, rgba(168, 85, 247, 0.1), transparent 35%)',
      },
      animation: {
        'reveal': 'reveal 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'float': 'float 6s ease-in-out infinite',
        'pulse-glow': 'pulse-glow 4s ease-in-out infinite',
        'orb-drift': 'orb-drift 8s ease-in-out infinite',
      },
      keyframes: {
        reveal: {
          '0%': { opacity: '0', transform: 'translateY(30px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-16px)' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.4', transform: 'scale(1)' },
          '50%': { opacity: '0.8', transform: 'scale(1.15)' },
        },
        'orb-drift': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(30px, -40px) scale(1.1)' },
          '66%': { transform: 'translate(-20px, 30px) scale(0.9)' },
        },
      },
    },
  },
  plugins: [],
}
