import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        toyota: {
          50: '#fdf2f2',
          100: '#fce6e6',
          200: '#facdce',
          300: '#f5a4a6',
          400: '#ef7074',
          500: '#eb0a1e', // Toyota Red
          600: '#d70617',
          700: '#b40411',
          800: '#950612',
          900: '#7c0b15',
          950: '#430206',
        },
      },
    },
  },
  plugins: [],
};
export default config;
