/**
 * @file User business logic: self-service profile and apartment members.
 *
 * Rules:
 *  - A user can see their own profile and the members of their own apartment.
 *  - Users may edit their own name / phone / password (current password required).
 *    Role and apartment change only through the apartment actions
 *    (join, leave, remove a roommate, hand over the lead role).
 */
import * as userRepository from '../repositories/userRepository.js';
import * as apartmentRepository from '../repositories/apartmentRepository.js';
import { assertValidEntity, pickEntityFields } from '../models/entities.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { AppError } from '../utils/AppError.js';
import { toPublicUser } from './authService.js';

/**
 * Adds `apartmentName` to a public user.
 * @param {object} user
 * @returns {Promise<object>}
 */
async function presentUser(user) {
  const apartment = user.apartmentId ? await apartmentRepository.findById(user.apartmentId) : null;
  return { ...toPublicUser(user), apartmentName: apartment?.name ?? null };
}

/**
 * Returns one user: the user themself, or a member of the same apartment.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @returns {Promise<object>}
 */
export async function getUser(actor, id) {
  const user = await userRepository.findById(id);
  if (!user) throw AppError.notFound('המשתמש לא נמצא');
  const sameApartment = actor.apartmentId && actor.apartmentId === user.apartmentId;
  if (actor.id !== id && !sameApartment) throw AppError.forbidden();
  return presentUser(user);
}

/**
 * Updates the actor's own profile: name, phone and password.
 * Changing the password requires `currentPassword`.
 * @param {import('./accessService.js').Actor} actor
 * @param {number} id
 * @param {object} input
 * @returns {Promise<object>}
 */
export async function updateUser(actor, id, input = {}) {
  const user = await userRepository.findById(id);
  if (!user) throw AppError.notFound('המשתמש לא נמצא');
  if (actor.id !== id) throw AppError.forbidden();

  const changes = pickEntityFields('user', input, { omit: ['username', 'role', 'apartmentId'] });
  if (!Object.keys(changes).length) throw AppError.badRequest('לא נשלחו שדות לעדכון');
  assertValidEntity('user', changes, { partial: true });

  if (changes.password) {
    if (!verifyPassword(input.currentPassword ?? '', user.password)) throw AppError.badRequest('הסיסמה הנוכחית שגויה');
    changes.password = hashPassword(changes.password);
  }
  return presentUser(await userRepository.update(id, changes));
}

/**
 * Members of the actor's apartment (lead first).
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<object[]>}
 */
export async function listApartmentMembers(actor) {
  if (!actor.apartmentId) return [];
  const members = await userRepository.findByApartmentId(actor.apartmentId);
  return members
    .map(({ id, name, username, role, phone }) => ({ id, name, username, role, phone, isLead: role === 'lead' }))
    .sort((a, b) => Number(b.isLead) - Number(a.isLead) || a.name.localeCompare(b.name, 'he'));
}
