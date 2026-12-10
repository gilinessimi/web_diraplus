/**
 * @file Central environment configuration for the DiraPlus server.
 * Loads `server/.env` (if present) using Node's built-in loader and exposes
 * one frozen configuration object. The other modules read their settings from
 * this object (only the request logger also checks NODE_ENV=test directly).
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const envFile = path.join(serverRoot, '.env');

if (existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envFile);
}

/**
 * Parses a boolean-like environment variable.
 * @param {string|undefined} value - Raw value from process.env.
 * @param {boolean} fallback - Value used when the variable is not set.
 * @returns {boolean}
 */
function toBool(value, fallback) {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
}

/**
 * Parses a numeric environment variable.
 * @param {string|undefined} value - Raw value from process.env.
 * @param {number} fallback - Value used when the variable is missing or invalid.
 * @returns {number}
 */
function toNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== '' && value !== undefined ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV || 'development';

/**
 * Immutable application configuration.
 * @type {Readonly<{
 *   nodeEnv: string, isProduction: boolean, port: number,
 *   mongoUri: string, dbName: string,
 *   tokenSecret: string, tokenTtlHours: number,
 *   clientOrigins: string[], seedOnEmpty: boolean,
 *   allowMemoryFallback: boolean, schemaValidationAction: 'warn'|'error'
 * }>}
 */
export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: toNumber(process.env.PORT, 4000),
  mongoUri: (process.env.MONGODB_URI || '').trim(),
  dbName: process.env.MONGODB_DB_NAME || 'diraplus',
  tokenSecret: process.env.TOKEN_SECRET || 'diraplus-dev-secret-change-me',
  tokenTtlHours: toNumber(process.env.TOKEN_TTL_HOURS, 12),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  seedOnEmpty: toBool(process.env.SEED_ON_EMPTY, true),
  allowMemoryFallback: toBool(process.env.ALLOW_MEMORY_FALLBACK, true),
  schemaValidationAction: process.env.SCHEMA_VALIDATION_ACTION === 'error' ? 'error' : 'warn',
});

if (env.isProduction && !process.env.TOKEN_SECRET) {
  console.warn('[config] WARNING: TOKEN_SECRET is not set - using the insecure development secret. Set it in the Vercel project environment variables!');
}
