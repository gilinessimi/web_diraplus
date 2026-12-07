/**
 * @file Derived data for the home page.
 */
import { useMemo } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';

/** How many rooms the "recently published" row shows. */
const FEATURED_LISTINGS_COUNT = 3;
/** How many upcoming events the "next in the calendar" card shows. */
const NEXT_EVENTS_COUNT = 3;

const selectSource = (s) => ({
  listings: s.listings,
  publicStats: s.publicStats,
  events: s.events,
  debtBalances: s.debtBalances,
  myApplications: s.myApplications,
  apartment: s.apartment,
  stats: s.stats,
  user: s.user,
});

/**
 * @returns {{ featured: object[], publicStats: object|null, nextEvents: object[], myBalance: number|null, activeApplications: number, apartment: object|null, stats: object|null, user: object|null }}
 */
export function useHomeData() {
  const { listings, publicStats, events, debtBalances, myApplications, apartment, stats, user } = useApiStore(selectSource);
  return useMemo(() => {
    const now = new Date().toISOString();
    return {
      featured: listings.filter((l) => l.status === 'open').slice(0, FEATURED_LISTINGS_COUNT),
      publicStats,
      nextEvents: events.filter((e) => e.endTime >= now).slice(0, NEXT_EVENTS_COUNT),
      myBalance: debtBalances?.balances.find((b) => b.userId === user?.id)?.net ?? null,
      activeApplications: myApplications.filter((a) => a.status !== 'approved').length,
      apartment,
      stats,
      user,
    };
  }, [listings, publicStats, events, debtBalances, myApplications, apartment, stats, user]);
}
