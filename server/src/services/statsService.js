/**
 * @file Statistics / KPI aggregation for the apartment dashboard and the home page.
 * Months are bucketed in the Asia/Jerusalem time zone so a 23:30 event on the
 * last day of a month is counted in the month the user saw it in.
 */
import * as statsRepository from '../repositories/statsRepository.js';
import * as listingRepository from '../repositories/listingRepository.js';
import * as applicationRepository from '../repositories/applicationRepository.js';
import * as userRepository from '../repositories/userRepository.js';
import * as apartmentRepository from '../repositories/apartmentRepository.js';
import * as viewRepository from '../repositories/viewRepository.js';
import * as cancellationRepository from '../repositories/cancellationRepository.js';
import { COLLECTIONS } from '../models/collections.js';
import { EXPENSE_CATEGORIES } from '../models/entities.js';
import { resolveApartmentScope } from './accessService.js';

const TIME_ZONE = 'Asia/Jerusalem';
const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const monthFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit' });

/** Debt repayments are recorded as expenses with this title; they are not real spending. */
const SETTLEMENT_TITLE = 'החזר חוב';

/** Rounds to 2 decimals. @param {number} n @returns {number} */
const round2 = (n) => Math.round(n * 100) / 100;

/**
 * @param {string|Date} value
 * @returns {string} "YYYY-MM" in Israel time.
 */
export function toMonthKey(value) {
  const parts = monthFormatter.formatToParts(new Date(value));
  return `${parts.find((p) => p.type === 'year').value}-${parts.find((p) => p.type === 'month').value}`;
}

/**
 * Builds the last `count` month buckets, oldest first, including the current month.
 * @param {number} [count=6]
 * @param {Date} [now=new Date()]
 * @returns {{ buckets: { key: string, label: string }[], sinceIso: string }}
 *   `sinceIso` is a safe lower bound (one day before the first bucket) for DB queries.
 */
export function buildMonthBuckets(count = 6, now = new Date()) {
  const [year, month] = toMonthKey(now).split('-').map(Number);
  const buckets = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    buckets.push({ key: `${y}-${String(m + 1).padStart(2, '0')}`, label: `${HEBREW_MONTHS[m]} ${String(y).slice(2)}` });
  }
  const [firstYear, firstMonth] = buckets[0].key.split('-').map(Number);
  const sinceIso = new Date(Date.UTC(firstYear, firstMonth - 1, 1) - 864e5).toISOString();
  return { buckets, sinceIso };
}

/**
 * Counts timestamps per month bucket.
 * @param {string[]} timestamps
 * @param {{ key: string }[]} buckets
 * @returns {Record<string, number>}
 */
function countByMonth(timestamps, buckets) {
  const result = Object.fromEntries(buckets.map((b) => [b.key, 0]));
  timestamps.forEach((ts) => {
    const key = toMonthKey(ts);
    if (key in result) result[key] += 1;
  });
  return result;
}

/**
 * Sums expenses per month, per category and per payer within the bucket range.
 * @param {{ amount: number, category: string, date: string, paidByUserId: number }[]} expenses
 * @param {{ key: string }[]} buckets
 * @returns {{ byMonth: Record<string, number>, byCategory: { category: string, amount: number, count: number }[], byPayer: Map<number, number> }}
 */
function aggregateExpenses(expenses, buckets) {
  const byMonth = Object.fromEntries(buckets.map((b) => [b.key, 0]));
  const categories = Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c, { category: c, amount: 0, count: 0 }]));
  const byPayer = new Map();
  expenses.forEach((expense) => {
    const key = toMonthKey(expense.date);
    if (!(key in byMonth)) return;
    byMonth[key] += expense.amount;
    const bucket = categories[expense.category] ?? (categories[expense.category] = { category: expense.category, amount: 0, count: 0 });
    bucket.amount += expense.amount;
    bucket.count += 1;
    byPayer.set(expense.paidByUserId, (byPayer.get(expense.paidByUserId) ?? 0) + expense.amount);
  });
  Object.keys(byMonth).forEach((k) => {
    byMonth[k] = round2(byMonth[k]);
  });
  return { byMonth, byCategory: Object.values(categories).map((c) => ({ ...c, amount: round2(c.amount) })), byPayer };
}

/**
 * Dashboard of the actor's own apartment: 6 KPI cards, monthly series for the
 * last 6 months, expenses by category, payments per roommate and a per-listing
 * summary. Debt repayments are left out of the expense figures.
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<{
 *   apartmentId: number,
 *   kpis: { key: string, label: string, value: number, hint?: string }[],
 *   monthly: { month: string, label: string, applications: number, cancellations: number, views: number, newListings: number, expenses: number }[],
 *   expensesByCategory: { category: string, amount: number, count: number }[],
 *   paidByMember: { userId: number, name: string, amount: number }[],
 *   listings: { id: number, title: string, status: string, views: number, applications: number }[],
 *   rates: { cancellationRate: number, approvalRate: number, viewsPerListing: number }
 * }>}
 */
