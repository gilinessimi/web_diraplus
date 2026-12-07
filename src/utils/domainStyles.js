/**
 * @file Visual vocabulary for domain values (badge tones, calendar dots, labels).
 * Color always accompanies a text label - never color alone.
 */

/** Expense category -> Badge tone. */
export const EXPENSE_CATEGORY_TONES = Object.freeze({
  'חשבונות': 'sky',
  'קניות': 'green',
  'תחזוקה': 'amber',
  'ועד בית': 'violet',
  'אחר': 'slate',
});

/** Calendar event type -> Badge tone + dot class. */
export const EVENT_TYPE_STYLES = Object.freeze({
  'תורנות ניקיון': { tone: 'sky', dot: 'bg-sky-500' },
  'תשלום חשבון': { tone: 'amber', dot: 'bg-amber-500' },
  'אירוח': { tone: 'violet', dot: 'bg-violet-500' },
  'ביקור שוכר': { tone: 'green', dot: 'bg-emerald-500' },
});

/** Application status -> label + tone. */
export const APPLICATION_STATUS_STYLES = Object.freeze({
  registered: { label: 'נרשם/ה', tone: 'brand' },
  approved: { label: 'אושר/ה', tone: 'green' },
});

/** Listing status -> label + tone. */
export const LISTING_STATUS_STYLES = Object.freeze({
  open: { label: 'פנוי', tone: 'green' },
  filled: { label: 'אויש', tone: 'slate' },
});

/** Listing status choices for the listing form (same labels as above). */
export const LISTING_STATUS_OPTIONS = Object.freeze([
  { value: 'open', label: `${LISTING_STATUS_STYLES.open.label} - מקבל הרשמות` },
  { value: 'filled', label: LISTING_STATUS_STYLES.filled.label },
]);

/** Event types with special rules in the calendar form. */
export const EVENT_TYPES = Object.freeze({
  /** A room viewing: lead only, must be linked to an open listing. */
  VIEWING: 'ביקור שוכר',
  /** A bill reminder: does not use the shared space, so it never conflicts. */
  BILL: 'תשלום חשבון',
});

/** Role -> Badge tone. */
export const ROLE_TONES = Object.freeze({ lead: 'amber', roommate: 'brand' });
