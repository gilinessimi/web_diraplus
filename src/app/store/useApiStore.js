/**
 * @file Central application data store.
 *
 * Holds all server data (listings, apartments, expenses, debtBalances, events,
 * applications, stats...) and exposes every CRUD action used by the UI.
 * Each action:
 *   1. calls `services/api.js` inside try/catch,
 *   2. shows a Hebrew toast on success / failure,
 *   3. refreshes only the affected slices (role-aware "refreshers"),
 *   4. returns `{ ok: true, data } | { ok: false, error }` so forms can react
 *      (e.g. show calendar conflict details) without handling exceptions.
 *
 * Components read state with `useApiStore(selector)` and call `apiActions.*`.
 */
import { createStore, useStore } from './createStore.js';
import { toast } from './toastStore.js';
import { clearSession, sessionStore, updateSessionUser } from './sessionStore.js';
import {
  apartmentsApi,
  applicationsApi,
  bootstrapApi,
  eventsApi,
  expensesApi,
  listingsApi,
  statsApi,
  usersApi,
  viewsApi,
} from '../../services/api.js';

/** Fallback enumerations until the bootstrap `meta` arrives. */
const DEFAULT_META = {
  roles: { lead: 'אחראי דירה', roommate: 'שותף', guest: 'אורח' },
  listingStatuses: ['open', 'filled'],
  roomTypes: [],
  amenities: [],
  expenseCategories: ['חשבונות', 'קניות', 'תחזוקה', 'ועד בית', 'אחר'],
  eventTypes: ['תורנות ניקיון', 'תשלום חשבון', 'אירוח', 'ביקור שוכר'],
  applicationStatuses: ['registered', 'approved'],
  applicationStatusLabels: { registered: 'נרשם', approved: 'אושר' },
};

const DATA_DEFAULTS = {
  role: 'guest',
  user: null,
  dbMode: null,
  meta: DEFAULT_META,
  listings: [],
  apartments: [],
  publicStats: null,
  apartment: null,
  members: [],
  expenses: [],
  debtBalances: null,
  events: [],
  myApplications: [],
  applications: [],
  managedListings: [],
  stats: null,
};

/** Slow-server threshold before showing the "server is waking up" notice. */
const SLOW_SERVER_MS = 4000;

export const apiStore = createStore({
  /** @type {'idle'|'loading'|'ready'|'error'} */
  status: 'idle',
  /** @type {string|null} */
  error: null,
  slowServer: false,
  lastLoadedAt: null,
  /** @type {Record<string, boolean>} In-flight action keys (for button spinners). */
  pending: {},
  ...DATA_DEFAULTS,
});

/**
 * React hook for reading the store.
 * @template S
 * @param {(state: ReturnType<typeof apiStore.getState>) => S} [selector]
 * @returns {S}
 * @example const listings = useApiStore((s) => s.listings);
 */
export function useApiStore(selector) {
  return useStore(apiStore, selector);
}

/* ================================================================ helpers */

const get = () => apiStore.getState();
const isManager = (role) => role === 'lead';

/** @param {string} key @param {boolean} value */
function setPending(key, value) {
  apiStore.setState((s) => ({ pending: { ...s.pending, [key]: value } }));
}

/**
 * Role-aware loaders for each state slice. Each returns a partial state.
 * @type {Record<string, (state: ReturnType<typeof get>) => Promise<object>>}
 */
const refreshers = {
  listings: async () => ({ listings: await listingsApi.list() }),
  apartments: async () => ({ apartments: await apartmentsApi.list() }),
  publicStats: async () => ({ publicStats: await statsApi.publicStats() }),
  managedListings: async (s) => ({ managedListings: isManager(s.role) ? await listingsApi.managed() : [] }),
  apartment: async (s) => ({ apartment: s.user?.apartmentId ? await apartmentsApi.get(s.user.apartmentId) : null }),
  members: async (s) => ({ members: s.user ? await usersApi.members() : [] }),
  expenses: async (s) => ({ expenses: s.user?.apartmentId ? await expensesApi.list() : [] }),
  debtBalances: async (s) => ({ debtBalances: s.user?.apartmentId ? await expensesApi.balances() : null }),
  events: async (s) => ({ events: s.user ? await eventsApi.list() : [] }),
  myApplications: async (s) => ({ myApplications: s.user ? await applicationsApi.mine() : [] }),
  applications: async (s) => {
    if (!s.user) return { applications: [] };
    return { applications: isManager(s.role) ? await applicationsApi.list() : await applicationsApi.mine() };
  },
  stats: async (s) => ({ stats: s.user?.apartmentId ? await statsApi.apartment() : null }),
};

