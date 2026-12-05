/**
 * tailwind.config.ts
 * The design tokens for the whole app live here, so every page uses the same palette,
 * font, radius and shadow:
 *   - primary: deep blue #1E3A8A (the only brand color)
 *   - status colors carry meaning only: healthy=green, low=amber, out=red, overstock=purple
 *   - Inter font, 12px card radius, subtle card shadow
 * Tailwind's default spacing scale is already 4px-based; we stick to the even steps
 * (2 = 8px, 4 = 16px, 6 = 24px ...) to get a consistent 8px rhythm.
 */
import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#EFF6FF',
          100: '#DBEAFE',
          200: '#BFDBFE',
          500: '#3B82F6',
          600: '#2563EB',
          700: '#1D4ED8',
          800: '#1E40AF',
          900: '#1E3A8A',
          DEFAULT: '#1E3A8A',
        },
        canvas: '#F8FAFC', // page background (slate-50)
        status: {
          healthy: '#15803D', // green-700: AA contrast on white
          low: '#B45309', // amber-700
          out: '#B91C1C', // red-700
          over: '#7E22CE', // purple-700
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        // Type scale from the design brief.
        'page-title': ['24px', { lineHeight: '32px', fontWeight: '600' }],
        section: ['18px', { lineHeight: '28px', fontWeight: '600' }],
        body: ['14px', { lineHeight: '20px' }],
      },
      borderRadius: {
        card: '12px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(15 23 42 / 0.04), 0 1px 3px 0 rgb(15 23 42 / 0.06)',
      },
    },
  },
  plugins: [],
} satisfies Config;
