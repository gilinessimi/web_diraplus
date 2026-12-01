/**
 * @file Calendar state: visible month, selected day, type / "only mine" / apartment filters.
 */
import { useCallback, useMemo, useState } from 'react';
import { useApiStore } from '../../../app/store/useApiStore.js';
import { todayKey } from '../../../utils/dates.js';
import { buildMonthGrid, formatMonthTitle, groupEventsByDay } from '../utils/calendarUtils.js';

const selectSource = (s) => ({ events: s.events, eventTypes: s.meta.eventTypes, user: s.user, role: s.role });

/**
 * @returns {object} Grid, grouped events, selection and filter controls.
 */
export function useCalendar() {
  const { events, eventTypes, user, role } = useApiStore(selectSource);
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const [selectedKey, setSelectedKey] = useState(todayKey());
  const [hiddenTypes, setHiddenTypes] = useState([]);
  const [onlyMine, setOnlyMine] = useState(false);

  const visibleEvents = useMemo(
    () =>
      events.filter(
        (e) => !hiddenTypes.includes(e.type) && (!onlyMine || e.assignedUserId === user?.id || e.scope === 'viewing'),
      ),
    [events, hiddenTypes, onlyMine, user],
  );

  const eventsByDay = useMemo(() => groupEventsByDay(visibleEvents), [visibleEvents]);
  const grid = useMemo(() => buildMonthGrid(cursor.year, cursor.month), [cursor]);
  const monthEventCount = useMemo(() => grid.filter((c) => c.inMonth).reduce((sum, c) => sum + (eventsByDay.get(c.key)?.length ?? 0), 0), [grid, eventsByDay]);

  const shiftMonth = useCallback((delta) => {
    setCursor(({ year, month }) => {
      const date = new Date(year, month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
  }, []);

  const goToday = useCallback(() => {
    const today = new Date();
    setCursor({ year: today.getFullYear(), month: today.getMonth() });
    setSelectedKey(todayKey());
  }, []);

  const selectDay = useCallback((cell) => {
    setSelectedKey(cell.key);
    if (!cell.inMonth) setCursor({ year: cell.date.getFullYear(), month: cell.date.getMonth() });
  }, []);

  const toggleType = useCallback((type) => setHiddenTypes((list) => (list.includes(type) ? list.filter((t) => t !== type) : [...list, type])), []);

  return {
    role,
    grid,
    eventsByDay,
    eventTypes,
    monthTitle: formatMonthTitle(cursor.year, cursor.month),
    monthEventCount,
    selectedKey,
    selectedEvents: eventsByDay.get(selectedKey) ?? [],
    todayKey: todayKey(),
    goPrev: () => shiftMonth(-1),
    goNext: () => shiftMonth(1),
    goToday,
    selectDay,
    hiddenTypes,
    toggleType,
    onlyMine,
    setOnlyMine,
  };
}
