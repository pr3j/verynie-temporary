/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  // Verynie deliberately does not use Tailwind's stock color palette ,  every
  // actual color comes from the THEMES token object via inline `style` props
  // (see the brand-tokens comment at the top of App.tsx), so Tailwind here is
  // only ever used for layout/spacing/typography-scale utility classes.
  theme: {
    extend: {},
  },
  plugins: [],
};
