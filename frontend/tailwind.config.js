/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#e3f2fd',
          100: '#bbdefb',
          200: '#90caf9',
          300: '#64b5f6',
          400: '#42a5f5',
          500: '#0088cc',
          600: '#007bb8',
          700: '#005595',
          800: '#004481',
          900: '#003366',
        },
        telegram: {
          light: '#0088cc',
          dark: '#005595',
          gradient: 'linear-gradient(135deg, #0088cc 0%, #005595 100%)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      backgroundImage: {
        'telegram-gradient': 'linear-gradient(135deg, #0088cc 0%, #005595 100%)',
        'telegram-gradient-dark': 'linear-gradient(135deg, #005595 0%, #003366 100%)',
      },
    },
  },
  plugins: [],
} 