/**
 * @file Derived data for "My Area": my applications by status, my upcoming tasks,
 * my balance in the apartment.
 */
import { useMemo } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';

/** How many upcoming tasks "My Area" lists. */
const MAX_TASKS = 8;
const STATUS_ORDER = { registered: 0, approved: 1 };

const selectSource = (s) => ({
  myApplications: s.myApplications,
  events: s.events,
  debtBalances: s.debtBalances,
  apartment: s.apartment,
  members: s.members,
  user: s.user,
});

/**
 * @returns {{
 *   applications: object[], counts: { active: number, approved: number },
 *   myTasks: object[], myBalance: number|null, apartment: object|null, members: object[], user: object|null
 * }}
 */
export function useMyActivity() {
  const { myApplications, events, debtBalances, apartment, members, user } = useApiStore(selectSource);

  return useMemo(() => {
    const now = new Date().toISOString();
    return {
      // Waiting registrations first; inside each status, newest first.
      applications: [...myApplications].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.createdAt.localeCompare(a.createdAt)),
      counts: {
        active: myApplications.filter((a) => a.status === 'registered').length,
        approved: myApplications.filter((a) => a.status === 'approved').length,
      },
      // Events that did not end yet and are mine (assigned to me, or a viewing I registered for).
      myTasks: events.filter((e) => e.endTime >= now && (e.assignedUserId === user?.id || e.scope === 'viewing')).slice(0, MAX_TASKS),
      myBalance: debtBalances?.balances.find((b) => b.userId === user?.id)?.net ?? null,
      apartment,
      members,
      user,
    };
  }, [myApplications, events, debtBalances, apartment, members, user]);
}
