import type { Config } from "tailwindcss";

// Palette taken from the supplied reference: deep teal sidebar, cream canvas,
// and pastel mint, peach, lavender, butter and coral accents.
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: "#F7F1E4",
        sand: {
          50: "#FFFCF5",
          100: "#F7F1E4",
          200: "#EFE6D2",
        },
        teal: {
          50: "#F2F8F6",
          100: "#E4F0EC",
          200: "#CFE3DD",
          300: "#9CC7BE",
          500: "#5E9C94",
          600: "#4A8A85",
          700: "#2F6B6A",
          800: "#1F4F4F",
          900: "#173B3D",
        },
        mint: "#CFE8DC",
        peach: "#F8D7C2",
        lavender: "#DDD5F0",
        butter: "#F6DE8F",
        coral: "#E9826A",
        sunset: "#F4B183",
      },
      fontFamily: {
        display: ["Georgia", "'Times New Roman'", "serif"],
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "'Segoe UI'", "sans-serif"],
      },
      borderRadius: {
        card: "1.5rem",
        pill: "9999px",
      },
      boxShadow: {
        soft: "0 8px 30px -12px rgba(23, 59, 61, 0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
