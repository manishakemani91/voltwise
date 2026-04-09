/** @type {import('tailwindcss').Config} */
module.exports = {
  // Scan only TypeScript/TSX source files — Vue files are gone
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {},
  },
  plugins: [],
}
