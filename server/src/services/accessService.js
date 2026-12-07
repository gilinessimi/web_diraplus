/**
 * @file Shared authorization rules (RBAC + apartment ownership) used by all services.
 * Keeping them in one place guarantees the same rule is applied everywhere.
 *
 * There are two signed-in roles: `lead` (manages their own apartment) and
 * `roommate`. Every user only ever acts inside their own apartment.
 * An "actor" is the authenticated user attached by `authMiddleware`:
 * `{ id, role, apartmentId, name, username }`, or `null` for guests.
 */
import { AppError } from '../utils/AppError.js';

/**
 * @typedef {{ id: number, role: 'lead'|'roommate', apartmentId: number|null, name: string, username: string }} Actor
 */

/**
 * Checks whether the actor has the lead role (of any apartment).
 * @param {Actor|null} actor
 * @returns {boolean}
 */
export const isLead = (actor) => actor?.role === 'lead';

/**
 * Ensures there is an authenticated actor.
 * @param {Actor|null} actor
 * @returns {Actor}
 */
export function assertAuthenticated(actor) {
  if (!actor) throw AppError.unauthorized();
  return actor;
}

/**
 * Ensures the actor has one of the given roles.
 * @param {Actor|null} actor
 * @param {string[]} roles
 * @returns {Actor}
 */
export function assertRole(actor, roles) {
  assertAuthenticated(actor);
  if (!roles.includes(actor.role)) throw AppError.forbidden();
  return actor;
}

/**
 * Returns the actor's apartment id or throws when the actor has no apartment.
 * @param {Actor} actor
 * @returns {number}
 */
export function requireOwnApartment(actor) {
  if (!actor.apartmentId) throw AppError.forbidden('אינך משויך/ת לדירה. ניתן להצטרף לדירה באמצעות קוד הזמנה');
  return actor.apartmentId;
}

/**
 * Resolves which apartment a request operates on: always the actor's own
 * apartment. Asking for a different apartment is forbidden.
 * @param {Actor} actor
 * @param {number|undefined} [requestedApartmentId]
 * @returns {number}
 */
export function resolveApartmentScope(actor, requestedApartmentId) {
  assertAuthenticated(actor);
  const own = requireOwnApartment(actor);
  if (requestedApartmentId && requestedApartmentId !== own) {
    throw AppError.forbidden('אין לך הרשאה לגשת לנתוני דירה אחרת');
  }
  return own;
}

/**
 * Member-level access: any member of the apartment.
 * @param {Actor} actor
 * @param {number} apartmentId
 */
export function assertApartmentMember(actor, apartmentId) {
  assertAuthenticated(actor);
  if (actor.apartmentId !== apartmentId) throw AppError.forbidden('אין לך הרשאה לגשת לנתוני דירה זו');
}

/**
 * Lead-level access: only the lead of that apartment.
 * @param {Actor} actor
 * @param {number} apartmentId
 */
export function assertApartmentLead(actor, apartmentId) {
  assertAuthenticated(actor);
  if (!isLeadOfApartment(actor, apartmentId)) {
    throw AppError.forbidden('רק אחראי/ת הדירה רשאי/ת לבצע פעולה זו');
  }
}

/**
 * Checks whether the actor is the lead of the given apartment.
 * @param {Actor|null} actor
 * @param {number} apartmentId
 * @returns {boolean}
 */
export function isLeadOfApartment(actor, apartmentId) {
  return isLead(actor) && actor.apartmentId === apartmentId;
}
