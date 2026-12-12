/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: {
          base: 'rgb(var(--vh-bg-base) / <alpha-value>)',
          secondary: 'rgb(var(--vh-bg-secondary) / <alpha-value>)',
        },
        card: 'rgb(var(--vh-card) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--vh-primary) / <alpha-value>)',
          soft: 'rgb(var(--vh-primary-soft) / <alpha-value>)',
        },
        secondary: 'rgb(var(--vh-secondary) / <alpha-value>)',
        highlight: 'rgb(var(--vh-highlight) / <alpha-value>)',
        text: {
          main: 'rgb(var(--vh-text-main) / <alpha-value>)',
          muted: 'rgb(var(--vh-text-muted) / <alpha-value>)',
        },
        success: 'rgb(var(--vh-success) / <alpha-value>)',
        error: 'rgb(var(--vh-error) / <alpha-value>)',
        warning: 'rgb(var(--vh-warning) / <alpha-value>)',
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
