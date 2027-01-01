import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** GitHub Pages can't send headers, so the content policy travels in the page. Only our own files run, and only Supabase is called. */
const policy = (api: string): Plugin => ({
  name: 'brainpace-policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: `default-src 'self'; connect-src 'self' ${api}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'` } }],
})

export default defineConfig(({ mode }) => {
  // `vite build --mode preview` makes one HTML file with no accounts, for sharing a demo.
  const preview = mode === 'preview'
  const api = loadEnv(mode, process.cwd(), 'VITE_').VITE_SUPABASE_URL ?? ''
  return {
    define: { __PREVIEW__: JSON.stringify(preview) },
    build: { outDir: preview ? 'dist-preview' : 'dist', chunkSizeWarningLimit: 1200 },
    plugins: [
      react(),
      ...(preview ? [viteSingleFile()] : [policy(api), VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        workbox: { globPatterns: ['**/*.{js,css,html,woff2,png,svg}'] },
        manifest: {
          name: 'BrainPace', short_name: 'BrainPace', description: 'Your life. Your brain. Your pace.',
          // Relative, so the app installs correctly from a subfolder such as github.io/brainpace/.
          display: 'standalone', start_url: '.', scope: '.', background_color: '#e9e3f8', theme_color: '#e9e3f8',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      })]),
    ],
    test: { include: ['tests/*.test.ts'] },
  }
})
