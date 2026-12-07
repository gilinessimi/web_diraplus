/**
 * @file Express application factory (no `listen` here, so tests can mount it on any port).
 */
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import apiRouter from './routes/index.js';
import { connectDbMiddleware } from './middleware/connectDbMiddleware.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';

/**
 * CORS origin check: allows configured origins (CLIENT_ORIGIN, comma separated),
 * `*` for any origin, Vercel preview deployments of the same project when the
 * configured origin is a *.vercel.app domain, and non-browser clients (no Origin header).
 * @param {string|undefined} origin
 * @param {(error: Error|null, allow?: boolean) => void} callback
 */
function corsOrigin(origin, callback) {
  if (!origin || env.clientOrigins.includes('*') || env.clientOrigins.includes(origin)) return callback(null, true);
  const vercelProjects = env.clientOrigins
    .map((o) => o.match(/^https:\/\/([a-z0-9-]+)\.vercel\.app$/i)?.[1])
    .filter(Boolean);
  if (vercelProjects.some((name) => new RegExp(`^https://${name}(-[a-z0-9-]+)?\\.vercel\\.app$`, 'i').test(origin))) {
    return callback(null, true);
  }
  return callback(null, false);
}

/**
 * Builds the configured Express app.
 * @returns {import('express').Express}
 */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  // Security headers, as recommended in the course's cyber-security lecture.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: corsOrigin }));
  app.use(express.json({ limit: '100kb' }));
  app.use(requestLogger);

  app.get('/', (req, res) => res.json({ ok: true, data: { service: 'diraplus-api', docs: '/api/health' } }));
  app.use('/api', connectDbMiddleware, apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
