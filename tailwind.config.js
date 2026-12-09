/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        nexus: {
          300: 'color-mix(in srgb, rgb(var(--nx-accent-rgb) / <alpha-value>) 76%, transparent)',
          400: 'rgb(var(--nx-accent-rgb) / <alpha-value>)',
          500: 'rgb(var(--nx-accent-rgb) / <alpha-value>)',
          700: 'color-mix(in srgb, rgb(var(--nx-accent-rgb) / <alpha-value>) 40%, transparent)',
          800: 'color-mix(in srgb, rgb(var(--nx-accent-rgb) / <alpha-value>) 34%, transparent)',
          900: 'color-mix(in srgb, rgb(var(--nx-accent-rgb) / <alpha-value>) 23%, transparent)',
        },
        background: "#000000",
        surface: "#121212",
        surfaceHover: "#1E1E1E",
        primary: "#F59E0B", // Tom alaranjado/amarelado para combinar com "Sun"Maker
      }
    },
  },
  plugins: [],
}