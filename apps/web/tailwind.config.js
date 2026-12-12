/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          base: '#080B14',
          secondary: '#101625',
        },
        card: '#151D30',
        primary: {
          DEFAULT: '#7C5CFF',
          soft: '#9D85FF',
        },
        secondary: '#00D4FF',
        highlight: '#FF4FA3',
        text: {
          main: '#F8FAFC',
          muted: '#94A3B8',
        },
        success: '#22C55E',
        error: '#EF4444',
        warning: '#F59E0B',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        card: '1rem',
      },
    },
  },
  plugins: [],
};
