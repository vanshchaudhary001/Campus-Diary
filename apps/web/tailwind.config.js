/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Midnight ink — primary text and dark surfaces.
        ink: {
          950: '#101F2F',
          900: '#172B40',
          800: '#203953',
          700: '#2B4A6A',
          600: '#3D5F80',
          500: '#5A738E', // lightest shade allowed for body-size text
          400: '#7C8FA5', // borders/icons only — below AA for text
          300: '#9FB1C3',
          200: '#C3CEDB',
          100: '#E2E8F0',
          50: '#F1F5F9',
        },
        offwhite: '#F7F7F2',
        paper: '#FFFFFF',
        // Teal — the single accent.
        teal: {
          900: '#033B35',
          800: '#045048',
          700: '#066157',
          600: '#087F72',
          500: '#0EA594',
          400: '#2BBFAC',
          300: '#6FD6C7',
          200: '#A8E5DB',
          100: '#DFF3EE',
          50: '#F0FAF7',
        },
        // Lavender — planned/focus work blocks.
        lavender: {
          700: '#54407A',
          600: '#6B5395',
          500: '#7E69AB',
          200: '#D6CFF2',
          100: '#EAE7FA',
          50: '#F5F3FF',
        },
        // Gold — review/caution. Pair with gold-700 on gold-100.
        gold: {
          700: '#8C5A12',
          600: '#B7791F',
          200: '#F3D9A4',
          100: '#FEF3C7',
        },
        // Ruby — conflicts/overdue.
        ruby: {
          700: '#8C1B12',
          600: '#B42318',
          500: '#D92D20',
          200: '#FBC9C4',
          100: '#FEE4E2',
        },
      },
      fontFamily: {
        sans: [
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'sans-serif',
        ],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '6px',
      },
      boxShadow: {
        card: '0 1px 2px rgba(23, 43, 64, 0.04), 0 1px 3px rgba(23, 43, 64, 0.06)',
      },
    },
  },
  plugins: [],
};
