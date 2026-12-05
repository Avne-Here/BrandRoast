/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        warmCream: "#FFF4E2",
        burntToast: "#1E1412",
        strawberryRed: "#D7192F",
        marmalade: "#F28C1B",
        blackcurrant: "#3A1B4A",
      },
      fontFamily: {
        sans: ['"Hanken Grotesk"', 'sans-serif'],
        condensed: ['"Sofia Sans Extra Condensed"', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}

