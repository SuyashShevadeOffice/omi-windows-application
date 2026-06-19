import type { Config } from 'tailwindcss'

export default {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        white: ({ opacityValue }: { opacityValue?: string | number }) =>
          opacityValue ? `rgba(var(--white-color-rgb), ${opacityValue})` : `rgb(var(--white-color-rgb))`,
        black: ({ opacityValue }: { opacityValue?: string | number }) =>
          opacityValue ? `rgba(var(--black-color-rgb), ${opacityValue})` : `rgb(var(--black-color-rgb))`,
        bg: {
          primary: 'transparent',
          secondary: 'transparent',
          tertiary: 'transparent',
          quaternary: 'transparent',
          color: 'transparent'
        },
        text: {
          primary: 'rgba(var(--text-primary-rgb), 0.95)',
          secondary: 'rgba(var(--text-secondary-rgb), 0.72)',
          tertiary: 'rgba(var(--text-tertiary-rgb), 0.48)',
          quaternary: 'rgba(var(--text-quaternary-rgb), 0.32)'
        },
        purple: {
          primary: 'rgba(var(--text-primary-rgb), 0.9)',
          secondary: 'rgba(var(--text-secondary-rgb), 0.75)',
          accent: 'rgba(var(--text-tertiary-rgb), 0.6)',
          light: 'rgba(var(--text-primary-rgb), 0.95)'
        },
        signal: {
          record: 'rgba(var(--text-primary-rgb), 0.9)',
          recordDim: 'rgba(var(--text-primary-rgb), 0.2)'
        },
        success: 'rgba(var(--text-primary-rgb), 0.85)',
        warning: 'rgba(var(--text-primary-rgb), 0.65)',
        error: 'rgba(var(--text-primary-rgb), 0.75)',
        info: 'rgba(var(--text-primary-rgb), 0.72)'
      },
      fontFamily: {
        display: [
          '"SF Pro Display"',
          '"SF Pro Text"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI Variable"',
          'system-ui',
          'sans-serif'
        ],
        body: [
          '"SF Pro Display"',
          '"SF Pro Text"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI Variable"',
          'system-ui',
          'sans-serif'
        ]
      },
      backdropBlur: {
        glass: '24px',
        'glass-lg': '48px'
      },
      boxShadow: {
        glass: '0 8px 32px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
        'glass-hover':
          '0 12px 40px rgba(0, 0, 0, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.14)'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(6px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' }
        },
        pulseRing: {
          '0%, 100%': { transform: 'scale(1)', opacity: '0.4' },
          '50%': { transform: 'scale(1.12)', opacity: '0.15' }
        }
      },
      animation: {
        'fade-in': 'fadeIn 0.4s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 2s ease-in-out infinite',
        'pulse-ring': 'pulseRing 2s ease-in-out infinite'
      }
    }
  },
  plugins: []
} satisfies Config
