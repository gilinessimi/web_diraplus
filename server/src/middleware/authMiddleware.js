/**
 * @file Authentication middleware based on signed Bearer tokens.
 *
 * - `optionalAuth`: attaches `req.user` when a valid token is sent; otherwise the
 *   request continues as a guest (`req.user = null`). Used by public endpoints.
 * - `requireAuth`: rejects the request with 401 unless a valid token is sent.
 *
 * The user is re-loaded from the database on every request, so role / apartment
 * changes and deletions take effect immediately (no stale privileges in tokens).
 */
import * as userRepository from '../repositories/userRepository.js';
import { extractBearerToken, verifyToken } from '../services/tokenService.js';
import { toActor } from '../services/authService.js';
import { AppError } from '../utils/AppError.js';

/**
 * Resolves the actor from the Authorization header.
 * @param {import('express').Request} req
 * @returns {Promise<import('../services/accessService.js').Actor|null>} null when no token was sent.
 * @throws {AppError} 401 for an invalid/expired token or a deleted user.
 */
async function resolveActor(req) {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) return null;
  const payload = verifyToken(token);
  const user = await userRepository.findById(payload.sub);
  if (!user) throw AppError.unauthorized('המשתמש אינו קיים יותר');
  return toActor(user);
}

/**
 * For public endpoints: a valid token attaches `req.user`, no token means a guest.
 * A bad or expired token (401) also continues as a guest, and `req.authInvalid`
 * tells the client that its session has expired. Any other error (for example
 * the database is down) is passed on to the error middleware, so the user is
 * not logged out because of a temporary server problem.
 * @type {import('express').RequestHandler}
 */
export async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveActor(req);
  } catch (error) {
    if (error.status !== 401) {
      next(error);
      return;
    }
    req.user = null;
    req.authInvalid = true;
  }
  next();
}

/**
 * For private endpoints: rejects the request with 401 unless a valid token is sent.
 * @type {import('express').RequestHandler}
 */
export async function requireAuth(req, res, next) {
  try {
    const actor = await resolveActor(req);
    if (!actor) throw AppError.unauthorized();
    req.user = actor;
    next();
  } catch (error) {
    next(error);
  }
}
