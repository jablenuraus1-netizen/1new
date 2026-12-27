/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        aurora: {
          obsidian: '#08090D',
          graphite: '#12141B',
          titanium: '#A7A9B1',
          pure: '#F5F5F7',
          blue: '#2997FF',
          violet: '#A78BFA',
          silver: '#D8DCE5',
        },
        brand: {
          navy: '#08090D',
          teal: '#2997FF',
          'teal-hover': '#1A82E2',
          'teal-soft': '#EBF5FF',
        },
        canvas: {
          light: '#F5F5F7',
          dark: '#08090D',
        },
        surface: {
          light: '#FFFFFF',
          dark: '#12141B',
        },
        kpi: {
          butter: '#FEF3C7',
          sky: '#E0F2FE',
          aqua: '#CCFBF1',
          lime: '#ECFCCB',
        },
      },
      borderRadius: {
        card: '18px',
        apple: '20px',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'SF Pro Display',
          'SF Pro Text',
          'Geist',
          'Inter',
          'Plus Jakarta Sans',
          'Noto Sans Bengali',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'SFMono-Regular',
          'ui-monospace',
          'Menlo',
          'Monaco',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
