/**
 * @file Read-only analytics queries across collections.
 * Returns raw counts and lightweight projections; grouping by month/category
 * and KPI calculation is business logic and lives in `statsService` (Phase 2).
 * Queries are portable (countDocuments + projected find) so they work identically
 * on MongoDB Atlas and on the in-memory fallback.
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';

/**
 * Counts documents in every analytic collection in parallel.
 * @returns {Promise<{
 *   apartments: number, users: number, listings: number, openListings: number,
 *   applications: number, activeApplications: number, approvedApplications: number,
 *   cancellations: number, views: number, expenses: number, events: number
 * }>}
 */
export async function getCollectionCounts() {
  const c = (name) => getCollection(name);
  const [
    apartments,
    users,
    listings,
    openListings,
    applications,
    activeApplications,
    approvedApplications,
    cancellations,
    views,
    expenses,
    events,
  ] = await Promise.all([
    c(COLLECTIONS.APARTMENTS).countDocuments({}),
    c(COLLECTIONS.USERS).countDocuments({}),
    c(COLLECTIONS.LISTINGS).countDocuments({}),
    c(COLLECTIONS.LISTINGS).countDocuments({ status: 'open' }),
    c(COLLECTIONS.APPLICATIONS).countDocuments({}),
    c(COLLECTIONS.APPLICATIONS).countDocuments({ status: 'registered' }),
    c(COLLECTIONS.APPLICATIONS).countDocuments({ status: 'approved' }),
    c(COLLECTIONS.CANCELLATIONS).countDocuments({}),
    c(COLLECTIONS.VIEWS).countDocuments({}),
    c(COLLECTIONS.EXPENSES).countDocuments({}),
    c(COLLECTIONS.EVENTS).countDocuments({}),
  ]);
  return {
    apartments,
    users,
    listings,
    openListings,
    applications,
    activeApplications,
    approvedApplications,
    cancellations,
    views,
    expenses,
    events,
  };
}

/**
 * Returns the values of a single timestamp field for documents created since a date.
 * @param {string} collectionName - One of `COLLECTIONS.*`.
 * @param {string} dateField - e.g. "createdAt", "cancelledAt", "viewedAt".
 * @param {string} sinceIso - Inclusive lower bound.
 * @param {object} [filter] - Extra conditions, e.g. `{ listingId: { $in: [1, 2] } }`.
 * @returns {Promise<string[]>} ISO timestamps.
 */
export async function getTimestampsSince(collectionName, dateField, sinceIso, filter = {}) {
  const docs = await getCollection(collectionName)
    .find({ ...filter, [dateField]: { $gte: sinceIso } }, { projection: { _id: 0, [dateField]: 1 } })
    .toArray();
  return docs.map((doc) => doc[dateField]);
}

/**
 * Lightweight projection of expenses since a date (for monthly / category charts).
 * @param {string} sinceIso
 * @param {number} [apartmentId] - Restrict to one apartment (apartment dashboard).
 * @returns {Promise<{ title: string, amount: number, category: string, date: string, paidByUserId: number, apartmentId: number }[]>}
 */
export async function getExpensesSince(sinceIso, apartmentId) {
  const query = { date: { $gte: sinceIso } };
  if (apartmentId !== undefined) query.apartmentId = apartmentId;
  return getCollection(COLLECTIONS.EXPENSES)
    .find(query, { projection: { _id: 0, title: 1, amount: 1, category: 1, date: 1, paidByUserId: 1, apartmentId: 1 } })
    .toArray();
}

/**
 * @returns {Promise<{ city: string, status: string, monthlyRent: number }[]>}
 */
export async function getListingSummaries() {
  return getCollection(COLLECTIONS.LISTINGS)
    .find({}, { projection: { _id: 0, city: 1, status: 1, monthlyRent: 1 } })
    .toArray();
}
