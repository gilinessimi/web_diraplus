/**
 * @file Role-based access control middleware. Must run after `requireAuth`.
 * Coarse-grained role checks live here; fine-grained ownership checks
 * (e.g. "lead may only manage their own apartment") live in the services.
 */
import { AppError } from '../utils/AppError.js';

/**
 * Allows the request only for the given roles.
 * @param {...('lead'|'roommate')} roles
 * @returns {import('express').RequestHandler}
 * @example router.post('/', requireAuth, requireRoles('lead'), controller.create)
 */
export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    return next();
  };
}
