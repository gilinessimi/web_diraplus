import { Button, Icon, Tabs, TextField } from '../../../shared/components/ui/index.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { AuthLayout } from '../components/AuthLayout.jsx';
import { DemoUsersBox } from '../components/DemoUsersBox.jsx';
import { useRegisterForm } from '../hooks/useRegisterForm.js';

const MODES = [
  { key: 'join', label: 'הצטרפות לדירה / חיפוש חדר' },
  { key: 'apartment', label: 'רישום דירה חדשה' },
];

/**
 * Registration screen with two modes:
 *  - join: a personal account, optionally joining an apartment with an invite code.
 *    `#/register/<INVITE-CODE>` pre-fills the code, so a lead can share a direct join link;
 *  - apartment: registers a new apartment, and the user becomes its lead (`#/register/apartment`).
 * The form is re-created when the link changes, so the right mode / code is pre-filled.
 * @returns {JSX.Element}
 */
export default function RegisterPage() {
  const { param } = useNavigation();
  return <RegisterForm key={param ?? ''} param={param} />;
}

/**
 * @param {{ param: string|null }} props
 * @returns {JSX.Element}
 */
function RegisterForm({ param }) {
  const { navigate } = useNavigation();
  const { login, isLoggingIn } = useSession();
  const { mode, setMode, values, errors, serverError, isSubmitting, onChange, onSubmit } = useRegisterForm({
    initialInviteCode: param && param !== 'apartment' ? param : '',
    initialMode: param === 'apartment' ? 'apartment' : 'join',
  });
  const isApartment = mode === 'apartment';

  return (
    <AuthLayout
      title={isApartment ? 'רישום דירה חדשה' : 'יצירת חשבון'}
      subtitle={
        isApartment
          ? 'פותחים את הדירה במערכת ומקבלים קוד הזמנה לשותפים. מי שרושם את הדירה הוא/היא אחראי/ת הדירה.'
          : 'הצטרפו לדירה שלכם עם קוד ההזמנה מאחראי/ת הדירה, או פשוט חפשו חדר.'
      }
    >
      <Tabs tabs={MODES} active={mode} onChange={setMode} label="סוג ההרשמה" />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {isApartment && (
          <fieldset className="space-y-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <legend className="px-1 text-sm font-semibold text-slate-700 dark:text-slate-200">פרטי הדירה</legend>
            <TextField label="שם הדירה" name="aptName" placeholder="דירת הגפן" value={values.aptName} onChange={onChange('aptName')} error={errors.aptName} required />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="עיר" name="city" autoComplete="address-level2" value={values.city} onChange={onChange('city')} error={errors.city} required />
              <TextField label="כתובת" name="address" autoComplete="street-address" value={values.address} onChange={onChange('address')} error={errors.address} required />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="שכר דירה כולל (₪)"
                name="totalRent"
                type="number"
                min="0"
                inputMode="numeric"
                value={values.totalRent}
                onChange={onChange('totalRent')}
                error={errors.totalRent}
                required
              />
              <TextField
                label="מספר שותפים מקסימלי"
                name="maxRoommates"
                type="number"
                min="1"
                max="12"
                inputMode="numeric"
                value={values.maxRoommates}
                onChange={onChange('maxRoommates')}
                error={errors.maxRoommates}
                hint="כולל אותך"
                required
              />
            </div>
          </fieldset>
        )}

        {isApartment && <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">הפרטים שלך (אחראי/ת הדירה)</p>}
        <TextField label="שם מלא" name="name" autoComplete="name" value={values.name} onChange={onChange('name')} error={errors.name} required />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="שם משתמש"
            name="username"
            dir="ltr"
            autoComplete="username"
            value={values.username}
            onChange={onChange('username')}
            error={errors.username}
            hint="אותיות באנגלית, ספרות, _ . -"
            required
          />
          <TextField
            label="טלפון"
            name="phone"
            type="tel"
            dir="ltr"
            autoComplete="tel"
            placeholder="050-1234567"
            value={values.phone}
            onChange={onChange('phone')}
            error={errors.phone}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="סיסמה"
            name="password"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={values.password}
            onChange={onChange('password')}
            error={errors.password}
            hint="לפחות 4 תווים"
            required
          />
          <TextField
            label="אימות סיסמה"
            name="confirmPassword"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={onChange('confirmPassword')}
            error={errors.confirmPassword}
            required
          />
        </div>
        {!isApartment && (
          <TextField
            label="קוד הזמנה לדירה (אופציונלי)"
            name="inviteCode"
            dir="ltr"
            placeholder="KRM-4821"
            value={values.inviteCode}
            onChange={onChange('inviteCode')}
            error={errors.inviteCode}
            hint="קיבלתם קוד מאחראי/ת הדירה? הזינו אותו כדי להצטרף ישירות לדירה"
          />
        )}
        {serverError && (
          <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <Icon name="alert" className="h-4 w-4" />
            {serverError}
          </p>
        )}
        <Button type="submit" size="lg" fullWidth loading={isSubmitting} icon={isApartment ? 'home' : 'user'}>
          {isApartment ? 'רישום הדירה' : 'יצירת חשבון'}
        </Button>
      </form>

      <div className="mt-6">
        <DemoUsersBox onQuickLogin={login} disabled={isSubmitting || isLoggingIn} />
      </div>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
        כבר יש לך חשבון?{' '}
        <button type="button" onClick={() => navigate('login')} className="font-semibold text-brand-600 hover:underline dark:text-brand-400">
          להתחברות
        </button>
      </p>
    </AuthLayout>
  );
}