/**
 * Re-fetches the given slices in parallel. Failures of individual slices are
 * reported once and do not discard the slices that succeeded.
 * @param {(keyof typeof refreshers)[]} keys
 * @returns {Promise<void>}
 */
async function refreshSlices(keys) {
  const state = get();
  const results = await Promise.allSettled([...new Set(keys)].map((key) => refreshers[key](state)));
  const merged = {};
  let failure = null;
  results.forEach((result) => {
    if (result.status === 'fulfilled') Object.assign(merged, result.value);
    else failure = failure ?? result.reason;
  });
  apiStore.setState(merged);
  if (failure && failure.status !== 401) toast.error(`רענון הנתונים נכשל: ${failure.message}`);
}

/**
 * Runs a mutation with pending state, toasts and slice refresh.
 * @template T
 * @param {string} key - Pending key (e.g. "createExpense").
 * @param {() => Promise<T>} fn
 * @param {{ success?: string | ((data: T) => string), refresh?: string[], silent?: boolean }} [options]
 * @returns {Promise<{ ok: true, data: T } | { ok: false, error: import('../../services/api.js').ApiError }>}
 */
export async function withPending(key, fn, { success, refresh = [], silent = false } = {}) {
  setPending(key, true);
  try {
    const data = await fn();
    if (success) toast.success(typeof success === 'function' ? success(data) : success);
    if (refresh.length) await refreshSlices(refresh);
    return { ok: true, data };
  } catch (error) {
    // 401s are handled globally (session expired) - avoid a duplicate toast.
    if (!silent && error.status !== 401) toast.error(error.message || 'הפעולה נכשלה');
    return { ok: false, error };
  } finally {
    setPending(key, false);
  }
}

/* ============================================================== bootstrap */

let bootstrapSeq = 0;

/**
 * Loads the full role-tailored state from `GET /api/bootstrap`.
 * Stale responses (e.g. a guest bootstrap finishing after login) are ignored.
 * @param {{ silent?: boolean }} [options] - `silent` keeps current data visible while reloading.
 * @returns {Promise<boolean>} True on success.
 */
async function loadBootstrap({ silent = false } = {}) {
  const seq = ++bootstrapSeq;
  apiStore.setState((s) => ({ status: silent && s.status === 'ready' ? 'ready' : 'loading', error: null, slowServer: false }));
  const slowTimer = setTimeout(() => {
    if (seq === bootstrapSeq) apiStore.setState({ slowServer: true });
  }, SLOW_SERVER_MS);

  try {
    const data = await bootstrapApi.get();
    if (seq !== bootstrapSeq) return false;
    const { sessionExpired, generatedAt, ...rest } = data;

    if (sessionExpired && sessionStore.getState().token) {
      clearSession();
      toast.warning('פג תוקף ההתחברות, יש להתחבר מחדש');
    }
    if (rest.user) updateSessionUser(rest.user);

    apiStore.setState({
      ...DATA_DEFAULTS,
      ...rest,
      meta: rest.meta ?? DEFAULT_META,
      status: 'ready',
      slowServer: false,
      lastLoadedAt: generatedAt ?? new Date().toISOString(),
    });
    return true;
  } catch (error) {
    if (seq !== bootstrapSeq) return false;
    apiStore.setState({ status: 'error', error: error.message, slowServer: false });
    return false;
  } finally {
    clearTimeout(slowTimer);
  }
}

/**
 * Clears all user data (used on logout before re-bootstrapping as guest).
 */
function resetData() {
  bootstrapSeq += 1;
  apiStore.setState({ ...DATA_DEFAULTS, pending: {} });
}

/* ================================================================ actions */

