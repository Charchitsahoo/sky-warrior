import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const OUTPUT = fileURLToPath(new URL('../../client/public/assets/menu/', import.meta.url));

/** Lets the page save finished images straight into the game's asset folder. */
function saveRenders() {
  return {
    name: 'save-renders',
    configureServer(server) {
      server.middlewares.use('/save', (req, res) => {
        const name = path.basename(new URL(req.url, 'http://localhost').searchParams.get('name') ?? '');
        if (req.method !== 'POST' || !/^[a-z0-9-]+\.(webp|json)$/.test(name)) {
          res.statusCode = 400;
          res.end('Bad request');
          return;
        }
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', async () => {
          const data = Buffer.concat(chunks);
          await mkdir(OUTPUT, { recursive: true });
          await writeFile(path.join(OUTPUT, name), data);
          res.end(String(data.length));
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [saveRenders()],
  server: { port: 5190, strictPort: true, host: 'localhost' },
});
