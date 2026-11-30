/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#101827',
        canvas: '#f4f6f8',
        orange: '#ed6a3a',
      },
    },
  },
  plugins: [],
};
