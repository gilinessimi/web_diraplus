/**
 * @file Login form state & logic (kept out of the presentational component).
 */
import { useCallback, useState } from 'react';
import { useSession } from '../../../app/hooks/useSession.js';
import { hasErrors, validateLogin } from '../../../utils/validators.js';

const EMPTY = { username: '', password: '' };

/**
 * @returns {{
 *   values: typeof EMPTY, errors: Record<string, string>, serverError: string|null, isSubmitting: boolean,
 *   onChange: (field: keyof typeof EMPTY) => (event: React.ChangeEvent<HTMLInputElement>) => void,
 *   onSubmit: (event?: React.FormEvent) => Promise<void>,
 *   fillDemo: (demo: { username: string, password: string }) => void,
 *   quickLogin: (demo: { username: string, password: string }) => Promise<void>
 * }}
 */
export function useLoginForm() {
  const { login, isLoggingIn } = useSession();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);

  const onChange = useCallback(
    (field) => (event) => {
      const { value } = event.target;
      setValues((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => ({ ...prev, [field]: '' }));
      setServerError(null);
    },
    [],
  );

  const submitValues = useCallback(
    async (credentials) => {
      const validation = validateLogin(credentials);
      setErrors(validation);
      if (hasErrors(validation)) return;
      const result = await login(credentials);
      if (!result.ok) setServerError(result.error.message);
    },
    [login],
  );

  const onSubmit = useCallback(
    async (event) => {
      event?.preventDefault();
      await submitValues(values);
    },
    [submitValues, values],
  );

  const fillDemo = useCallback((demo) => {
    setValues({ username: demo.username, password: demo.password });
    setErrors({});
    setServerError(null);
  }, []);

  const quickLogin = useCallback(
    async (demo) => {
      fillDemo(demo);
      await submitValues({ username: demo.username, password: demo.password });
    },
    [fillDemo, submitValues],
  );

  return { values, errors, serverError, isSubmitting: isLoggingIn, onChange, onSubmit, fillDemo, quickLogin };
}
