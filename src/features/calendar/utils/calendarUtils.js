/**
 * @file Pure calendar helpers (Hebrew week starts on Sunday).
 */
import { toDateKey } from '../../../utils/dates.js';

export const WEEKDAYS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
export const WEEKDAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

const monthTitleFormatter = new Intl.DateTimeFormat('he-IL', { month: 'long', year: 'numeric' });
const dayTitleFormatter = new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Builds a 6-week (42 cells) grid for a month, padded with adjacent-month days.
 * @param {number} year
 * @param {number} month - 0-based.
 * @returns {{ key: string, day: number, inMonth: boolean, date: Date }[]}
 */
export function buildMonthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return { key: toDateKey(date), day: date.getDate(), inMonth: date.getMonth() === month, date };
  });
}

/**
 * Groups events by the local date of their start time.
 * @param {object[]} events
 * @returns {Map<string, object[]>} dateKey -> events sorted by start.
 */
export function groupEventsByDay(events) {
  const map = new Map();
  [...events]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .forEach((event) => {
      const key = toDateKey(event.startsAt);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(event);
    });
  return map;
}

/** @param {number} year @param {number} month @returns {string} "נובמבר 2026" */
export const formatMonthTitle = (year, month) => monthTitleFormatter.format(new Date(year, month, 1));

/** @param {string} dateKey @returns {string} "יום שלישי, 3 בנובמבר" */
export const formatDayTitle = (dateKey) => dayTitleFormatter.format(new Date(`${dateKey}T12:00:00`));
