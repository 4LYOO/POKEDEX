import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// Le site est servi sur https://<utilisateur>.github.io/pokedex/
const base = process.env.BASE_PATH ?? '/pokedex/'

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      // Mise à jour proposée à l'utilisateur (voir src/state/update.tsx)
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Pokédex',
        short_name: 'Pokédex',
        description: 'Pokédex complet et team builder, entièrement hors ligne.',
        lang: 'fr',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#000000',
        theme_color: '#000000',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Installé d'office : l'appli, les données principales et les miniatures de liste
        // Toutes les données (attaques par jeu, descriptions, lieux : ≈ 1,7 Mo compressés) pour un hors ligne complet
        globPatterns: ['*.{html,svg,png,ico,webmanifest}', 'assets/**/*.{js,css,woff2}', 'data/**/*.json', 'img/thumb/*.webp', 'img/maps/*.webp', 'img/trainers/*.webp'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: 'index.html',
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Le reste (attaques par jeu, lieux, descriptions, artworks) est mis en cache à la consultation
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.includes('/data/'),
            handler: 'CacheFirst',
            options: { cacheName: 'pokedex-data', expiration: { maxEntries: 400 } },
          },
          {
            urlPattern: ({ url }) => /\/img\/(art|shiny|v|a|form)\//.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'pokedex-images', expiration: { maxEntries: 40000 } },
          },
          {
            // Cris : mis en cache à la première écoute (lecture par plages acceptée)
            urlPattern: ({ url }) => url.pathname.includes('/audio/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokedex-audio',
              expiration: { maxEntries: 3000 },
              rangeRequests: true,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
