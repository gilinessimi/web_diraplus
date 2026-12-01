/**
 * @file Builds the initial application state for the client in one request,
 * tailored to the viewer's role:
 *
 * | key              | guest | roommate | lead |
 * |------------------|:-----:|:--------:|:----:|
 * | listings         |   ✓   |    ✓     |  ✓   |
 * | apartments       | public| public+own| public+own(+invite) |
 * | publicStats      |   ✓   |    ✓     |  ✓   |
 * | apartment/members|       |    ✓     |  ✓   |
 * | expenses/debts   |       |    ✓     |  ✓   |
 * | events           |       |    ✓     |  ✓   |
 * | myApplications   |       |    ✓     |  ✓   |
 * | applications     |       |   own    | own apartment |
 * | managedListings  |       |          |  ✓   |
 * | stats            |       | apartment| apartment |
 */
import { getDbMode } from '../db/connection.js';
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABELS,
  AMENITIES,
  EVENT_TYPES,
  EXPENSE_CATEGORIES,
  LISTING_STATUSES,
  ROLE_LABELS,
  ROOM_TYPES,
} from '../models/entities.js';
import * as listingService from './listingService.js';
import * as apartmentService from './apartmentService.js';
import * as expenseService from './expenseService.js';
import * as eventService from './eventService.js';
import * as applicationService from './applicationService.js';
import * as userService from './userService.js';
import * as statsService from './statsService.js';
import * as authService from './authService.js';

/** Enumerations the client uses for forms and filters (single source of truth). */
const META = Object.freeze({
  roles: ROLE_LABELS,
  listingStatuses: LISTING_STATUSES,
  roomTypes: ROOM_TYPES,
  amenities: AMENITIES,
  expenseCategories: EXPENSE_CATEGORIES,
  eventTypes: EVENT_TYPES,
  applicationStatuses: APPLICATION_STATUSES,
  applicationStatusLabels: APPLICATION_STATUS_LABELS,
});

/**
 * Loads the bootstrap payload for an actor (or a guest when `actor` is null).
 * @param {import('./accessService.js').Actor|null} actor
 * @returns {Promise<object>}
 */
export async function getBootstrap(actor) {
  const role = actor?.role ?? 'guest';
  const [listings, apartments, publicStats] = await Promise.all([
    listingService.listListings(actor),
    apartmentService.listApartments(actor),
    statsService.getPublicStats(),
  ]);

  const state = {
    role,
    user: null,
    generatedAt: new Date().toISOString(),
    dbMode: getDbMode(),
    meta: META,
    listings,
    apartments,
    publicStats,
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
  if (!actor) return state;

  state.user = await authService.getCurrentUser(actor.id);

  const hasApartment = Boolean(actor.apartmentId);
  const [apartment, members, expenses, debtBalances, events, myApplications, stats] = await Promise.all([
    hasApartment ? apartmentService.getApartment(actor, actor.apartmentId) : null,
    userService.listApartmentMembers(actor),
    hasApartment ? expenseService.listExpenses(actor) : [],
    hasApartment ? expenseService.getDebtBalances(actor) : null,
    eventService.listEvents(actor),
    applicationService.listMyApplications(actor),
    hasApartment ? statsService.getApartmentDashboard(actor) : null,
  ]);
  Object.assign(state, { apartment, members, expenses, debtBalances, events, myApplications, stats });

  if (role === 'lead') {
    const [applications, managedListings] = await Promise.all([
      applicationService.listApplications(actor),
      listingService.listManagedListings(actor),
    ]);
    Object.assign(state, { applications, managedListings });
  } else {
    state.applications = myApplications;
  }
  return state;
}
