import { Badge, Button, Card } from '../../../shared/components/ui/index.js';
import { apiActions } from '../../../app/store/useApiStore.js';
import { confirmDialog, openModal } from '../../../app/store/overlayStore.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';

/**
 * Confirms and deletes a listing (cascade: events, applications, cancellations, views).
 * @param {object} listing
 */
async function deleteListing(listing) {
  const ok = await confirmDialog({
    title: 'מחיקת מודעה',
    message: `למחוק את "${listing.title}"? יימחקו גם ${listing.applicationCount} הרשמות, ביקורי השוכרים ביומן ונתוני הצפיות של המודעה.`,
    confirmLabel: 'מחיקה לצמיתות',
    tone: 'danger',
  });
  if (ok) await apiActions.deleteListing(listing.id);
}

/**
 * The lead's listings table with status toggle, edit, delete and quick stats.
 * @param {{ listings: object[], showApartment: boolean }} props
 * @returns {JSX.Element}
 */
export function ManagedListingsTable({ listings, showApartment }) {
  if (!listings.length) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-200">אין מודעות עדיין</p>
        <p className="mt-1">פרסמו חדר פנוי כדי למצוא שותף/ה מחליף/ה.</p>
        <div className="mt-4"><Button icon="plus" onClick={() => openModal('listingForm', {})}>פרסום חדר</Button></div>
      </div>
    );
  }
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
          <tr>
            {['מודעה', showApartment && 'דירה', 'שכ״ד', 'כניסה', 'סטטוס', 'נרשמים', 'צפיות', 'פעולות'].filter(Boolean).map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 text-start font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {listings.map((listing) => {
            const status = LISTING_STATUS_STYLES[listing.status];
            return (
              <tr key={listing.id}>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => openModal('listingDetail', { listingId: listing.id })} className="text-start font-medium text-slate-900 hover:text-brand-600 dark:text-white">
                    {listing.title}
                  </button>
                  <p className="text-xs text-slate-500">{listing.neighborhood}, {listing.city}</p>
                </td>
                {showApartment && <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{listing.apartmentName}</td>}
                <td className="px-4 py-3 tabular-nums">{formatCurrency(listing.monthlyRent)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(listing.moveInDate)}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    title="החלפת סטטוס"
                    onClick={() => apiActions.updateListing(listing.id, { status: listing.status === 'open' ? 'filled' : 'open' })}
                  >
                    <Badge tone={status.tone}>{status.label} ⇄</Badge>
                  </button>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                  {listing.applicationCount}
                </td>
                <td className="px-4 py-3 tabular-nums">{listing.viewCount}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" icon="edit" aria-label={`עריכת ${listing.title}`} onClick={() => openModal('listingForm', { listing })} />
                    <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${listing.title}`} onClick={() => deleteListing(listing)} />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Card>
  );
}
