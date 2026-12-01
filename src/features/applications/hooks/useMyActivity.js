/**
 * @file Derived data for "My Area": my applications by status, my upcoming tasks,
 * my balance in the apartment.
 */
import { useMemo } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';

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
    const order = { registered: 0, approved: 1 };
    return {
      applications: [...myApplications].sort((a, b) => order[a.status] - order[b.status] || b.createdAt.localeCompare(a.createdAt)),
      counts: {
        active: myApplications.filter((a) => a.status === 'registered').length,
        approved: myApplications.filter((a) => a.status === 'approved').length,
      },
      myTasks: events.filter((e) => e.endTime >= now && (e.assignedUserId === user?.id || e.scope === 'viewing')).slice(0, 8),
      myBalance: debtBalances?.balances.find((b) => b.userId === user?.id)?.net ?? null,
      apartment,
      members,
      user,
    };
  }, [myApplications, events, debtBalances, apartment, members, user]);
}
