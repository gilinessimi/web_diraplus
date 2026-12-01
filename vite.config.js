import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

/**
 * Starts the Express API (server/src/server.js) together with the Vite dev
 * server, so `npm run dev` runs the whole app. Set SKIP_API=1 to run the API yourself.
 * @returns {import('vite').Plugin}
 */
function startApi() {
  return {
    name: 'diraplus-api',
    configureServer(server) {
      if (process.env.SKIP_API) return;
      const api = spawn(process.execPath, [path.join(rootDir, 'server', 'src', 'server.js')], { stdio: 'inherit', env: process.env });
      api.on('error', (error) => console.warn('[vite] could not start the API:', error.message));
      const stop = () => !api.killed && api.kill();
      server.httpServer?.once('close', stop);
      process.once('exit', stop);
    },
  };
}

/**
 * Vite configuration.
 * - Development: `/api` is proxied to the local Express server (port 4000).
 * - Production on Vercel: the same Express app runs as a serverless function
 *   (api/index.js), or `VITE_API_BASE_URL` points to a separate API host.
 */
export default defineConfig({
  plugins: [react(), startApi()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
});
