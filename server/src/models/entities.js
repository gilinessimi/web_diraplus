/**
 * @file Domain entities of DiraPlus: enumerations, field rules and validation helpers.
 *
 * These rules are the single source of truth for the shape of every document.
 * Services (Phase 2) use {@link validateEntity} / {@link assertValidEntity} before
 * calling repositories, and the seed verification uses them as an integrity check.
 */

/* ============================================================ enumerations */

/** Authenticated user roles stored in the `users` collection. */
export const USER_ROLES = Object.freeze(['lead', 'roommate']);

/** All access levels, including the unauthenticated guest. */
export const ACCESS_ROLES = Object.freeze(['guest', ...USER_ROLES]);

/** Hebrew display labels for roles. */
export const ROLE_LABELS = Object.freeze({
  lead: 'אחראי דירה',
  roommate: 'שותף',
  guest: 'אורח',
});

export const LISTING_STATUSES = Object.freeze(['open', 'filled']);

export const ROOM_TYPES = Object.freeze(['חדר פרטי', 'חדר עם שירותים צמודים', 'יחידת הורים', 'חדר משותף']);

export const AMENITIES = Object.freeze([
  'מזגן',
  'מרפסת',
  'חניה',
  'מעלית',
  'מרוהט',
  'ממ"ד',
  'מכונת כביסה',
  'WiFi',
  'חיות מחמד',
]);

export const EXPENSE_CATEGORIES = Object.freeze(['חשבונות', 'קניות', 'תחזוקה', 'ועד בית', 'אחר']);

export const EVENT_TYPES = Object.freeze(['תורנות ניקיון', 'תשלום חשבון', 'אירוח', 'ביקור שוכר']);

export const APPLICATION_STATUSES = Object.freeze(['registered', 'approved']);

/** Hebrew display labels for application statuses. */
export const APPLICATION_STATUS_LABELS = Object.freeze({
  registered: 'נרשם',
  approved: 'אושר',
});

/* ================================================================== errors */

/**
 * Error thrown when an entity fails validation. Carries HTTP status 400 so the
 * error middleware (Phase 2) can translate it directly into a response.
 */
export class EntityValidationError extends Error {
  /**
   * @param {string} entityName
   * @param {{ field: string, message: string }[]} errors
   */
  constructor(entityName, errors) {
    super(errors.map((error) => error.message).join(' | ') || 'נתונים לא תקינים');
    this.name = 'EntityValidationError';
    this.entity = entityName;
    this.status = 400;
    this.code = 'VALIDATION_ERROR';
    this.details = errors;
  }
}

/* =========================================================== field rules */

/**
 * @typedef {object} FieldRule
 * @property {string} label - Hebrew field label used in error messages.
 * @property {'string'|'number'|'integer'|'boolean'|'array'|'isoDate'} type
 * @property {boolean} [required]
 * @property {boolean} [nullable]
 * @property {readonly unknown[]} [enum]
 * @property {number} [min] @property {number} [max]
 * @property {number} [minLength] @property {number} [maxLength]
 * @property {RegExp} [pattern]
 * @property {'string'|'number'|'integer'} [itemType]
 * @property {readonly unknown[]} [itemEnum]
 * @property {number} [minItems]
 */

const PHONE_PATTERN = /^0\d{1,2}-?\d{7}$/;
const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/;

const idRule = (label, extra = {}) => ({ label, type: 'integer', min: 1, ...extra });

/**
 * Field rules per entity. The keys of each entry define the allowed fields.
 * `id` and `createdAt` are assigned by repositories and therefore not listed.
 * @type {Record<string, Record<string, FieldRule>>}
 */
