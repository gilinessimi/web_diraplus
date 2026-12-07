import { Badge, Button, Card, EmptyState } from '../../../shared/components/ui/index.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { formatCurrency, formatDate } from '../../../utils/format.js';
import { LISTING_STATUS_STYLES } from '../../../utils/domainStyles.js';
import { confirmDeleteListing, toggleListingStatus } from '../utils/leadActions.js';

const COLUMNS = ['מודעה', 'שכ״ד', 'כניסה', 'סטטוס', 'נרשמים', 'צפיות', 'פעולות'];

/**
 * Status badge that switches the listing between "open" and "filled" when clicked.
 * @param {{ listing: object }} props
 * @returns {JSX.Element}
 */
function StatusToggle({ listing }) {
  const status = LISTING_STATUS_STYLES[listing.status];
  return (
    <button type="button" title="החלפת סטטוס" onClick={() => toggleListingStatus(listing)}>
      <Badge tone={status.tone}>{status.label} ⇄</Badge>
    </button>
  );
}

/**
 * Edit / delete buttons of one listing.
 * @param {{ listing: object }} props
 * @returns {JSX.Element}
 */
function ListingRowActions({ listing }) {
  return (
    <div className="flex gap-1">
      <Button size="sm" variant="ghost" icon="edit" aria-label={`עריכת ${listing.title}`} onClick={() => openModal('listingForm', { listing })} />
      <Button size="sm" variant="ghost" icon="trash" aria-label={`מחיקת ${listing.title}`} onClick={() => confirmDeleteListing(listing)} />
    </div>
  );
}

/**
 * The listing title - opens the listing's details.
 * @param {{ listing: object }} props
 * @returns {JSX.Element}
 */
function ListingTitle({ listing }) {
  return (
    <>
      <button
        type="button"
        onClick={() => openModal('listingDetail', { listingId: listing.id })}
        className="text-start font-medium text-slate-900 hover:text-brand-600 dark:text-white"
      >
        {listing.title}
      </button>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {listing.neighborhood}, {listing.city}
      </p>
    </>
  );
}

/**
 * The lead's listings with status toggle, edit, delete and quick stats:
 * cards on mobile, a table from the md breakpoint up.
 * @param {{ listings: object[] }} props
 * @returns {JSX.Element}
 */
export function ManagedListingsTable({ listings }) {
  if (!listings.length) {
    return (
      <EmptyState title="אין מודעות עדיין" text="פרסמו חדר פנוי כדי למצוא שותף/ה מחליף/ה.">
        <Button icon="plus" onClick={() => openModal('listingForm', {})}>
          פרסום חדר
        </Button>
      </EmptyState>
    );
  }

  return (
    <Card>
      {/* Mobile: one card per listing */}
      <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
        {listings.map((listing) => (
          <li key={listing.id} className="space-y-2 p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <ListingTitle listing={listing} />
              </div>
              <ListingRowActions listing={listing} />
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
              <StatusToggle listing={listing} />
              <span className="tabular-nums">{formatCurrency(listing.monthlyRent)}</span>
              <span>כניסה {formatDate(listing.moveInDate)}</span>
              <span>{listing.applicationCount} נרשמים</span>
              <span>{listing.viewCount} צפיות</span>
            </div>
          </li>
        ))}
      </ul>

      {/* Desktop: a table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
            <tr>
              {COLUMNS.map((column) => (
                <th key={column} scope="col" className="px-4 py-2.5 text-start font-medium">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {listings.map((listing) => (
              <tr key={listing.id}>
                <td className="px-4 py-3">
                  <ListingTitle listing={listing} />
                </td>
                <td className="px-4 py-3 tabular-nums">{formatCurrency(listing.monthlyRent)}</td>
                <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{formatDate(listing.moveInDate)}</td>
                <td className="px-4 py-3">
                  <StatusToggle listing={listing} />
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{listing.applicationCount}</td>
                <td className="px-4 py-3 tabular-nums">{listing.viewCount}</td>
                <td className="px-4 py-3">
                  <ListingRowActions listing={listing} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
