/**
 * @file Minimal access log: `METHOD /path -> status (ms) [role]`.
 * Silent when NODE_ENV=test.
 */

/**
 * @type {import('express').RequestHandler}
 */
export function requestLogger(req, res, next) {
  if (process.env.NODE_ENV === 'test') return next();
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms.toFixed(1)}ms) [${req.user?.role ?? 'guest'}]`);
  });
  return next();
}
