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
      borderWidth: {
        comic: "2px",
      },
      boxShadow: {
        hard: "8px 8px 0 0 #1E1412",
      },
      borderRadius: {
        sm: "4px",
        md: "6px",
        lg: "8px",
      },
    },
  },
  plugins: [],
}
