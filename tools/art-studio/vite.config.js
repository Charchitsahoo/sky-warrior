import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const ASSETS = fileURLToPath(new URL('../../client/public/assets/', import.meta.url));
const FOLDERS = ['menu', 'combat'];

/** Lets the page save finished images straight into the game's asset folder. */
function saveRenders() {
  return {
    name: 'save-renders',
    configureServer(server) {
      server.middlewares.use('/save', (req, res) => {
        const query = new URL(req.url, 'http://localhost').searchParams;
        const name = path.basename(query.get('name') ?? '');
        const folder = query.get('folder') ?? 'menu';
        if (req.method !== 'POST' || !FOLDERS.includes(folder) || !/^[a-z0-9-]+\.(webp|json)$/.test(name)) {
          res.statusCode = 400;
          res.end('Bad request');
          return;
        }
        const chunks = [];
        req.on('data', (chunk) => chunks.push(chunk));
        req.on('end', async () => {
          const data = Buffer.concat(chunks);
          const output = path.join(ASSETS, folder);
          await mkdir(output, { recursive: true });
          await writeFile(path.join(output, name), data);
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
