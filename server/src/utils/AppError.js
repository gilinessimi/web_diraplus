/**
 * @file Application error type carrying an HTTP status, a machine-readable code
 * and optional details. Services throw these; the error middleware renders them.
 */
export class AppError extends Error {
  /**
   * @param {number} status - HTTP status code.
   * @param {string} message - Hebrew, user-facing message.
   * @param {string} [code] - Machine-readable code, e.g. "FORBIDDEN".
   * @param {unknown} [details] - Extra structured data (validation errors, conflicts...).
   */
  constructor(status, message, code = 'ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** @param {string} [message] @param {unknown} [details] */
  static badRequest(message = 'בקשה לא תקינה', details) {
    return new AppError(400, message, 'BAD_REQUEST', details);
  }

  /** @param {string} [message] */
  static unauthorized(message = 'יש להתחבר כדי לבצע פעולה זו') {
    return new AppError(401, message, 'UNAUTHORIZED');
  }

  /** @param {string} [message] */
  static forbidden(message = 'אין לך הרשאה לבצע פעולה זו') {
    return new AppError(403, message, 'FORBIDDEN');
  }

  /** @param {string} [message] */
  static notFound(message = 'הפריט המבוקש לא נמצא') {
    return new AppError(404, message, 'NOT_FOUND');
  }

  /** @param {string} message @param {unknown} [details] */
  static conflict(message, details) {
    return new AppError(409, message, 'CONFLICT', details);
  }
}

/**
 * Parses a positive integer id (route param / body field) or throws 400.
 * @param {unknown} value
 * @param {string} [label='מזהה']
 * @returns {number}
 */
export function parseId(value, label = 'מזהה') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest(`${label} אינו תקין`);
  return id;
}

/**
 * Like {@link parseId} but returns `undefined` for empty values.
 * @param {unknown} value
 * @param {string} [label]
 * @returns {number|undefined}
 */
export function parseOptionalId(value, label) {
  if (value === undefined || value === null || value === '') return undefined;
  return parseId(value, label);
}
