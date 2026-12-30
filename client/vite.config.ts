import react from '@vitejs/plugin-react';
import type { HtmlTagDescriptor, Plugin } from 'vite';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import vercel from '../vercel.json' with { type: 'json' };
import pkg from './package.json' with { type: 'json' };

/** Files that every visitor needs, but that the browser would only find after our script has run. */
const EARLY = /assets\/(phaser|createGame)-.*\.js$|\.woff2$/;

/** Fills in the public address and lets the browser download the engine and the fonts at once. */
function finishPage(siteUrl: string): Plugin {
  return {
    name: 'finish-page',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const tags = Object.keys(bundle ?? {})
          .filter((file) => EARLY.test(file))
          .map((file): HtmlTagDescriptor => {
            const href = `/${file}`;
            const attrs = file.endsWith('.js')
              ? { rel: 'modulepreload', crossorigin: true, href }
              : { rel: 'preload', as: 'font', type: 'font/woff2', crossorigin: true, href };
            return { tag: 'link', attrs, injectTo: 'head' };
          });
        return { html: html.replaceAll('%SITE_URL%', siteUrl), tags };
      },
    },
  };
}

function siteUrl(mode: string): string {
  const env = loadEnv(mode, import.meta.dirname, ['SITE_URL', 'VERCEL_PROJECT_PRODUCTION_URL']);
  const domain = env.VERCEL_PROJECT_PRODUCTION_URL;
  return env.SITE_URL || (domain ? `https://${domain}` : '');
}

/** The headers of the live site, so `npm run preview` behaves the same way. */
const HEADERS = Object.fromEntries((vercel.headers[0]?.headers ?? []).map(({ key, value }) => [key, value]));

export default defineConfig(({ mode }) => ({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react(), finishPage(siteUrl(mode))],
  resolve: {
    alias: [
      // Use Phaser's ES module build. The default one needs a helper from our own
      // app file, so each app change would also force players to download Phaser again.
      { find: /^phaser$/, replacement: 'phaser/dist/phaser.esm.js' },
    ],
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
    headers: HEADERS,
  },
  build: {
    // Phaser is one large file by nature (about 1.2 MB before compression). It is
    // loaded on demand, so the default 500 kB warning would only be noise.
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        // Keep Phaser in its own file. Players then re-download only our small
        // game code after an update, not the whole engine.
        codeSplitting: {
          groups: [{ name: 'phaser', test: /node_modules[\\/]phaser[\\/]/ }],
        },
      },
    },
  },
  test: {
    // Tests that need a page start a fake browser with a comment in their first line.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
}));