export const ENTITY_RULES = Object.freeze({
  apartment: {
    name: { label: 'שם הדירה', type: 'string', required: true, minLength: 2, maxLength: 80 },
    city: { label: 'עיר', type: 'string', required: true, minLength: 2, maxLength: 40 },
    address: { label: 'כתובת', type: 'string', required: true, minLength: 3, maxLength: 120 },
    totalRent: { label: 'שכר דירה כולל', type: 'number', required: true, min: 0, max: 100000 },
    maxRoommates: { label: 'מספר שותפים מקסימלי', type: 'integer', required: true, min: 1, max: 12 },
    inviteCode: { label: 'קוד הזמנה', type: 'string', required: true, minLength: 4, maxLength: 20 },
  },
  user: {
    name: { label: 'שם מלא', type: 'string', required: true, minLength: 2, maxLength: 60 },
    username: { label: 'שם משתמש', type: 'string', required: true, pattern: USERNAME_PATTERN },
    password: { label: 'סיסמה', type: 'string', required: true, minLength: 4, maxLength: 200 },
    role: { label: 'תפקיד', type: 'string', required: true, enum: USER_ROLES },
    apartmentId: idRule('דירה', { nullable: true }),
    phone: { label: 'טלפון', type: 'string', pattern: PHONE_PATTERN },
  },
  listing: {
    apartmentId: idRule('דירה', { required: true }),
    publisherId: idRule('מפרסם', { required: true }),
    title: { label: 'כותרת', type: 'string', required: true, minLength: 3, maxLength: 100 },
    city: { label: 'עיר', type: 'string', required: true, minLength: 2, maxLength: 40 },
    neighborhood: { label: 'שכונה', type: 'string', required: true, minLength: 2, maxLength: 60 },
    monthlyRent: { label: 'שכר דירה חודשי', type: 'number', required: true, min: 0, max: 50000 },
    moveInDate: { label: 'תאריך כניסה', type: 'isoDate', required: true },
    roomType: { label: 'סוג חדר', type: 'string', required: true, enum: ROOM_TYPES },
    amenities: { label: 'מאפיינים', type: 'array', itemType: 'string', itemEnum: AMENITIES },
    description: { label: 'תיאור', type: 'string', maxLength: 2000 },
    status: { label: 'סטטוס', type: 'string', required: true, enum: LISTING_STATUSES },
    contactPhone: { label: 'טלפון ליצירת קשר', type: 'string', required: true, pattern: PHONE_PATTERN },
  },
  expense: {
    apartmentId: idRule('דירה', { required: true }),
    paidByUserId: idRule('שולם על ידי', { required: true }),
    title: { label: 'תיאור ההוצאה', type: 'string', required: true, minLength: 2, maxLength: 100 },
    amount: { label: 'סכום', type: 'number', required: true, min: 0.01, max: 1000000 },
    category: { label: 'קטגוריה', type: 'string', required: true, enum: EXPENSE_CATEGORIES },
    splitBetweenUserIds: {
      label: 'מתחלקים בהוצאה',
      type: 'array',
      required: true,
      itemType: 'integer',
      minItems: 1,
    },
    date: { label: 'תאריך', type: 'isoDate', required: true },
  },
  event: {
    apartmentId: idRule('דירה', { required: true }),
    listingId: idRule('מודעה', { nullable: true }),
    title: { label: 'כותרת', type: 'string', required: true, minLength: 2, maxLength: 100 },
    type: { label: 'סוג אירוע', type: 'string', required: true, enum: EVENT_TYPES },
    assignedUserId: idRule('אחראי', { nullable: true }),
    startsAt: { label: 'שעת התחלה', type: 'isoDate', required: true },
    endTime: { label: 'שעת סיום', type: 'isoDate', required: true },
  },
  application: {
    listingId: idRule('מודעה', { required: true }),
    userId: idRule('משתמש', { required: true }),
    message: { label: 'הודעה', type: 'string', maxLength: 1000 },
    status: { label: 'סטטוס', type: 'string', required: true, enum: APPLICATION_STATUSES },
  },
  cancellation: {
    listingId: idRule('מודעה', { required: true }),
    userId: idRule('משתמש', { required: true }),
    reason: { label: 'סיבת ביטול', type: 'string', maxLength: 500 },
    cancelledAt: { label: 'מועד ביטול', type: 'isoDate', required: true },
  },
  view: {
    listingId: idRule('מודעה', { required: true }),
    userId: idRule('משתמש', { nullable: true }),
    viewedAt: { label: 'מועד צפייה', type: 'isoDate', required: true },
  },
});

/**
 * Cross-field rules evaluated after the per-field checks.
 * @type {Record<string, (data: object) => { field: string, message: string }[]>}
 */
const ENTITY_REFINEMENTS = {
  event: (data) =>
    data.startsAt && data.endTime && Date.parse(data.endTime) <= Date.parse(data.startsAt)
      ? [{ field: 'endTime', message: 'שעת הסיום חייבת להיות אחרי שעת ההתחלה' }]
      : [],
  expense: (data) =>
    Array.isArray(data.splitBetweenUserIds) &&
    new Set(data.splitBetweenUserIds).size !== data.splitBetweenUserIds.length
      ? [{ field: 'splitBetweenUserIds', message: 'משתמש מופיע יותר מפעם אחת בחלוקת ההוצאה' }]
      : [],
};

/* ============================================================== validation */

/**
 * Checks that a value matches a primitive type name.
 * @param {unknown} value
 * @param {string} type
 * @returns {boolean}
 */
function isOfType(value, type) {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'integer':
      return Number.isInteger(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'array':
      return Array.isArray(value);
    case 'isoDate':
      return typeof value === 'string' && !Number.isNaN(Date.parse(value));
    default:
      return false;
  }
}

const TYPE_LABELS = {
  string: 'טקסט',
  number: 'מספר',
  integer: 'מספר שלם',
  boolean: 'כן/לא',
  array: 'רשימה',
  isoDate: 'תאריך',
};

