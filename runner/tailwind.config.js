/** Colours and fonts sampled from kitchenwarehouse.com.au.
 *  @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#1a1a1a',
        muted: '#5f5f5f',
        line: '#dedbd3',
        cream: '#efe8dd',
        paper: '#f7f5f0',
        // The site's #618b73, darkened until white text on it is readable.
        sage: { DEFAULT: '#4f7761', soft: '#dfe9e2' },
        brand: { DEFAULT: '#d4352b', soft: '#fbe6e4' },
        berry: '#aa3e72',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
        display: ['"Figtree Variable"', '"Inter Variable"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
