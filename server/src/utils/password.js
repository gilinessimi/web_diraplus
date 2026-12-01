/**
 * @file Password hashing utilities based on Node's built-in `crypto.scrypt`
 * (no native dependencies, so it deploys cleanly to Render).
 *
 * Stored format: `scrypt$<saltHex>$<hashHex>`
 */
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const KEY_LENGTH = 64;
const PREFIX = 'scrypt';

/**
 * Hashes a plain-text password with a random salt.
 * @param {string} plainPassword
 * @returns {string} Encoded hash string safe to store in the database.
 */
export function hashPassword(plainPassword) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(String(plainPassword), salt, KEY_LENGTH).toString('hex');
  return `${PREFIX}$${salt}$${hash}`;
}

/**
 * Verifies a plain-text password against a stored hash using a constant-time comparison.
 * @param {string} plainPassword
 * @param {string} storedHash - Value produced by {@link hashPassword}.
 * @returns {boolean} True when the password matches.
 */
export function verifyPassword(plainPassword, storedHash) {
  if (typeof storedHash !== 'string') return false;
  const [prefix, salt, hash] = storedHash.split('$');
  if (prefix !== PREFIX || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(String(plainPassword), salt, expected.length);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * @param {unknown} value
 * @returns {boolean} True when the value is already an encoded hash.
 */
export function isPasswordHash(value) {
  return typeof value === 'string' && value.startsWith(`${PREFIX}$`) && value.split('$').length === 3;
}
