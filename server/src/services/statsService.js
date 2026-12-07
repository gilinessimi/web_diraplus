/**
 * @file Statistics (KPIs and charts) for the apartment dashboard and the home page.
 * Months are counted in the Asia/Jerusalem time zone, so an event at 23:30 on the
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
import { DEBT_REPAYMENT_TITLE } from './expenseService.js';

const TIME_ZONE = 'Asia/Jerusalem';
const HEBREW_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const monthFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit' });

/** The dashboard charts show the last 6 months (including the current one). */
const DASHBOARD_MONTHS = 6;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Rounds a number to 2 decimals.
 * @param {number} n
 * @returns {number}
 */
const round2 = (n) => Math.round(n * 100) / 100;

/**
 * Returns the month of a date as "YYYY-MM", in Israel time.
 * @param {string|Date} value
 * @returns {string}
 */
export function toMonthKey(value) {
  const parts = monthFormatter.formatToParts(new Date(value));
  const year = parts.find((p) => p.type === 'year').value;
  const month = parts.find((p) => p.type === 'month').value;
  return `${year}-${month}`;
}

/**
 * Builds the last `count` months, oldest first, including the current month.
 * `sinceIso` is one day before the first month: a safe start date for database queries.
 * @param {number} [count=DASHBOARD_MONTHS]
 * @param {Date} [now=new Date()]
 * @returns {{ buckets: { key: string, label: string }[], sinceIso: string }}
 */
export function buildMonthBuckets(count = DASHBOARD_MONTHS, now = new Date()) {
  const [year, month] = toMonthKey(now).split('-').map(Number);
  const buckets = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    buckets.push({ key: `${y}-${String(m + 1).padStart(2, '0')}`, label: `${HEBREW_MONTHS[m]} ${String(y).slice(2)}` });
  }
  const [firstYear, firstMonth] = buckets[0].key.split('-').map(Number);
  const sinceIso = new Date(Date.UTC(firstYear, firstMonth - 1, 1) - MS_PER_DAY).toISOString();
  return { buckets, sinceIso };
}

/**
 * Counts how many timestamps fall in each month.
 * @param {string[]} timestamps
 * @param {{ key: string }[]} buckets
 * @returns {Record<string, number>} e.g. `{ '2026-11': 4, '2026-12': 1 }`
 */
function countByMonth(timestamps, buckets) {
  const result = {};
  for (const bucket of buckets) result[bucket.key] = 0;
  for (const timestamp of timestamps) {
    const key = toMonthKey(timestamp);
    if (key in result) result[key] += 1;
  }
  return result;
}

/**
 * Sums the expenses of the shown months: per month, per category and per payer.
 * @param {{ amount: number, category: string, date: string, paidByUserId: number }[]} expenses
 * @param {{ key: string }[]} buckets
 * @returns {{ byMonth: Record<string, number>, byCategory: { category: string, amount: number, count: number }[], byPayer: Map<number, number> }}
 */
function aggregateExpenses(expenses, buckets) {
  const byMonth = {};
  for (const bucket of buckets) byMonth[bucket.key] = 0;
  const categories = {};
  for (const category of EXPENSE_CATEGORIES) categories[category] = { category, amount: 0, count: 0 };
  const byPayer = new Map();

  for (const expense of expenses) {
    const key = toMonthKey(expense.date);
    if (!(key in byMonth)) continue;
    byMonth[key] += expense.amount;

    if (!categories[expense.category]) {
      categories[expense.category] = { category: expense.category, amount: 0, count: 0 };
    }
    categories[expense.category].amount += expense.amount;
    categories[expense.category].count += 1;

    const paidSoFar = byPayer.get(expense.paidByUserId) ?? 0;
    byPayer.set(expense.paidByUserId, paidSoFar + expense.amount);
  }

  for (const key of Object.keys(byMonth)) byMonth[key] = round2(byMonth[key]);
  const byCategory = Object.values(categories).map((c) => ({ ...c, amount: round2(c.amount) }));
  return { byMonth, byCategory, byPayer };
}

/**
 * How much each roommate paid, from the highest amount to the lowest.
 * @param {Map<number, number>} byPayer - userId -> amount paid.
 * @param {Map<number, string>} nameById - userId -> name (former members are not in it).
 * @returns {{ userId: number, name: string, amount: number }[]}
 */
function buildPaidByMember(byPayer, nameById) {
  const rows = [];
  for (const [userId, amount] of byPayer) {
    const name = nameById.get(userId) ?? `שותף לשעבר #${userId}`;
    rows.push({ userId, name, amount: round2(amount) });
  }
  rows.sort((a, b) => b.amount - a.amount);
  return rows;
}

/**
 * Builds the 6 KPI cards of the dashboard.
 * @param {object} data - The loaded dashboard data (see {@link getApartmentDashboard}).
 * @returns {{ key: string, label: string, value: number, hint?: string }[]}
 */
