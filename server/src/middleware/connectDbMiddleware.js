/**
 * @file Ensures the database is connected before any route runs.
 * `connectDb()` is idempotent and cached, so this costs nothing after the first
 * request - and it makes cold starts (serverless / sleeping Render instances) safe.
 */
import { connectDb } from '../db/connection.js';

/**
 * @type {import('express').RequestHandler}
 */
export async function connectDbMiddleware(req, res, next) {
  try {
    await connectDb();
    next();
  } catch (error) {
    error.status = 503;
    error.code = 'DB_UNAVAILABLE';
    error.publicMessage = 'מסד הנתונים אינו זמין כרגע, נסו שוב בעוד רגע';
    next(error);
  }
}
