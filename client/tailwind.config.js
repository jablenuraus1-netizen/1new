/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: '#0F172A',
          teal: '#0D9488',
          'teal-hover': '#0F766E',
          'teal-soft': '#CCFBF1',
        },
        canvas: {
          light: '#F4F6F9',
          dark: '#0B1120',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#111827',
        },
        kpi: {
          butter: '#FEF3C7',
          sky: '#E0F2FE',
          aqua: '#CCFBF1',
          lime: '#ECFCCB',
        },
      },
      borderRadius: {
        card: '14px',
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
