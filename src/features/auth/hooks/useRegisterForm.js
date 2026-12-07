/**
 * @file Registration form state & logic. Two modes:
 *  - `join`: create an account, optionally joining an apartment with an invite code;
 *  - `apartment`: register a new apartment - the user becomes its lead.
 */
import { useCallback, useState } from 'react';
import { useSession } from '../../../app/hooks/useSession.js';
import { hasErrors, validateApartment, validateRegister } from '../../../utils/validators.js';

/** Apartment fields as they are named in the form (`aptName` avoids a clash with the user's name). */
const APARTMENT_FIELDS = { name: 'aptName', city: 'city', address: 'address', totalRent: 'totalRent', maxRoommates: 'maxRoommates' };

/**
 * Maps server error codes to the field they belong to.
 * @param {import('../../../services/api.js').ApiError} error
 * @param {'join'|'apartment'} mode
 * @returns {Record<string, string>}
 */
function fieldErrorsFromServer(error, mode) {
  // "Username already taken" -> show it under the username field.
  if (error.status === 409 && /שם המשתמש/.test(error.message)) return { username: error.message };

  // Validation errors arrive as a list: [{ field: 'city', message: '...' }, ...].
  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    // In apartment mode the apartment's "name" field is called "aptName" in our form,
    // so apartment errors are renamed with APARTMENT_FIELDS before turning the list into { field: message }.
    const isApartmentError = mode === 'apartment' && error.details.some((d) => ['city', 'address', 'totalRent', 'maxRoommates'].includes(d.field));
    const fieldErrors = {};
    for (const detail of error.details) {
      let field = detail.field;
      if (isApartmentError && APARTMENT_FIELDS[field]) field = APARTMENT_FIELDS[field];
      fieldErrors[field] = detail.message;
    }
    return fieldErrors;
  }
  // Wrong invite code, or the apartment is full -> show it under the invite code field.
  if (/קוד ההזמנה|מלאה/.test(error.message)) return { inviteCode: error.message };
  return {};
}

/**
 * @param {{ initialInviteCode?: string, initialMode?: 'join'|'apartment' }} [options]
 * @returns {{
 *   mode: 'join'|'apartment', setMode: (mode: 'join'|'apartment') => void,
 *   values: object, errors: Record<string, string>, serverError: string|null, isSubmitting: boolean,
 *   onChange: (field: string) => (event: React.ChangeEvent<HTMLInputElement>) => void,
 *   onSubmit: (event?: React.FormEvent) => Promise<void>
 * }}
 */
export function useRegisterForm({ initialInviteCode = '', initialMode = 'join' } = {}) {
  const { register, registerApartment, isRegistering } = useSession();
  const [mode, setModeState] = useState(initialInviteCode ? 'join' : initialMode);
  const [values, setValues] = useState({
    name: '',
    username: '',
    password: '',
    confirmPassword: '',
    phone: '',
    inviteCode: initialInviteCode,
    aptName: '',
    city: '',
    address: '',
    totalRent: '',
    maxRoommates: '3',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const setMode = useCallback((next) => {
    setModeState(next);
    setErrors({});
    setServerError(null);
  }, []);

  const onChange = useCallback(
    (field) => (event) => {
      const value = field === 'inviteCode' ? event.target.value.toUpperCase() : event.target.value;
      setValues((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => ({ ...prev, [field]: '' }));
      setServerError(null);
    },
    [],
  );

  const onSubmit = useCallback(
    async (event) => {
      event?.preventDefault();
      const validation = {
        ...validateRegister(mode === 'join' ? values : { ...values, inviteCode: '' }),
        ...(mode === 'apartment' ? validateApartment(values) : {}),
      };
      setErrors(validation);
      if (hasErrors(validation)) return;

      const result =
        mode === 'apartment'
          ? await registerApartment({
              ...values,
              apartment: {
                name: values.aptName.trim(),
                city: values.city.trim(),
                address: values.address.trim(),
                totalRent: Number(values.totalRent),
                maxRoommates: Number(values.maxRoommates),
              },
            })
          : await register(values);
      if (!result.ok) {
        const fieldErrors = fieldErrorsFromServer(result.error, mode);
        setErrors(fieldErrors);
        if (!hasErrors(fieldErrors)) setServerError(result.error.message);
      }
    },
    [mode, register, registerApartment, values],
  );

  return { mode, setMode, values, errors, serverError, isSubmitting: isRegistering, onChange, onSubmit };
}
