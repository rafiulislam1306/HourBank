import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, type Plugin} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';
import {ICON_PNG_BASE64} from './build-assets/icon-assets.ts';

// PWA icons live in the repo as base64 text (build-assets/icon-assets.ts) so the
// repository stays text-only; the PNGs in public/ are the previous design
// kept for reference. This plugin emits the current icons into dist at
// their usual filenames (overwriting the public/ copies) and serves them
// in dev, so manifest and <link> paths resolve unchanged.
const iconAssetsPlugin: Plugin = {
  name: 'hourbank-icon-assets',
  generateBundle() {
    for (const [fileName, base64] of Object.entries(ICON_PNG_BASE64)) {
      this.emitFile({type: 'asset', fileName, source: Buffer.from(base64, 'base64')});
    }
  },
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const name = (req.url ?? '').split('?')[0].split('/').pop() ?? '';
      const base64 = ICON_PNG_BASE64[name];
      if (!base64) {
        next();
        return;
      }
      res.setHeader('Content-Type', 'image/png');
      res.end(Buffer.from(base64, 'base64'));
    });
  },
};

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE_PATH || '/';
  const normalizedBase = `/${rawBase.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/+$/, '/');

  return {
    base: normalizedBase,
    plugins: [
      iconAssetsPlugin,
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        // No includeAssets/includeManifestIcons: the workbox glob below
        // already precaches icon.svg + pwa-192. Listing them twice put
        // duplicate URLs with conflicting revisions in the precache
        // manifest, which broke precache install (empty cache, offline
        // cold start failed) while the SW still reported activated.
        includeManifestIcons: false,
        manifest: {
          id: normalizedBase,
          name: 'HourBank — Mastery Bank & Deliberate Practice Studio',
          short_name: 'HourBank',
          description: 'A calm, guilt-free Mastery Bank and deliberate practice time-tracking studio for projects and learning skills.',
          theme_color: '#F6F5F1',
          background_color: '#F6F5F1',
          display: 'standalone',
          // No orientation lock: landscape phones/tablets get the same
          // responsive shell; locking portrait fights Android split-screen
          // and foldables. Layout is verified in landscape.
          orientation: 'any',
          lang: 'en',
          dir: 'ltr',
          // Long-press app-icon shortcuts (Android). Deep links are
          // handled on launch in CadenceContext (?view= / ?action=log)
          // and cleaned from the URL so Back/refresh never re-trigger.
          shortcuts: [
            {
              name: 'Log time',
              short_name: 'Log time',
              description: 'Log a past practice session',
              url: `${normalizedBase}?action=log`,
              icons: [{ src: `${normalizedBase}pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Banks',
              short_name: 'Banks',
              description: 'Open Mastery Banks',
              url: `${normalizedBase}?view=banks`,
              icons: [{ src: `${normalizedBase}pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
            },
            {
              name: 'Insights',
              short_name: 'Insights',
              description: 'Open practice insights',
              url: `${normalizedBase}?view=insights`,
              icons: [{ src: `${normalizedBase}pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
            },
          ],
          start_url: normalizedBase,
          scope: normalizedBase,
          categories: ['productivity', 'education', 'lifestyle'],
          icons: [
            {
              src: `${normalizedBase}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${normalizedBase}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${normalizedBase}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          // Firebase only downloads for signed-in users; never precache it
          // for guests. It is runtime-cached below once actually fetched.
          globIgnores: ['**/firebase-vendor-*.js', '**/cloud-*.js', '**/pwa-512x512.png', '**/pwa-maskable-512x512.png', '**/apple-touch-icon.png'],
          navigateFallback: `${normalizedBase}index.html`,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(firebase-vendor|cloud)-[^/]+\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'cloud-chunks-cache',
                expiration: { maxEntries: 4, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          // No service worker in dev: a stale precache while developing
          // masks exactly the Android/offline bugs this app cares about.
          // Offline behavior is verified against production builds.
          enabled: false,
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = import.meta.dirname;
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'firebase-vendor',
                test: /node_modules[\\/](firebase|@firebase)[\\/]/,
                priority: 30,
              },
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|lucide-react)[\\/]/,
                priority: 20,
              },
            ],
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
