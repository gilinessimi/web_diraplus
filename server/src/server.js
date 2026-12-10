/**
 * @file Server entry point (`npm start`): connects to the database, starts
 * listening and shuts down gracefully on SIGINT / SIGTERM (hosting platforms send SIGTERM on deploy).
 */
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDb, connectDb } from './db/connection.js';

/** If a graceful shutdown takes longer than this, the process is stopped anyway. */
const SHUTDOWN_TIMEOUT_MS = 10000;

/**
 * Boots the HTTP server.
 * @returns {Promise<import('node:http').Server>}
 */
async function start() {
  const { mode } = await connectDb();
  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[server] DiraPlus API listening on http://localhost:${env.port} (db: ${mode}, env: ${env.nodeEnv})`);
  });

  const shutdown = (signal) => {
    console.log(`[server] ${signal} received - shutting down`);
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  return server;
}

start().catch((error) => {
  console.error('[server] failed to start:', error);
  process.exit(1);
});
