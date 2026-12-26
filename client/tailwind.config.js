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
          light: '#F8FAFC',
          dark: '#090E1A',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#0F172A',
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
          'Noto Sans Bengali',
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
