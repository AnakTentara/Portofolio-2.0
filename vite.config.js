import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  assetsInclude: ['**/*.pdf', '**/*.docx', '**/*.xlsx', '**/*.png', '**/*.jpg', '**/*.jpeg', '**/*.webp', '**/*.mp3', '**/*.mp4'],
  base: '/',
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          // React core — changes rarely, long cache TTL
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          // Animation libs — large but stable
          'vendor-motion': ['framer-motion'],
          'vendor-gsap': ['gsap'],
          // Smooth scroll & icons
          'vendor-lenis': ['lenis'],
          'vendor-lucide': ['lucide-react'],
        },
        assetFileNames: (assetInfo) => {
          let extType = assetInfo.name.split('.').at(1);
          if (/png|jpe?g|svg|gif|tiff|bmp|ico|webp/i.test(extType)) {
            return `images/[name].[ext]`;
          }
          return `assets/[name]-[hash].[ext]`;
        },
        chunkFileNames: 'js/[name]-[hash].js',
        entryFileNames: 'js/[name]-[hash].js',
      }
    }
  }
})