export async function getApartmentDashboard(actor) {
  const apartmentId = resolveApartmentScope(actor);
  const { buckets, sinceIso } = buildMonthBuckets(6);

  const [apartment, members, listings] = await Promise.all([
    apartmentRepository.findById(apartmentId),
    userRepository.findByApartmentId(apartmentId),
    listingRepository.findByApartmentId(apartmentId),
  ]);
  const listingIds = listings.map((l) => l.id);
  const byListing = { listingId: { $in: listingIds } };

  const [applications, cancellationCount, viewCounts, applicationTs, cancellationTs, viewTs, allExpenses] = await Promise.all([
    applicationRepository.findAll({ listingIds }),
    cancellationRepository.count(byListing),
    viewRepository.countByListings(listingIds),
    statsRepository.getTimestampsSince(COLLECTIONS.APPLICATIONS, 'createdAt', sinceIso, byListing),
    statsRepository.getTimestampsSince(COLLECTIONS.CANCELLATIONS, 'cancelledAt', sinceIso, byListing),
    statsRepository.getTimestampsSince(COLLECTIONS.VIEWS, 'viewedAt', sinceIso, byListing),
    statsRepository.getExpensesSince(sinceIso, apartmentId),
  ]);
  const expenses = allExpenses.filter((e) => e.title !== SETTLEMENT_TITLE);

  const applicationsByMonth = countByMonth(applicationTs, buckets);
  const cancellationsByMonth = countByMonth(cancellationTs, buckets);
  const viewsByMonth = countByMonth(viewTs, buckets);
  const listingsByMonth = countByMonth(listings.map((l) => l.createdAt).filter(Boolean), buckets);
  const expenseAgg = aggregateExpenses(expenses, buckets);
  const currentMonth = buckets[buckets.length - 1].key;

  const pending = applications.filter((a) => a.status === 'registered').length;
  const approved = applications.filter((a) => a.status === 'approved').length;
  const totalViews = listingIds.reduce((sum, id) => sum + (viewCounts[id] ?? 0), 0);
  const openListings = listings.filter((l) => l.status === 'open').length;
  const everApplied = applications.length + cancellationCount;
  const nameById = new Map(members.map((m) => [m.id, m.name]));

  return {
    apartmentId,
    kpis: [
      { key: 'members', label: 'שותפים בדירה', value: members.length, hint: `מתוך ${apartment?.maxRoommates ?? members.length}` },
      { key: 'listings', label: 'מודעות פתוחות', value: openListings, hint: `${listings.length} מודעות בסך הכל` },
      { key: 'activeApplications', label: 'מועמדים ממתינים', value: pending, hint: `${approved} אושרו` },
      { key: 'cancellations', label: 'ביטולי הרשמה', value: cancellationCount },
      { key: 'views', label: 'צפיות במודעות', value: totalViews },
      { key: 'monthlyExpenses', label: 'הוצאות החודש (₪)', value: expenseAgg.byMonth[currentMonth] ?? 0 },
    ],
    monthly: buckets.map(({ key, label }) => ({
      month: key,
      label,
      applications: applicationsByMonth[key],
      cancellations: cancellationsByMonth[key],
      views: viewsByMonth[key],
      newListings: listingsByMonth[key],
      expenses: expenseAgg.byMonth[key],
    })),
    expensesByCategory: expenseAgg.byCategory,
    paidByMember: [...expenseAgg.byPayer.entries()]
      .map(([userId, amount]) => ({ userId, name: nameById.get(userId) ?? `שותף לשעבר #${userId}`, amount: round2(amount) }))
      .sort((a, b) => b.amount - a.amount),
    listings: listings.map((l) => ({
      id: l.id,
      title: l.title,
      status: l.status,
      views: viewCounts[l.id] ?? 0,
      applications: applications.filter((a) => a.listingId === l.id).length,
    })),
    rates: {
      cancellationRate: everApplied ? round2((cancellationCount / everApplied) * 100) : 0,
      approvalRate: applications.length ? round2((approved / applications.length) * 100) : 0,
      viewsPerListing: listings.length ? round2(totalViews / listings.length) : 0,
    },
  };
}

/**
 * Public quick stats for the home page hero (no personal data).
 * @returns {Promise<{ openListings: number, apartments: number, users: number, cities: number, avgRent: number }>}
 */
export async function getPublicStats() {
  const [totals, listings] = await Promise.all([statsRepository.getCollectionCounts(), statsRepository.getListingSummaries()]);
  const open = listings.filter((l) => l.status === 'open');
  return {
    openListings: totals.openListings,
    apartments: totals.apartments,
    users: totals.users,
    cities: new Set(listings.map((l) => l.city)).size,
    avgRent: open.length ? Math.round(open.reduce((sum, l) => sum + l.monthlyRent, 0) / open.length) : 0,
  };
}
