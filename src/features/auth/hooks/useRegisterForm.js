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
  if (error.status === 409 && /שם המשתמש/.test(error.message)) return { username: error.message };
  if (error.code === 'VALIDATION_ERROR' && Array.isArray(error.details)) {
    // In apartment mode the server validates the user first; apartment details come back with apartment field names.
    const isApartmentError = mode === 'apartment' && error.details.some((d) => ['city', 'address', 'totalRent', 'maxRoommates'].includes(d.field));
    return Object.fromEntries(error.details.map((d) => [isApartmentError ? APARTMENT_FIELDS[d.field] ?? d.field : d.field, d.message]));
  }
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
