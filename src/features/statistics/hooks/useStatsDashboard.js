/**
 * @file Statistics screen data + the "refresh" button logic.
 */
import { useState } from 'react';
import { apiActions, useApiStore } from '../../../app/store/useApiStore.js';

const selectSource = (s) => ({ stats: s.stats, lastLoadedAt: s.lastLoadedAt, apartment: s.apartment });

/**
 * @returns {{ stats: object|null, apartment: object|null, updatedAt: string|null, refreshing: boolean, refresh: () => Promise<void> }}
 */
export function useStatsDashboard() {
  const { stats, lastLoadedAt, apartment } = useApiStore(selectSource);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshedAt, setRefreshedAt] = useState(null);

  /** Loads the statistics again and remembers when. */
  const refresh = async () => {
    setRefreshing(true);
    await apiActions.refreshStats();
    setRefreshedAt(new Date().toISOString());
    setRefreshing(false);
  };

  return { stats, apartment, updatedAt: refreshedAt ?? lastLoadedAt, refreshing, refresh };
}
