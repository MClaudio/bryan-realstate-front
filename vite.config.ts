import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // PWA: genera manifest.webmanifest y compila src/sw.ts como /sw.js.
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: false, // se registra en src/main.tsx
      // También en `npm run dev`, para poder instalar y probar la PWA en local.
      devOptions: { enabled: true, type: 'module', navigateFallback: 'index.html' },
      injectManifest: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
      manifest: {
        id: '/',
        name: 'Bryan Realstate',
        short_name: 'Bryan RS',
        description: 'Plataforma de gestión inmobiliaria',
        lang: 'es',
        start_url: '/admin/dashboard',
        scope: '/',
        display: 'standalone',
        theme_color: '#2563eb',
        background_color: '#ffffff',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    host: true,
    // Túneles https para probar OAuth en local (Meta/TikTok/Google). Solo afecta al servidor de desarrollo.
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
        configure: (proxy, options) => {
          proxy.on('proxyReq', (_proxyReq, req, _res) => {
            const cl = req.headers['content-length']
            console.log(`[proxy] → ${req.method} ${req.url}  cl=${cl ?? '?'} target=${options.target}`)
          })
          proxy.on('proxyRes', (proxyRes, req, _res) => {
            console.log(`[proxy] ← ${req.method} ${req.url}  status=${proxyRes.statusCode}`)
          })
          proxy.on('error', (err, req, _res) => {
            console.error(`[proxy] ✗ ERROR ${req.method} ${req.url}: ${err.name} ${err.message}`)
          })
          proxy.on('close', (_proxyReq, _proxySocket, _serverSocket) => {
            console.log(`[proxy] ⏹ CLOSE upstream socket`)
          })
        },
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
      },
      '/public/files': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    allowedHosts: ['.trycloudflare.com'],
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
      },
      '/uploads': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
      },
      '/public/files': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        secure: false,
        proxyTimeout: 20 * 60 * 1000,
        timeout: 20 * 60 * 1000,
      },
    },
  },
})
