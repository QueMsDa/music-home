import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#10151c",
        surface: "#161d27",
        card: "#202a37",
        line: "#2b3747",
        accent: "#ffb454",
        muted: "#9aa8b8",
      },
    },
  },
  plugins: [],
};

export default config;