function buildKpis({ apartment, members, listings, applications, cancellationCount, totalViews, expensesThisMonth }) {
  const pending = applications.filter((a) => a.status === 'registered').length;
  const approved = applications.filter((a) => a.status === 'approved').length;
  const openListings = listings.filter((l) => l.status === 'open').length;
  return [
    { key: 'members', label: 'שותפים בדירה', value: members.length, hint: `מתוך ${apartment?.maxRoommates ?? members.length}` },
    { key: 'listings', label: 'מודעות פתוחות', value: openListings, hint: `${listings.length} מודעות בסך הכל` },
    { key: 'activeApplications', label: 'מועמדים ממתינים', value: pending, hint: `${approved} אושרו` },
    { key: 'cancellations', label: 'ביטולי הרשמה', value: cancellationCount },
    { key: 'views', label: 'צפיות במודעות', value: totalViews },
    { key: 'monthlyExpenses', label: 'הוצאות החודש (₪)', value: expensesThisMonth },
  ];
}

/**
 * Builds one chart row per month: applications, cancellations, views, new listings and expenses.
 * @param {{ key: string, label: string }[]} buckets
 * @param {{ applicationTs: string[], cancellationTs: string[], viewTs: string[], listings: object[], expensesByMonth: Record<string, number> }} data
 * @returns {object[]}
 */
function buildMonthlySeries(buckets, { applicationTs, cancellationTs, viewTs, listings, expensesByMonth }) {
  const applicationsByMonth = countByMonth(applicationTs, buckets);
  const cancellationsByMonth = countByMonth(cancellationTs, buckets);
  const viewsByMonth = countByMonth(viewTs, buckets);
  const listingsByMonth = countByMonth(listings.map((l) => l.createdAt).filter(Boolean), buckets);
  return buckets.map(({ key, label }) => ({
    month: key,
    label,
    applications: applicationsByMonth[key],
    cancellations: cancellationsByMonth[key],
    views: viewsByMonth[key],
    newListings: listingsByMonth[key],
    expenses: expensesByMonth[key],
  }));
}

/**
 * Builds the percentage rates shown on the dashboard.
 * @param {{ applications: object[], cancellationCount: number, totalViews: number, listingCount: number }} data
 * @returns {{ cancellationRate: number, approvalRate: number, viewsPerListing: number }}
 */
function buildRates({ applications, cancellationCount, totalViews, listingCount }) {
  const approved = applications.filter((a) => a.status === 'approved').length;
  const everApplied = applications.length + cancellationCount;
  return {
    cancellationRate: everApplied ? round2((cancellationCount / everApplied) * 100) : 0,
    approvalRate: applications.length ? round2((approved / applications.length) * 100) : 0,
    viewsPerListing: listingCount ? round2(totalViews / listingCount) : 0,
  };
}

/**
 * Dashboard of the actor's own apartment: 6 KPI cards, a chart row for each of
 * the last 6 months, expenses by category, payments per roommate and a summary
 * per listing. Debt repayments are not counted as expenses.
 * @param {import('./accessService.js').Actor} actor
 * @returns {Promise<{ apartmentId: number, kpis: object[], monthly: object[], expensesByCategory: object[],
 *   paidByMember: object[], listings: object[], rates: object }>}
 */
export async function getApartmentDashboard(actor) {
  const apartmentId = resolveApartmentScope(actor);
  const { buckets, sinceIso } = buildMonthBuckets(DASHBOARD_MONTHS);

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
  const expenses = allExpenses.filter((e) => e.title !== DEBT_REPAYMENT_TITLE);
  const expenseTotals = aggregateExpenses(expenses, buckets);
  const currentMonth = buckets[buckets.length - 1].key;

  let totalViews = 0;
  for (const id of listingIds) totalViews += viewCounts[id] ?? 0;
  const nameById = new Map(members.map((m) => [m.id, m.name]));

  return {
    apartmentId,
    kpis: buildKpis({
      apartment,
      members,
      listings,
      applications,
      cancellationCount,
      totalViews,
      expensesThisMonth: expenseTotals.byMonth[currentMonth] ?? 0,
    }),
    monthly: buildMonthlySeries(buckets, { applicationTs, cancellationTs, viewTs, listings, expensesByMonth: expenseTotals.byMonth }),
    expensesByCategory: expenseTotals.byCategory,
    paidByMember: buildPaidByMember(expenseTotals.byPayer, nameById),
    listings: listings.map((l) => ({
      id: l.id,
      title: l.title,
      status: l.status,
      views: viewCounts[l.id] ?? 0,
      applications: applications.filter((a) => a.listingId === l.id).length,
    })),
    rates: buildRates({ applications, cancellationCount, totalViews, listingCount: listings.length }),
  };
}

/**
 * Public numbers for the home page (no personal data).
 * @returns {Promise<{ openListings: number, apartments: number, users: number, cities: number, avgRent: number }>}
 */
export async function getPublicStats() {
  const [totals, listings] = await Promise.all([statsRepository.getCollectionCounts(), statsRepository.getListingSummaries()]);
  const open = listings.filter((l) => l.status === 'open');
  let rentSum = 0;
  for (const listing of open) rentSum += listing.monthlyRent;
  return {
    openListings: totals.openListings,
    apartments: totals.apartments,
    users: totals.users,
    cities: new Set(listings.map((l) => l.city)).size,
    avgRent: open.length ? Math.round(rentSum / open.length) : 0,
  };
}
