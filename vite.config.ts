import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative paths let the same build run at any web address and inside an app package.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        // Loaded and kept when someone picks Marathi or Hindi, see src/ui/devanagari.ts.
        globIgnores: ['**/anek-devanagari-*'],
        runtimeCaching: [
          {
            urlPattern: /\/anek-devanagari-[^/]+\.woff2$/,
            handler: 'CacheFirst',
            // The page asks for a font with an Origin header, and devanagari.ts without one. The file is the same.
            options: { cacheName: 'devanagari', matchOptions: { ignoreVary: true } },
          },
        ],
      },
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Smart Choices',
        short_name: 'Choices',
        description: 'Practise making smarter choices in real-life situations.',
        theme_color: '#f1efea',
        background_color: '#f1efea',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['{src,review}/**/*.test.ts'] },
});
