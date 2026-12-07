/**
 * @file Local-date helpers for forms and the calendar (browser local time).
 */

const pad = (n) => String(n).padStart(2, '0');

/**
 * @param {Date|string} value
 * @returns {string} Local "YYYY-MM-DD".
 */
export function toDateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * @param {Date|string} value
 * @returns {string} Local "HH:mm".
 */
export function toTimeValue(value) {
  const date = value instanceof Date ? value : new Date(value);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Combines a local date and time into an ISO timestamp.
 * @param {string} dateKey - "YYYY-MM-DD"
 * @param {string} time - "HH:mm"
 * @returns {string|null} ISO string, or null when invalid.
 */
export function combineDateTime(dateKey, time) {
  if (!dateKey || !time) return null;
  const date = new Date(`${dateKey}T${time}:00`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/**
 * Converts a local "YYYY-MM-DD" to an ISO timestamp at local noon (stable across time zones).
 * @param {string} dateKey
 * @returns {string}
 */
export const dateKeyToIso = (dateKey) => new Date(`${dateKey}T12:00:00`).toISOString();

/** @returns {string} Today's local date key. */
export const todayKey = () => toDateKey(new Date());

/**
 * @param {string} isoOrKey
 * @returns {string} "YYYY-MM" of a timestamp or date key (local).
 */
export const toMonthKey = (isoOrKey) => (/^\d{4}-\d{2}-\d{2}$/.test(isoOrKey) ? isoOrKey.slice(0, 7) : toDateKey(isoOrKey).slice(0, 7));

const monthFormatter = new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' });

/**
 * @param {number} year
 * @param {number} month - 0-based (0 = January).
 * @returns {string} e.g. "נובמבר 2026"
 */
export function formatMonth(year, month) {
  return monthFormatter.format(new Date(year, month, 1));
}

/**
 * @param {string} monthKey - "YYYY-MM"
 * @returns {string} e.g. "נובמבר 2026"
 */
export function formatMonthKey(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  return formatMonth(year, month - 1);
}