const LISTING_SLICES = ['listings', 'managedListings', 'publicStats', 'stats'];
const EXPENSE_SLICES = ['expenses', 'debtBalances', 'stats'];
const APPLICATION_SLICES = ['listings', 'myApplications', 'applications', 'events'];

/**
 * All data actions available to the UI.
 */
export const apiActions = {
  loadBootstrap,
  resetData,
  /** @param {string[]} keys */
  refresh: (keys) => refreshSlices(keys),

  /* ----------------------------------------------------------- listings */
  /** @param {number} id @returns {Promise<object|null>} Fresh listing (for the detail modal). */
  async fetchListing(id) {
    const result = await withPending(`listing:${id}`, () => listingsApi.get(id));
    return result.ok ? result.data : null;
  },
  /** @param {object} data */
  createListing: (data) =>
    withPending('saveListing', () => listingsApi.create(data), { success: 'המודעה פורסמה בהצלחה', refresh: LISTING_SLICES }),
  /** @param {number} id @param {object} data */
  updateListing: (id, data) =>
    withPending('saveListing', () => listingsApi.update(id, data), { success: 'המודעה עודכנה', refresh: LISTING_SLICES }),
  /** @param {number} id - Cascade deletes events, applications, cancellations and views. */
  deleteListing: (id) =>
    withPending(`deleteListing:${id}`, () => listingsApi.remove(id), {
      success: (d) => `המודעה נמחקה (כולל ${d.applications} הרשמות ו-${d.events} אירועים קשורים)`,
      refresh: [...LISTING_SLICES, 'applications', 'myApplications', 'events'],
    }),
  /**
   * Records a listing view (silent) and updates the local view counter.
   * @param {number} listingId
   */
  async recordView(listingId) {
    try {
      const { viewCount } = await viewsApi.record(listingId);
      const patch = (list) => list.map((l) => (l.id === listingId ? { ...l, viewCount } : l));
      apiStore.setState((s) => ({ listings: patch(s.listings), managedListings: patch(s.managedListings) }));
    } catch {
      /* analytics must never disturb the user */
    }
  },
  /** @param {number} listingId @returns {Promise<object>} View stats (lead). */
  fetchListingViewStats: (listingId) => withPending(`views:${listingId}`, () => viewsApi.listingStats(listingId), { silent: true }),

  /* ------------------------------------------------------- applications */
  /** @param {number} listingId */
  fetchListingApplications: (listingId) =>
    withPending(`listingApplications:${listingId}`, () => listingsApi.applications(listingId)),
  /** @param {number} listingId */
  applyToListing: (listingId) =>
    withPending('apply', () => applicationsApi.register({ listingId }), {
      success: 'ההרשמה לחדר בוצעה בהצלחה',
      refresh: APPLICATION_SLICES,
    }),
  /** @param {number} id */
  cancelApplication: (id) =>
    withPending(`cancelApplication:${id}`, () => applicationsApi.cancel(id), {
      success: 'ההרשמה בוטלה',
      refresh: [...APPLICATION_SLICES, 'stats'],
    }),
  /** @param {number} listingId */
  cancelApplicationForListing: (listingId) =>
    withPending('cancelApplication', () => applicationsApi.cancelForListing(listingId), {
      success: 'ההרשמה בוטלה',
      refresh: [...APPLICATION_SLICES, 'stats'],
    }),
  /** @param {number} id @param {'registered'|'approved'} status */
  updateApplicationStatus: (id, status) =>
    withPending(`applicationStatus:${id}`, () => applicationsApi.updateStatus(id, status), {
      success: status === 'approved' ? 'המועמד/ת אושר/ה והצטרף/ה לדירה!' : 'סטטוס ההרשמה עודכן',
      refresh: ['applications', 'managedListings', 'listings', 'members', 'apartment', 'apartments', 'stats'],
    }),

  /* ----------------------------------------------------------- expenses */
  /** @param {object} data */
  createExpense: (data) =>
    withPending('saveExpense', () => expensesApi.create(data), {
      success: 'ההוצאה נוספה',
      refresh: EXPENSE_SLICES,
    }),
  /** @param {number} id @param {object} data */
  updateExpense: (id, data) =>
    withPending('saveExpense', () => expensesApi.update(id, data), { success: 'ההוצאה עודכנה', refresh: EXPENSE_SLICES }),
  /** @param {number} id */
  deleteExpense: (id) =>
    withPending(`deleteExpense:${id}`, () => expensesApi.remove(id), { success: 'ההוצאה נמחקה', refresh: EXPENSE_SLICES }),
  /**
   * Records a repayment that clears (part of) a debt.
   * @param {{ toUserId: number, amount: number, fromUserId?: number }} data
   */
  settleDebt: (data) =>
    withPending('settleDebt', () => expensesApi.settle(data), { success: 'ההחזר נרשם - היתרות עודכנו', refresh: EXPENSE_SLICES }),

  /* ------------------------------------------------------------- events */
  /** @param {object} data - 409 errors carry `error.details.conflicts`. */
  createEvent: (data) =>
    withPending('saveEvent', () => eventsApi.create(data), { success: 'האירוע נוסף ליומן', refresh: ['events'] }),
  /** @param {number} id @param {object} data */
  updateEvent: (id, data) =>
    withPending('saveEvent', () => eventsApi.update(id, data), { success: 'האירוע עודכן', refresh: ['events'] }),
  /** @param {number} id */
  deleteEvent: (id) =>
    withPending(`deleteEvent:${id}`, () => eventsApi.remove(id), { success: 'האירוע נמחק', refresh: ['events'] }),
  /**
   * Checks a time slot without creating anything (no toast).
   * @param {{ startsAt: string, endTime: string, type?: string, excludeId?: number, apartmentId?: number }} query
   */
  checkAvailability: (query) => withPending('availability', () => eventsApi.availability(query), { silent: true }),

  /* -------------------------------------------------------------- users */
  /**
   * Updates the logged-in user's own profile.
   * @param {{ name?: string, phone?: string, password?: string, currentPassword?: string }} data
   */
  async updateProfile(data) {
    const userId = sessionStore.getState().user?.id;
    const result = await withPending('saveProfile', () => usersApi.update(userId, data), { success: 'הפרופיל עודכן', refresh: ['members'] });
    if (result.ok) {
      updateSessionUser(result.data);
      apiStore.setState({ user: result.data });
    }
    return result;
  },

  /* --------------------------------------------------------- apartments */
  /** @param {string} inviteCode - Joins and reloads everything (role scope changes). */
  async joinApartment(inviteCode) {
    const result = await withPending('joinApartment', () => apartmentsApi.join(inviteCode), {
      success: (apt) => `הצטרפת לדירה "${apt.name}"`,
    });
    if (result.ok) await loadBootstrap({ silent: true });
    return result;
  },
  /** Leaves the current apartment (roommates only) and reloads everything. */
  async leaveApartment() {
    const result = await withPending('leaveApartment', () => apartmentsApi.leave(), { success: 'עזבת את הדירה' });
    if (result.ok) await loadBootstrap({ silent: true });
    return result;
  },
  /**
   * Lead: removes a roommate from the apartment.
   * @param {number} apartmentId @param {number} userId
   */
  removeMember: (apartmentId, userId) =>
    withPending(`removeMember:${userId}`, () => apartmentsApi.removeMember(apartmentId, userId), {
      success: 'השותף/ה הוסר/ה מהדירה',
      refresh: ['members', 'apartment', 'apartments', 'expenses', 'debtBalances', 'events', 'stats'],
    }),
  /**
   * Lead: hands the lead role over to another roommate. The current user's
   * role changes, so everything is reloaded.
   * @param {number} apartmentId @param {number} userId
   */
  async transferLead(apartmentId, userId) {
    const result = await withPending(`transferLead:${userId}`, () => apartmentsApi.transferLead(apartmentId, userId), {
      success: 'תפקיד האחראי הועבר',
    });
    if (result.ok) await loadBootstrap({ silent: true });
    return result;
  },
  /** @param {number} id - Cascade delete. */
  async deleteApartment(id) {
    const result = await withPending(`deleteApartment:${id}`, () => apartmentsApi.remove(id), { success: 'הדירה וכל הנתונים הקשורים אליה נמחקו' });
    if (result.ok) await loadBootstrap({ silent: true });
    return result;
  },

  /* -------------------------------------------------------------- stats */
  refreshStats: () => refreshSlices(['stats', 'publicStats']),
};
