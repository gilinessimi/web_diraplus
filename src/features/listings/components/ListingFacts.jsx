import { formatCurrency, formatDate } from '../../../utils/format.js';

/**
 * Four small boxes with the listing's main facts: rent, move-in date, location, apartment.
 * @param {{ listing: object }} props
 * @returns {JSX.Element}
 */
export function ListingFacts({ listing }) {
  const facts = [
    ['שכר דירה', `${formatCurrency(listing.monthlyRent)} / חודש`],
    ['תאריך כניסה', formatDate(listing.moveInDate)],
    ['מיקום', `${listing.neighborhood}, ${listing.city}`],
    ['דירה', listing.apartmentName],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {facts.map(([label, value]) => (
        <div key={label} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
          <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
          <dd className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
