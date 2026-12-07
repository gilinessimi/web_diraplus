/**
 * @file Shared helpers for the data-access layer.
 */

/** Projection that hides MongoDB's internal `_id` from all API-facing documents. */
export const NO_MONGO_ID = Object.freeze({ _id: 0 });

/** Fields that callers may never overwrite through an update. */
const IMMUTABLE_FIELDS = ['_id', 'id', 'createdAt'];

/**
 * @returns {string} Current time as an ISO-8601 string.
 */
export const nowIso = () => new Date().toISOString();

/**
 * Removes immutable and `undefined` fields from an update payload.
 * @param {object} changes
 * @returns {object} A safe `$set` payload.
 */
export function sanitizeChanges(changes = {}) {
  return Object.fromEntries(
    Object.entries(changes).filter(([key, value]) => !IMMUTABLE_FIELDS.includes(key) && value !== undefined),
  );
}

/**
 * Escapes user input for safe use inside a regular expression.
 * @param {string} text
 * @returns {string}
 */
export function escapeRegex(text) {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
