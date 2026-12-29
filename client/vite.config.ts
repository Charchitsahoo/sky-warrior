import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
  plugins: [react()],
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
});
