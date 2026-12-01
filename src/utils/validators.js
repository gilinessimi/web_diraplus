/**
 * @file Client-side form validation mirroring the server's entity rules
 * (server/src/models/entities.js). The server remains the source of truth;
 * these checks only give instant Hebrew feedback before submitting.
 */

export const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,30}$/;
export const PHONE_PATTERN = /^0\d{1,2}-?\d{7}$/;

/**
 * @param {{ username: string, password: string }} values
 * @returns {Record<string, string>} Field -> error message (empty when valid).
 */
export function validateLogin({ username, password }) {
  const errors = {};
  if (!username.trim()) errors.username = 'יש להזין שם משתמש';
  if (!password) errors.password = 'יש להזין סיסמה';
  return errors;
}

/**
 * @param {{ name: string, username: string, password: string, confirmPassword: string, phone: string, inviteCode: string }} values
 * @returns {Record<string, string>}
 */
export function validateRegister({ name, username, password, confirmPassword, phone, inviteCode }) {
  const errors = {};
  if (name.trim().length < 2) errors.name = 'השם חייב להכיל לפחות 2 תווים';
  if (!USERNAME_PATTERN.test(username.trim())) {
    errors.username = 'שם משתמש: 3-30 תווים באנגלית, ספרות או _ . -';
  }
  if (password.length < 4) errors.password = 'הסיסמה חייבת להכיל לפחות 4 תווים';
  if (confirmPassword !== password) errors.confirmPassword = 'הסיסמאות אינן תואמות';
  if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) errors.phone = 'מספר טלפון לא תקין (לדוגמה 050-1234567)';
  if (inviteCode.trim() && inviteCode.trim().length < 4) errors.inviteCode = 'קוד הזמנה לא תקין';
  return errors;
}

/**
 * Details of a new apartment (register-an-apartment form and the lead's edit form).
 * Mirrors the server's apartment rules.
 * @param {{ aptName: string, city: string, address: string, totalRent: string|number, maxRoommates: string|number }} values
 * @returns {Record<string, string>}
 */
export function validateApartment({ aptName, city, address, totalRent, maxRoommates }) {
  const errors = {};
  if (aptName.trim().length < 2) errors.aptName = 'שם הדירה חייב להכיל לפחות 2 תווים';
  if (city.trim().length < 2) errors.city = 'יש להזין עיר';
  if (address.trim().length < 2) errors.address = 'יש להזין כתובת';
  const rent = Number(totalRent);
  if (totalRent === '' || !(rent >= 0) || rent > 100000) errors.totalRent = 'סכום לא תקין';
  const max = Number(maxRoommates);
  if (!Number.isInteger(max) || max < 1 || max > 12) errors.maxRoommates = 'מספר בין 1 ל-12';
  return errors;
}

/**
 * @param {Record<string, string>} errors
 * @returns {boolean}
 */
export const hasErrors = (errors) => Object.values(errors).some(Boolean);
