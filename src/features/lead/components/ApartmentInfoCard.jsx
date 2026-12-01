import { useState } from 'react';
import { Button, Card } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { toast } from '../../../app/store/toastStore.js';
import { formatCurrency } from '../../../utils/format.js';

/**
 * Copies text to the clipboard with a toast.
 * @param {string} text
 * @param {string} message
 */
async function copy(text, message) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(message);
  } catch {
    toast.error('ההעתקה נכשלה');
  }
}

/**
 * Lead: the apartment's details, the invite code / join link for new roommates,
 * and deleting the whole apartment.
 * @param {{ apartment: object|null }} props
 * @returns {JSX.Element|null}
 */
export function ApartmentInfoCard({ apartment }) {
  const [deleting, setDeleting] = useState(false);
  if (!apartment) return null;
  const link = `${window.location.origin}/#/register/${apartment.inviteCode}`;

  const remove = async () => {
    const ok = await confirmDialog({
      title: 'מחיקת הדירה',
      message: `למחוק את "${apartment.name}"? יימחקו כל המודעות, ההוצאות והאירועים של הדירה, וכל השותפים ינותקו ממנה. אי אפשר לבטל את הפעולה.`,
      confirmLabel: 'מחיקה לצמיתות',
      tone: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    await apiActions.deleteApartment(apartment.id);
    setDeleting(false);
  };

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{apartment.name}</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {apartment.address}, {apartment.city}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['שכ״ד כולל', formatCurrency(apartment.totalRent)],
            ['שותפים', `${apartment.memberCount}/${apartment.maxRoommates}`],
            ['מקומות פנויים', apartment.vacancies],
            ['חלק לשותף', formatCurrency(apartment.totalRent / Math.max(apartment.memberCount, 1))],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
              <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
              <dd className="font-bold text-slate-900 dark:text-white">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 rounded-xl border border-dashed border-brand-300 p-4 dark:border-brand-800">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">קוד הזמנה לשותפים</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">כל שותף נרשם עם שם משתמש וסיסמה משלו ומזין את הקוד, או נכנס דרך קישור ההרשמה.</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <code dir="ltr" className="rounded-lg bg-slate-100 px-3 py-1.5 text-lg font-bold tracking-wider text-slate-900 dark:bg-slate-800 dark:text-white">
              {apartment.inviteCode}
            </code>
            <Button size="sm" variant="secondary" onClick={() => copy(apartment.inviteCode, 'הקוד הועתק')}>
              העתקת קוד
            </Button>
            <Button size="sm" variant="secondary" onClick={() => copy(link, 'קישור ההצטרפות הועתק')}>
              העתקת קישור הרשמה
            </Button>
          </div>
        </div>
      </Card>

      <Card className="border-rose-200 p-5 dark:border-rose-900">
        <h3 className="font-bold text-rose-700 dark:text-rose-300">מחיקת הדירה</h3>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          מוחקת את הדירה וכל הנתונים שלה. השותפים יישארו עם חשבון משתמש, בלי דירה.
        </p>
        <Button className="mt-3" variant="danger" icon="trash" loading={deleting} onClick={remove}>
          מחיקת הדירה
        </Button>
      </Card>
    </div>
  );
}
