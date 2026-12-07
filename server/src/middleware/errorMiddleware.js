/**
 * @file 404 and centralized error handling. Every error leaves the server as:
 * `{ ok: false, error: { message, code, details? } }` with a proper HTTP status.
 */
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Handles unknown routes.
 * @type {import('express').RequestHandler}
 */
export function notFoundHandler(req, res, next) {
  next(new AppError(404, `הנתיב ${req.method} ${req.originalUrl} לא נמצא`, 'ROUTE_NOT_FOUND'));
}

/**
 * Maps known error types to HTTP responses.
 * - AppError / EntityValidationError: their own status & message
 * - Mongo duplicate key (11000): 409
 * - Mongo document validation failure (121): 400
 * - malformed JSON body: 400
 * - anything else: 500 with a generic message (details are logged, not leaked)
 * @type {import('express').ErrorRequestHandler}
 */
// Express treats a middleware as an error handler only when it has 4 parameters,
// so `next` must stay in the list even though it is not used.
export function errorHandler(error, req, res, next) {
  let status = error.status || 500;
  let code = error.code && typeof error.code === 'string' ? error.code : 'INTERNAL_ERROR';
  let message = error.publicMessage || error.message;
  let { details } = error;

  if (error.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'גוף הבקשה אינו JSON תקין';
  } else if (error.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'גוף הבקשה גדול מדי';
  } else if (error.code === 11000) {
    status = 409;
    code = 'DUPLICATE';
    message = 'הפריט כבר קיים במערכת';
    details = error.keyPattern;
  } else if (error.code === 121) {
    status = 400;
    code = 'DOCUMENT_VALIDATION';
    message = 'הנתונים אינם תואמים את מבנה מסד הנתונים';
  }

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}`, error);
    if (!error.publicMessage) message = 'אירעה שגיאה בשרת, נסו שוב מאוחר יותר';
  }

  const body = { message, code };
  if (details !== undefined) body.details = details;
  // During development the real error text helps debugging; it is never sent in production.
  if (!env.isProduction && status >= 500) body.debug = error.message;
  res.status(status).json({ ok: false, error: body });
}
