/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dae6ff',
          200: '#bdd3ff',
          300: '#90b5ff',
          400: '#5c8dff',
          500: '#3665f7',
          600: '#2145e4',
          700: '#1a34c2',
          800: '#1b2f9c',
          900: '#1c2d7b',
          950: '#151d4a',
        },
        violet2: {
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
        },
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,0.06), 0 1px 3px rgba(16,24,40,0.1)',
        pop: '0 10px 30px rgba(16,24,40,0.12)',
      },
    },
  },
  plugins: [],
};
