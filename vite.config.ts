import { sveltekit } from '@sveltejs/kit/vite';
import { SvelteKitPWA } from '@vite-pwa/sveltekit';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    sveltekit(),
    // ponytail: manifest and icons only. The service worker is not registered:
    // browsers need HTTPS for it, and offline caching is not designed yet.
    SvelteKitPWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Room Remote',
        short_name: 'Room Remote',
        description: 'Per-room touchscreen remote for Home Assistant',
        theme_color: '#0e1116',
        background_color: '#0e1116',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      }
    })
  ]
});
