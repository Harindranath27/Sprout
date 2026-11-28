/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        sprout: {
          bg: '#F5F2E9',
          surface: '#FFFCF5',
          primary: '#456B43',
          'primary-hover': '#385836',
          'soft-green': '#DDE8D5',
          'soft-green-light': '#EEF4E8',
          text: '#26352B',
          muted: '#85877C',
          coral: '#E9A18E',
          yellow: '#F2D18B',
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
