import { useCallback, useEffect } from 'react';
import { Button, Icon, PageHeader, SelectField, TextField } from '../../../shared/components/ui/index.js';
import { useApiStore } from '../../../app/store/useApiStore.js';
import { openModal } from '../../../app/store/overlayStore.js';
import { useSession } from '../../../app/hooks/useSession.js';
import { useNavigation } from '../../../app/hooks/useNavigation.js';
import { ListingCard } from '../components/ListingCard.jsx';
import { SORT_OPTIONS, useListingFilters } from '../hooks/useListingFilters.js';

const selectListings = (s) => s.listings;

/**
 * Marketplace board: search bar + city / price filters + responsive card grid.
 * `#/listings/<id>` deep-links straight into a listing's detail modal.
 * @param {{ param: string|null }} props
 * @returns {JSX.Element}
 */
export default function ListingsBoardPage({ param }) {
  const listings = useApiStore(selectListings);
  const { isLead } = useSession();
  const { navigate } = useNavigation();
  const { filters, filtered, activeCount, cities, setFilter, reset } = useListingFilters(listings);

  const openListing = useCallback((listingId) => openModal('listingDetail', { listingId }), []);

  useEffect(() => {
    if (param && Number(param)) openListing(Number(param));
  }, [param, openListing]);

  return (
    <div>
      <PageHeader
        title="לוח חדרים פנויים"
        subtitle={`${filtered.length} חדרים מתאימים מתוך ${listings.length} מודעות`}
        actions={
          isLead && (
            <Button icon="plus" onClick={() => navigate('lead')}>
              פרסום חדר
            </Button>
          )
        }
      />

      <div className="mb-6 space-y-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <TextField
            aria-label="חיפוש חופשי"
            placeholder="חיפוש לפי עיר, שכונה, תיאור..."
            value={filters.search}
            onChange={(e) => setFilter('search', e.target.value)}
            className="[&_input]:ps-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <SelectField
            aria-label="עיר"
            placeholder="כל הערים"
            options={cities.map((city) => ({ value: city, label: city }))}
            value={filters.city}
            onChange={(e) => setFilter('city', e.target.value)}
          />
          <TextField aria-label="מחיר מינימלי" placeholder="מחיר מ-" type="number" min="0" inputMode="numeric" value={filters.minPrice} onChange={(e) => setFilter('minPrice', e.target.value)} className="w-32" />
          <TextField aria-label="מחיר מקסימלי" placeholder="מחיר עד" type="number" min="0" inputMode="numeric" value={filters.maxPrice} onChange={(e) => setFilter('maxPrice', e.target.value)} className="w-32" />

          <label className="flex h-10 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm text-slate-600 ring-1 ring-inset ring-slate-300 dark:text-slate-300 dark:ring-slate-600">
            <input
              type="checkbox"
              checked={filters.includeFilled}
              onChange={(e) => setFilter('includeFilled', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            הצגת חדרים שאוישו
          </label>

          <div className="ms-auto flex items-center gap-2">
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" onClick={reset}>
                ניקוי מסננים ({activeCount})
              </Button>
            )}
            <SelectField aria-label="מיון" options={SORT_OPTIONS} value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)} />
          </div>
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((listing) => (
            <ListingCard key={listing.id} listing={listing} onOpen={openListing} />
          ))}
        </div>
      ) : (
        <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          <p className="font-semibold text-slate-700 dark:text-slate-200">לא נמצאו חדרים מתאימים</p>
          <p className="mt-1">נסו להרחיב את טווח המחירים או להסיר חלק מהמסננים.</p>
          <div className="mt-4">{activeCount > 0 && <Button variant="secondary" onClick={reset}>ניקוי כל המסננים</Button>}</div>
        </div>
      )}
    </div>
  );
}
