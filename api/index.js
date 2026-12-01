/**
 * @file Vercel serverless entry point: exports the same Express app the server
 * runs locally (server/src/app.js). Vercel sends every `/api/*` request here
 * (see vercel.json). The database connection is opened once per instance by
 * `connectDbMiddleware` and reused between requests.
 */
import { createApp } from '../server/src/app.js';

export default createApp();
