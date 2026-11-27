/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          900: '#172B40',
          800: '#203953',
          700: '#2B4A6A',
          500: '#5A738E',
          300: '#9FB1C3',
          100: '#E2E8F0',
        },
        offwhite: '#F7F7F2',
        teal: {
          700: '#066157',
          600: '#087F72',
          500: '#0EA594',
          100: '#DFF3EE',
          50: '#F0FAF7',
        },
        lavender: {
          500: '#7E69AB',
          100: '#EAE7FA',
          50: '#F5F3FF',
        },
        gold: {
          600: '#B7791F',
          100: '#FEF3C7',
        },
        ruby: {
          600: '#B42318',
          100: '#FEE4E2',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
