/**
 * @file Wraps async Express handlers so rejected promises reach the error middleware
 * (Express 4 does not do this automatically).
 */

/**
 * @param {(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => Promise<unknown>} handler
 * @returns {import('express').RequestHandler}
 */
export const asyncHandler = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};

/**
 * Sends a uniform success envelope: `{ ok: true, data }`.
 * @param {import('express').Response} res
 * @param {unknown} data
 * @param {number} [status=200]
 */
export function sendData(res, data, status = 200) {
  res.status(status).json({ ok: true, data });
}
