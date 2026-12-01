import { Button, Icon, TextField } from '../../../shared/components/ui/index.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { AuthLayout } from '../components/AuthLayout.jsx';
import { DemoUsersBox } from '../components/DemoUsersBox.jsx';
import { useLoginForm } from '../hooks/useLoginForm.js';

/**
 * Login screen with the expandable demo-users box.
 * @returns {JSX.Element}
 */
export default function LoginPage() {
  const { values, errors, serverError, isSubmitting, onChange, onSubmit, fillDemo, quickLogin } = useLoginForm();
  const { navigate, redirectAfterLogin } = useNavigation();

  return (
    <AuthLayout title="התחברות" subtitle="ברוכים השבים! התחברו כדי לנהל את הדירה שלכם.">
      {redirectAfterLogin && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <Icon name="lock" className="h-4 w-4" />
          יש להתחבר כדי להמשיך לעמוד המבוקש
        </p>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <TextField
          label="שם משתמש"
          name="username"
          dir="ltr"
          autoComplete="username"
          value={values.username}
          onChange={onChange('username')}
          error={errors.username}
          required
        />
        <TextField
          label="סיסמה"
          name="password"
          type="password"
          dir="ltr"
          autoComplete="current-password"
          value={values.password}
          onChange={onChange('password')}
          error={errors.password}
          required
        />
        {serverError && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <Icon name="alert" className="h-4 w-4" />
            {serverError}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon="login">
          התחברות
        </Button>
      </form>

      <div className="mt-6">
        <DemoUsersBox onFill={fillDemo} onQuickLogin={quickLogin} disabled={isSubmitting} />
      </div>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        עדיין אין לך חשבון?{' '}
        <button type="button" onClick={() => navigate('register')} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
          להרשמה
        </button>
      </p>
    </AuthLayout>
  );
}
