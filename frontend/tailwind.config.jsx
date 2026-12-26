/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        maritime: {
          dark:       '#070D1E',
          darker:     '#040810',
          card:       '#1C2541',
          card2:      '#111827',
          border:     '#3A506B',
          accent:     '#00F0FF',
          accentGlow: 'rgba(0, 240, 255, 0.25)',
          accent2:    '#00BFFF',
          warning:    '#FFB703',
          danger:     '#FF0055',
          dangerSoft: 'rgba(255,0,85,0.15)',
          success:    '#06D6A0',
          successSoft:'rgba(6,214,160,0.12)',
          cyan:       '#48CAE4',
          navy:       '#03045E',
          purple:     '#9D4EDD',
          orange:     '#FF5400',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        'grid-maritime': 'linear-gradient(rgba(58,80,107,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(58,80,107,0.15) 1px, transparent 1px)',
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
      },
      backgroundSize: {
        'grid': '40px 40px',
      },
      animation: {
        'ping-slow':     'ping 2.5s cubic-bezier(0,0,0.2,1) infinite',
        'spin-slow':     'spin 8s linear infinite',
        'scan':          'scanline 4s linear infinite',
        'float':         'float 6s ease-in-out infinite',
        'glow-pulse':    'glowPulse 2s ease-in-out infinite',
        'slide-in-left': 'slideInLeft 0.4s ease-out',
        'slide-in-up':   'slideInUp 0.35s ease-out',
        'fade-in':       'fadeIn 0.4s ease-out',
        'vessel-move':   'vesselMove 0.8s ease-in-out',
        'counter-up':    'counterUp 0.6s ease-out',
        'border-glow':   'borderGlow 3s ease-in-out infinite',
        'radar-sweep':   'radarSweep 4s linear infinite',
      },
      keyframes: {
        scanline: {
          '0%':   { backgroundPosition: '0 0' },
          '100%': { backgroundPosition: '0 40px' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%':      { transform: 'translateY(-8px)' },
        },
        glowPulse: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(0,240,255,0.3)' },
          '50%':      { boxShadow: '0 0 24px rgba(0,240,255,0.7), 0 0 48px rgba(0,240,255,0.3)' },
        },
        slideInLeft: {
          from: { transform: 'translateX(-20px)', opacity: '0' },
          to:   { transform: 'translateX(0)',      opacity: '1' },
        },
        slideInUp: {
          from: { transform: 'translateY(16px)', opacity: '0' },
          to:   { transform: 'translateY(0)',    opacity: '1' },
        },
        fadeIn: {
          from: { opacity: '0' },
          to:   { opacity: '1' },
        },
        vesselMove: {
          '0%':   { transform: 'scale(1)' },
          '50%':  { transform: 'scale(1.15)' },
          '100%': { transform: 'scale(1)' },
        },
        counterUp: {
          from: { transform: 'translateY(20px)', opacity: '0' },
          to:   { transform: 'translateY(0)',    opacity: '1' },
        },
        borderGlow: {
          '0%, 100%': { borderColor: 'rgba(0,240,255,0.3)' },
          '50%':      { borderColor: 'rgba(0,240,255,0.8)' },
        },
        radarSweep: {
          '0%':   { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
      },
      boxShadow: {
        'glow-cyan':   '0 0 20px rgba(0,240,255,0.4), 0 0 40px rgba(0,240,255,0.2)',
        'glow-red':    '0 0 20px rgba(255,0,85,0.4),  0 0 40px rgba(255,0,85,0.2)',
        'glow-green':  '0 0 20px rgba(6,214,160,0.4), 0 0 40px rgba(6,214,160,0.2)',
        'glow-amber':  '0 0 20px rgba(255,183,3,0.4), 0 0 40px rgba(255,183,3,0.2)',
        'inner-cyan':  'inset 0 0 30px rgba(0,240,255,0.05)',
        'card':        '0 4px 24px rgba(0,0,0,0.4)',
        'card-lg':     '0 8px 48px rgba(0,0,0,0.6)',
      },
    },
  },
  plugins: [],
}