/**
 * Validates a single field value against its rule.
 * @param {string} field
 * @param {unknown} value
 * @param {FieldRule} rule
 * @returns {string|null} Hebrew error message, or null when valid.
 */
function validateField(field, value, rule) {
  const { label } = rule;
  if (value === null) return rule.nullable ? null : `השדה "${label}" אינו יכול להיות ריק`;
  if (!isOfType(value, rule.type)) return `השדה "${label}" חייב להיות ${TYPE_LABELS[rule.type]}`;

  if (rule.type === 'string') {
    if (rule.required && value.trim() === '') return `השדה "${label}" הוא שדה חובה`;
    if (rule.minLength !== undefined && value.trim().length < rule.minLength) {
      return `השדה "${label}" חייב להכיל לפחות ${rule.minLength} תווים`;
    }
    if (rule.maxLength !== undefined && value.length > rule.maxLength) {
      return `השדה "${label}" יכול להכיל עד ${rule.maxLength} תווים`;
    }
    if (rule.pattern && value !== '' && !rule.pattern.test(value)) return `הערך בשדה "${label}" אינו בפורמט תקין`;
  }

  if (rule.type === 'number' || rule.type === 'integer') {
    if (rule.min !== undefined && value < rule.min) return `השדה "${label}" חייב להיות לפחות ${rule.min}`;
    if (rule.max !== undefined && value > rule.max) return `השדה "${label}" יכול להיות לכל היותר ${rule.max}`;
  }

  if (rule.enum && !rule.enum.includes(value)) {
    return `הערך בשדה "${label}" אינו חוקי (ערכים אפשריים: ${rule.enum.join(', ')})`;
  }

  if (rule.type === 'array') {
    if (rule.minItems !== undefined && value.length < rule.minItems) {
      return `השדה "${label}" חייב להכיל לפחות ${rule.minItems} פריטים`;
    }
    if (rule.itemType && !value.every((item) => isOfType(item, rule.itemType))) {
      return `כל הפריטים בשדה "${label}" חייבים להיות ${TYPE_LABELS[rule.itemType]}`;
    }
    if (rule.itemEnum) {
      const invalid = value.filter((item) => !rule.itemEnum.includes(item));
      if (invalid.length) return `ערכים לא חוקיים בשדה "${label}": ${invalid.join(', ')}`;
    }
  }

  return null;
}

/**
 * Validates entity data against {@link ENTITY_RULES}.
 *
 * @param {keyof typeof ENTITY_RULES} entityName - e.g. "listing".
 * @param {object} data - Candidate document (without `id` / `createdAt`).
 * @param {{ partial?: boolean }} [options] - `partial: true` validates an update
 *   payload: only the fields present are checked and required fields may be absent.
 * @returns {{ valid: boolean, errors: { field: string, message: string }[] }}
 */
export function validateEntity(entityName, data, { partial = false } = {}) {
  const rules = ENTITY_RULES[entityName];
  if (!rules) throw new Error(`Unknown entity "${entityName}"`);
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    return { valid: false, errors: [{ field: '*', message: 'גוף הבקשה אינו תקין' }] };
  }

  const errors = [];
  for (const [field, rule] of Object.entries(rules)) {
    const value = data[field];
    if (value === undefined) {
      if (rule.required && !partial) errors.push({ field, message: `השדה "${rule.label}" הוא שדה חובה` });
      continue;
    }
    const message = validateField(field, value, rule);
    if (message) errors.push({ field, message });
  }

  if (!errors.length && ENTITY_REFINEMENTS[entityName]) errors.push(...ENTITY_REFINEMENTS[entityName](data));
  return { valid: errors.length === 0, errors };
}

/**
 * Validates and throws {@link EntityValidationError} on failure.
 * @param {keyof typeof ENTITY_RULES} entityName
 * @param {object} data
 * @param {{ partial?: boolean }} [options]
 * @returns {object} The same data, for chaining.
 */
export function assertValidEntity(entityName, data, options) {
  const { valid, errors } = validateEntity(entityName, data, options);
  if (!valid) throw new EntityValidationError(entityName, errors);
  return data;
}

/**
 * Returns a copy containing only the fields allowed for the entity, with
 * string values trimmed. Protects against mass-assignment of e.g. `role` or `id`.
 * @param {keyof typeof ENTITY_RULES} entityName
 * @param {object} data
 * @param {{ omit?: string[] }} [options] - Additional fields to drop.
 * @returns {object}
 */
export function pickEntityFields(entityName, data = {}, { omit = [] } = {}) {
  const rules = ENTITY_RULES[entityName];
  if (!rules) throw new Error(`Unknown entity "${entityName}"`);
  const result = {};
  for (const field of Object.keys(rules)) {
    if (omit.includes(field) || data[field] === undefined) continue;
    const value = data[field];
    result[field] = typeof value === 'string' && field !== 'password' ? value.trim() : value;
  }
  return result;
}
