/**
 * @file Screen registry: path, Hebrew label, allowed roles and nav visibility.
 * This is the frontend half of RBAC - the backend enforces the same rules.
 */

const ALL = ['guest', 'roommate', 'lead'];
const MEMBERS = ['roommate', 'lead'];

/**
 * @typedef {object} ScreenConfig
 * @property {string} label - Hebrew title.
 * @property {string[]} roles - Roles allowed to open the screen.
 * @property {boolean} [nav] - Shown in the header navigation.
 * @property {string} [icon] - Icon name (components/ui/Icon.jsx).
 */

/** @type {Record<string, ScreenConfig>} */
export const SCREENS = Object.freeze({
  home: { label: 'בית', roles: ALL, nav: true, icon: 'home' },
  listings: { label: 'לוח חדרים', roles: ALL, nav: true, icon: 'search' },
  activity: { label: 'האזור שלי', roles: MEMBERS, nav: true, icon: 'user' },
  expenses: { label: 'הוצאות', roles: MEMBERS, nav: true, icon: 'wallet' },
  calendar: { label: 'יומן', roles: MEMBERS, nav: true, icon: 'calendar' },
  stats: { label: 'סטטיסטיקה', roles: MEMBERS, nav: true, icon: 'chart' },
  lead: { label: 'ניהול דירה', roles: ['lead'], nav: true, icon: 'key' },
  login: { label: 'התחברות', roles: ['guest'] },
  register: { label: 'הרשמה', roles: ['guest'] },
});

/**
 * @param {string} screen
 * @param {string} role
 * @returns {boolean}
 */
export function canAccess(screen, role) {
  return Boolean(SCREENS[screen]?.roles.includes(role));
}

/**
 * Navigation items visible for a role.
 * @param {string} role
 * @returns {{ key: string, label: string, icon?: string }[]}
 */
export function navItemsFor(role) {
  return Object.entries(SCREENS)
    .filter(([, config]) => config.nav && config.roles.includes(role))
    .map(([key, { label, icon }]) => ({ key, label, icon }));
}
