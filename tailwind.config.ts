import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ploy: {
          DEFAULT: "#F1556C",
          50: "#FEF2F4",
          100: "#FDE3E8",
          200: "#FAC7D1",
          300: "#F69CAE",
          400: "#F1556C",
          500: "#ED3D58",
          600: "#DA2545",
          700: "#B71B37",
          800: "#991A33",
          900: "#7F1A30",
        },
        // unit status palette
        status: {
          available: "#64748B",
          reserved: "#22C55E",
          contract: "#F59E0B",
          downpayment: "#EC4899",
          waiting: "#8B5CF6",
          transferred: "#3B82F6",
        },
      },
      fontFamily: {
        sans: ["var(--font-prompt)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(16,24,40,0.06), 0 1px 2px rgba(16,24,40,0.04)",
        soft: "0 4px 20px rgba(16,24,40,0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
