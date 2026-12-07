import { useMemo, useState } from 'react';
import { Badge, Button, Card, EmptyState, SelectField } from '../../../shared/components/ui/index.js';
import { formatRelative } from '../../../utils/format.js';
import { APPLICATION_STATUS_STYLES, LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { groupApplicationsByListing } from '../utils/groupApplications.js';
import { confirmApproveApplicant, confirmCancelApplicant } from '../utils/leadActions.js';

const STATUS_FILTER_OPTIONS = Object.entries(APPLICATION_STATUS_STYLES).map(([value, style]) => ({ value, label: style.label }));

/**
 * One applicant row with approve / cancel buttons.
 * @param {{ application: object, listingIsOpen: boolean }} props
 * @returns {JSX.Element}
 */
function ApplicantRow({ application, listingIsOpen }) {
  const statusStyle = APPLICATION_STATUS_STYLES[application.status];
  const { applicant } = application;
  return (
    <li className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-slate-900 dark:text-white">{applicant?.name}</span>
          <Badge tone={statusStyle.tone}>{statusStyle.label}</Badge>
          {applicant?.phone && (
            <a href={`tel:${applicant.phone}`} dir="ltr" className="text-xs text-brand-600 hover:underline dark:text-brand-400">
              {applicant.phone}
            </a>
          )}
        </div>
        {application.message && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">"{application.message}"</p>}
        <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">נרשם/ה {formatRelative(application.createdAt)}</p>
      </div>
      {application.status !== 'approved' && (
        <div className="flex flex-wrap gap-1.5">
          {listingIsOpen && (
            <Button size="sm" variant="success" icon="check" onClick={() => confirmApproveApplicant(application)}>
              אישור
            </Button>
          )}
          <Button size="sm" variant="ghost" icon="x" aria-label={`ביטול ההרשמה של ${applicant?.name}`} onClick={() => confirmCancelApplicant(application)} />
        </div>
      )}
    </li>
  );
}

/**
 * Applicants for the lead's listings, grouped by listing, with a status filter.
 * @param {{ applications: object[] }} props
 * @returns {JSX.Element}
 */
export function ApplicantsPanel({ applications }) {
  const [statusFilter, setStatusFilter] = useState('');
  const groups = useMemo(() => groupApplicationsByListing(applications, statusFilter), [applications, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <SelectField
          aria-label="סינון לפי סטטוס"
          placeholder="כל הסטטוסים"
          options={STATUS_FILTER_OPTIONS}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
      </div>
      {groups.length === 0 && <EmptyState title="אין מועמדים להצגה" text="כשמשתמשים יירשמו לחדרים שפרסמת, הם יופיעו כאן." />}
      {groups.map(({ listing, items }) => {
        const listingStatus = LISTING_STATUS_STYLES[listing?.status] ?? LISTING_STATUS_STYLES.filled;
        return (
          <Card key={listing?.id ?? 'none'}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white">{listing?.title}</h3>
              <Badge tone={listingStatus.tone}>{listingStatus.label}</Badge>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {items.map((application) => (
                <ApplicantRow key={application.id} application={application} listingIsOpen={listing?.status === 'open'} />
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
