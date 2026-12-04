/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: '#0B2D6B', // Primary: navbar, tombol utama
        royal: '#2F6FD6', // Secondary: hover, aksen
        sky: '#E6F0FF', // Light Blue: background section
        canvas: '#FAFAFA', // Background halaman
        card: '#D1D9E6', // Card / UI
        ink: '#1F2937', // Teks
        alert: '#D62828', // Highlight merah: info penting, Cancelled/Terlambat
        gold: '#F4B400', // Ikon, badge
        mbg: {
          light: '#b5e0ea', // Gradasi Biru MBG (awal)
          mid: '#0071e4', // Gradasi Biru MBG (tengah)
          deep: '#0f4c81', // Gradasi Biru MBG (akhir)
        },
      },
      backgroundImage: {
        'mbg-gradient': 'linear-gradient(135deg, #b5e0ea 0%, #0071e4 55%, #0f4c81 100%)',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        lift: '0 18px 40px -18px rgba(11, 45, 107, 0.45)',
      },
    },
  },
  plugins: [],
};
