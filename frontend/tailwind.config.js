// Values are in src/index.css, one set per theme.
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ledger: v('ledger'),
        paper: v('paper'),
        ink: v('ink'),
        soft: v('soft'),
        line: v('line'),
        stamp: { DEFAULT: v('stamp'), wash: v('stamp-wash'), dark: v('stamp-dark') },
        due: v('due'),
        over: v('over'),
        ok: v('ok'),
        onfill: v('onfill'), // text on ink, stamp and due backgrounds
      },
      fontFamily: { sans: ['"Anek Latin"', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
