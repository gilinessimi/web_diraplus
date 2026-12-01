/**
 * @file Authentication business logic: login, registration (joining an existing
 * apartment with an invite code), registering a new apartment (the registrant
 * becomes its lead), current-user lookup and sensitive-field stripping.
 */
import * as userRepository from '../repositories/userRepository.js';
import * as apartmentRepository from '../repositories/apartmentRepository.js';
import { assertValidEntity, pickEntityFields } from '../models/entities.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { AppError } from '../utils/AppError.js';
import { signToken } from './tokenService.js';
import { assertApartmentHasRoom, prepareNewApartment } from './apartmentService.js';

/** Fields that must never leave the server. */
const SENSITIVE_FIELDS = ['password', '_id'];

/**
 * Removes sensitive fields (password hash, Mongo `_id`) from a user document.
 * @param {object|null} user
 * @returns {object|null}
 */
export function toPublicUser(user) {
  if (!user) return null;
  const copy = { ...user };
  SENSITIVE_FIELDS.forEach((field) => delete copy[field]);
  return copy;
}

/**
 * Minimal identity used by authorization code (attached to `req.user`).
 * @param {object} user
 * @returns {import('./accessService.js').Actor}
 */
export function toActor(user) {
  return { id: user.id, role: user.role, apartmentId: user.apartmentId ?? null, name: user.name, username: user.username };
}

/**
 * Builds the login/register response.
 * @param {object} user
 * @returns {{ token: string, expiresAt: string, user: object }}
 */
function buildSession(user) {
  const { token, expiresAt } = signToken(user);
  return { token, expiresAt, user: toPublicUser(user) };
}

/**
 * Verifies credentials and issues a token.
 * The same generic error is returned for an unknown user and a wrong password
 * to avoid revealing which usernames exist.
 * @param {{ username?: string, password?: string }} credentials
 * @returns {Promise<{ token: string, expiresAt: string, user: object }>}
 */
export async function login({ username, password } = {}) {
  if (!username || !password) throw AppError.badRequest('יש להזין שם משתמש וסיסמה');
  const user = await userRepository.findByUsername(String(username).trim());
  if (!user || !verifyPassword(password, user.password)) {
    throw AppError.unauthorized('שם משתמש או סיסמה שגויים');
  }
  return buildSession(user);
}

/**
 * Registers a new self-service user. Self-registered users are always `roommate`;
 * an optional `inviteCode` joins them to an existing apartment (capacity checked).
 * @param {{ name?: string, username?: string, password?: string, phone?: string, inviteCode?: string }} input
 * @returns {Promise<{ token: string, expiresAt: string, user: object }>}
 */
export async function register(input = {}) {
  const data = pickEntityFields('user', input, { omit: ['role', 'apartmentId'] });
  if (data.username) data.username = data.username.toLowerCase();
  data.role = 'roommate';
  data.apartmentId = null;

  const inviteCode = typeof input.inviteCode === 'string' ? input.inviteCode.trim().toUpperCase() : '';
  if (inviteCode) {
    const apartment = await apartmentRepository.findByInviteCode(inviteCode);
    if (!apartment) throw AppError.notFound('קוד ההזמנה לא נמצא');
    await assertApartmentHasRoom(apartment);
    data.apartmentId = apartment.id;
  }

  assertValidEntity('user', data);
  if (await userRepository.findByUsername(data.username)) throw AppError.conflict('שם המשתמש כבר תפוס');

  const user = await userRepository.create({ ...data, password: hashPassword(data.password) });
  return buildSession(user);
}

/**
 * Registers a new apartment together with its first user, who becomes the
 * apartment's lead. Both are validated before anything is saved; if creating
 * the user fails, the new apartment is removed again, so nothing is left half-done.
 * The other roommates then join with the apartment's invite code.
 * @param {{ name?: string, username?: string, password?: string, phone?: string,
 *   apartment?: { name?: string, city?: string, address?: string, totalRent?: number, maxRoommates?: number } }} input
 * @returns {Promise<{ token: string, expiresAt: string, user: object }>}
 */
export async function registerApartment(input = {}) {
  const data = pickEntityFields('user', input, { omit: ['role', 'apartmentId'] });
  if (data.username) data.username = data.username.toLowerCase();
  data.role = 'lead';
  data.apartmentId = 1; // placeholder so validation passes; replaced with the real id below
  assertValidEntity('user', data);
  if (await userRepository.findByUsername(data.username)) throw AppError.conflict('שם המשתמש כבר תפוס');

  const apartmentData = await prepareNewApartment(input.apartment);
  const apartment = await apartmentRepository.create(apartmentData);
  try {
    const user = await userRepository.create({ ...data, apartmentId: apartment.id, password: hashPassword(data.password) });
    return buildSession(user);
  } catch (error) {
    await apartmentRepository.remove(apartment.id);
    throw error;
  }
}

/**
 * Loads the current user by id (used by `requireAuth` and `GET /api/auth/me`).
 * @param {number} userId
 * @returns {Promise<object>} Public user.
 */
export async function getCurrentUser(userId) {
  const user = await userRepository.findById(userId);
  if (!user) throw AppError.unauthorized('המשתמש אינו קיים יותר');
  return toPublicUser(user);
}
