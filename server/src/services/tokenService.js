/**
 * @file Signed Bearer tokens (JWT-compatible, HS256) implemented with Node's
 * `crypto` module - no external dependency.
 *
 * Format: `base64url(header).base64url(payload).base64url(HMAC-SHA256(header.payload))`
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const HEADER = { alg: 'HS256', typ: 'JWT' };
const SECONDS_PER_HOUR = 3600;

/** @param {object} value @returns {string} */
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** @param {string} data @returns {string} */
const sign = (data) => createHmac('sha256', env.tokenSecret).update(data).digest('base64url');

/**
 * Creates a signed token for a user.
 * @param {{ id: number, role: string }} user
 * @param {{ ttlHours?: number }} [options]
 * @returns {{ token: string, expiresAt: string }}
 */
export function signToken(user, { ttlHours = env.tokenTtlHours } = {}) {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = { sub: user.id, role: user.role, iat: issuedAt, exp: issuedAt + Math.round(ttlHours * SECONDS_PER_HOUR) };
  const unsigned = `${encode(HEADER)}.${encode(payload)}`;
  return { token: `${unsigned}.${sign(unsigned)}`, expiresAt: new Date(payload.exp * 1000).toISOString() };
}

/**
 * Verifies signature and expiry of a token.
 * @param {string} token
 * @returns {{ sub: number, role: string, iat: number, exp: number }} The payload.
 * @throws {AppError} 401 when the token is malformed, tampered with or expired.
 */
export function verifyToken(token) {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 3) throw AppError.unauthorized('אסימון ההתחברות אינו תקין');

  const [header, payload, signature] = parts;
  const expected = Buffer.from(sign(`${header}.${payload}`));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
    throw AppError.unauthorized('אסימון ההתחברות אינו תקין');
  }

  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    throw AppError.unauthorized('אסימון ההתחברות אינו תקין');
  }
  if (!Number.isInteger(decoded.sub) || typeof decoded.exp !== 'number') {
    throw AppError.unauthorized('אסימון ההתחברות אינו תקין');
  }
  if (decoded.exp * 1000 <= Date.now()) throw AppError.unauthorized('פג תוקף ההתחברות, יש להתחבר מחדש');
  return decoded;
}

/**
 * Extracts the token from an `Authorization: Bearer <token>` header.
 * @param {string|undefined} header
 * @returns {string|null}
 */
export function extractBearerToken(header) {
  if (typeof header !== 'string') return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}
