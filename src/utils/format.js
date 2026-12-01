/**
 * @file Hebrew (he-IL) formatting helpers. Dates are shown in Israel time.
 */
const TIME_ZONE = 'Asia/Jerusalem';

const currencyFormatter = new Intl.NumberFormat('he-IL', { style: 'currency', currency: 'ILS', maximumFractionDigits: 2 });
const numberFormatter = new Intl.NumberFormat('he-IL');
const dateFormatter = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE });
const dateTimeFormatter = new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
const timeFormatter = new Intl.DateTimeFormat('he-IL', { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
const relativeFormatter = new Intl.RelativeTimeFormat('he-IL', { numeric: 'auto' });

/** @param {number} amount @returns {string} e.g. "‏1,250.50 ‏₪" */
export const formatCurrency = (amount) => currencyFormatter.format(Number(amount) || 0);

/** @param {number} value @returns {string} */
export const formatNumber = (value) => numberFormatter.format(Number(value) || 0);

/**
 * @param {string|Date} value - ISO timestamp or YYYY-MM-DD.
 * @returns {string} e.g. "3 בנוב׳ 2026"
 */
export function formatDate(value) {
  if (!value) return '';
  const date = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date);
}

/** @param {string|Date} value @returns {string} e.g. "3 בנוב׳, 18:30" */
export const formatDateTime = (value) => (value ? dateTimeFormatter.format(new Date(value)) : '');

/** @param {string|Date} value @returns {string} e.g. "18:30" */
export const formatTime = (value) => (value ? timeFormatter.format(new Date(value)) : '');

/**
 * Relative time in Hebrew ("לפני 3 ימים", "בעוד שעתיים").
 * @param {string|Date} value
 * @param {Date} [now=new Date()]
 * @returns {string}
 */
export function formatRelative(value, now = new Date()) {
  const diffSeconds = (new Date(value).getTime() - now.getTime()) / 1000;
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, seconds] of units) {
    if (Math.abs(diffSeconds) >= seconds) return relativeFormatter.format(Math.round(diffSeconds / seconds), unit);
  }
  return 'עכשיו';
}

/** Hebrew role labels (fallback when server meta is not loaded yet). */
export const ROLE_LABELS = { lead: 'אחראי דירה', roommate: 'שותף', guest: 'אורח' };
