import { useMemo, useState } from 'react';
import { Badge, Button, Card, SelectField } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog } from '../../../app/store/overlayStore.js';
import { formatRelative } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { confirmCancelApplication } from '../../applications/utils/confirmCancel.js';

/**
 * Approves an applicant after confirmation (moves them into the apartment and fills the listing).
 * @param {object} application
 */
async function approve(application) {
  const ok = await confirmDialog({
    title: 'אישור מועמד/ת',
    message: `לאשר את ${application.applicant?.name} לחדר "${application.listing?.title}"? המועמד/ת יצורף/תצורף לדירה, המודעה תסומן כמאוישת ושאר הנרשמים יועברו לרשימת ההמתנה.`,
    confirmLabel: 'אישור',
  });
  if (ok) await apiActions.updateApplicationStatus(application.id, 'approved');
}

/**
 * Applicants for the manager's listings, grouped by listing, with status actions.
 * @param {{ applications: object[] }} props
 * @returns {JSX.Element}
 */
export function ApplicantsPanel({ applications }) {
  const [status, setStatus] = useState('');
  const groups = useMemo(() => {
    const map = new Map();
    applications
      .filter((a) => a.canReview && (!status || a.status === status))
      .forEach((a) => {
        const key = a.listing?.id ?? 0;
        if (!map.has(key)) map.set(key, { listing: a.listing, items: [] });
        map.get(key).items.push(a);
      });
    return [...map.values()];
  }, [applications, status]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <SelectField
          aria-label="סינון לפי סטטוס"
          placeholder="כל הסטטוסים"
          options={Object.entries(APPLICATION_STATUS_STYLES).map(([value, s]) => ({ value, label: s.label }))}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        />
      </div>
      {groups.length ? (
        groups.map(({ listing, items }) => (
          <Card key={listing?.id ?? 'none'}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white">{listing?.title}</h3>
              <Badge tone={listing?.status === 'open' ? 'green' : 'slate'}>{listing?.status === 'open' ? 'פנוי' : 'אויש'}</Badge>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((a) => {
                const s = APPLICATION_STATUS_STYLES[a.status];
                const open = listing?.status === 'open';
                return (
                  <li key={a.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-white">{a.applicant?.name}</span>
                        <Badge tone={s.tone}>{s.label}</Badge>
                        {a.applicant?.phone && (
                          <a href={`tel:${a.applicant.phone}`} dir="ltr" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
                            {a.applicant.phone}
                          </a>
                        )}
                      </div>
                      {a.message && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">"{a.message}"</p>}
                      <p className="mt-0.5 text-xs text-slate-400">נרשם/ה {formatRelative(a.createdAt)}</p>
                    </div>
                    {a.status !== 'approved' && (
                      <div className="flex flex-wrap gap-1.5">
                        {open && (
                          <Button size="sm" variant="success" icon="check" onClick={() => approve(a)}>
                            אישור
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          icon="x"
                          aria-label={`ביטול ההרשמה של ${a.applicant?.name}`}
                          onClick={() => confirmCancelApplication({ applicationId: a.id, title: listing?.title ?? '', byManager: true })}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))
      ) : (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          <p className="font-semibold text-slate-700 dark:text-slate-200">אין מועמדים להצגה</p>
          <p className="mt-1">כשמשתמשים יירשמו לחדרים שפרסמת, הם יופיעו כאן.</p>
        </div>
      )}
    </div>
  );
}
