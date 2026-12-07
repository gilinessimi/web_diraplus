/**
 * @file Marketplace search & multi-filter logic (memoised with useMemo).
 * Filters: free text, city, price range, show filled rooms, sort.
 */
import { useCallback, useMemo, useState } from 'react';
import { useDebouncedValue } from '../../../app/hooks/useDebouncedValue.js';

/** Wait this long after the last key press before filtering. */
const SEARCH_DEBOUNCE_MS = 200;

export const SORT_OPTIONS = [
  { value: 'newest', label: 'החדשות ביותר' },
  { value: 'priceAsc', label: 'מחיר: מהנמוך לגבוה' },
  { value: 'priceDesc', label: 'מחיר: מהגבוה לנמוך' },
  { value: 'moveIn', label: 'תאריך כניסה הקרוב' },
];

const INITIAL = {
  search: '',
  city: '',
  minPrice: '',
  maxPrice: '',
  includeFilled: false,
  sort: 'newest',
};

const SORTERS = {
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
  priceAsc: (a, b) => a.monthlyRent - b.monthlyRent,
  priceDesc: (a, b) => b.monthlyRent - a.monthlyRent,
  moveIn: (a, b) => a.moveInDate.localeCompare(b.moveInDate),
};

/**
 * Pure filter + sort used by the hook (exported for unit tests).
 * @param {object[]} listings
 * @param {typeof INITIAL} filters
 * @returns {object[]} A new, sorted array.
 */
export function filterListings(listings, filters) {
  const query = filters.search.trim().toLowerCase();
  const min = filters.minPrice === '' ? -Infinity : Number(filters.minPrice);
  const max = filters.maxPrice === '' ? Infinity : Number(filters.maxPrice);
  return listings
    .filter((l) => filters.includeFilled || l.status === 'open')
    .filter((l) => !filters.city || l.city === filters.city)
    .filter((l) => l.monthlyRent >= min && l.monthlyRent <= max)
    .filter(
      (l) =>
        !query ||
        [l.title, l.city, l.neighborhood, l.description, l.apartmentName, l.roomType].some((field) => field?.toLowerCase().includes(query)),
    )
    .sort(SORTERS[filters.sort]);
}

export { INITIAL as INITIAL_LISTING_FILTERS };

/**
 * @param {object[]} listings - Enriched listings from the store.
 * @returns {{
 *   filters: typeof INITIAL, filtered: object[], activeCount: number, cities: string[],
 *   setFilter: (key: keyof typeof INITIAL, value: unknown) => void, reset: () => void
 * }}
 */
export function useListingFilters(listings) {
  const [filters, setFilters] = useState(INITIAL);
  const search = useDebouncedValue(filters.search, SEARCH_DEBOUNCE_MS);

  const cities = useMemo(() => [...new Set(listings.map((l) => l.city))].sort((a, b) => a.localeCompare(b, 'he')), [listings]);
  const filtered = useMemo(() => filterListings(listings, { ...filters, search }), [listings, search, filters]);

  // How many filters are on (shown on the "clear filters" button). Search and sort are not counted.
  let activeCount = 0;
  if (filters.city) activeCount += 1;
  if (filters.minPrice !== '' || filters.maxPrice !== '') activeCount += 1;
  if (filters.includeFilled) activeCount += 1;

  const setFilter = useCallback((key, value) => setFilters((prev) => ({ ...prev, [key]: value })), []);
  const reset = useCallback(() => setFilters(INITIAL), []);

  return { filters, filtered, activeCount, cities, setFilter, reset };
}
