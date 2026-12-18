import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Core5 brand — navy & gold (matches the login page)
        brand: {
          DEFAULT: "#15367A",
          hover: "#0B1F5B",
          secondary: "#2456A6",
        },
        o: {
          primary: "#15367A",
          "primary-hover": "#0B1F5B",
          secondary: "#2456A6",
          success: "#10B981",
          info: "#0EA5E9",
          warning: "#F59E0B",
          danger: "#EF4444",
          star: "#E0A615",
          highlight: "#F4C84A",
          gold: "#D4A017",
        },
        gray: {
          100: "#F5F6FB",
          200: "#E8EAF2",
          300: "#D7DAE6",
          400: "#9AA0B4",
          500: "#7A8096",
          600: "#565C72",
          700: "#363B50",
          800: "#232739",
          900: "#141726",
        },
      },
      fontFamily: {
        sans: ["var(--font-nunito)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
        display: ["var(--font-baloo)", "var(--font-nunito)", "system-ui", "sans-serif"],
      },
      fontSize: {
        xs: ["11px", "16px"],
        sm: ["12px", "18px"],
        base: ["13px", "20px"],
        md: ["14px", "21px"],
        lg: ["16px", "24px"],
        xl: ["20px", "28px"],
        "2xl": ["26px", "32px"],
      },
      borderRadius: {
        o: "7px",
        "o-lg": "12px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(20,23,38,0.06), 0 1px 3px rgba(20,23,38,0.04)",
        "card-hover": "0 8px 22px rgba(11,31,91,0.16), 0 2px 6px rgba(20,23,38,0.08)",
        dropdown: "0 10px 30px rgba(20,23,38,0.16)",
        toast: "0 10px 30px rgba(20,23,38,0.18)",
        brand: "0 4px 14px rgba(11,31,91,0.32)",
      },
      spacing: {
        navbar: "46px",
      },
      keyframes: {
        "slide-in": {
          from: { transform: "translateX(100%)", opacity: "0" },
          to: { transform: "translateX(0)", opacity: "1" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      },
      animation: {
        "slide-in": "slide-in 0.2s ease-out",
        "fade-in": "fade-in 0.15s ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
