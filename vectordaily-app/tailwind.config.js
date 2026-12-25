/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#090D16',
        surface: '#111827',
        surfaceMuted: '#1E293B',
        accent: '#38BDF8',
        accentDeep: '#0EA5E9',
        success: '#10B981',
        warning: '#F59E0B',
        danger: '#F43F5E',
      },
    },
  },
  plugins: [],
};
