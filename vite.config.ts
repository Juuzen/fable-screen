/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { realpathSync } from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Relative base: the build works from any sub-path (e.g. GitHub Pages), from a local static
  // server and from the desktop app's app:// protocol.
  base: './',
  resolve: {
    alias: {
      // Real path: a Windows terminal may start in `c:`, while Vite's root is always `C:`. With two
      // spellings of the same folder React ends up in the bundle twice, and the page stays empty.
      '@': realpathSync.native(fileURLToPath(new URL('./src', import.meta.url))),
    },
  },
  build: {
    // The first browsers with light-dark(). For older ones the build would rewrite it so that the
    // whole page shares one mode, and what stays dark on a light console would turn light.
    cssTarget: ['chrome123', 'firefox120', 'safari17.5'],
    // The licenses of the bundled fonts and libraries, shown in Settings next to public/licenses.
    license: { fileName: 'licenses/libraries.md' },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The desktop app (`--mode electron`) ships its files: no service worker, no manifest.
      // The virtual:pwa-register module still resolves, as a no-op.
      disable: mode === 'electron',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Leaf Screen',
        short_name: 'Leaf Screen',
        description: 'Second-screen scenes, music and JRPG-style battles for tabletop game masters',
        theme_color: '#14112b',
        background_color: '#14112b',
        display: 'standalone',
        start_url: './#/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,otf,txt,md}'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    // One jsdom per worker, a fresh context per file: twice as fast, still isolated.
    pool: 'vmThreads',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
  },
}))
