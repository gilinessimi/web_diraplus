/**
 * @file Data access for the `expenses` collection (shared apartment expenses).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso, sanitizeChanges } from './repositoryUtils.js';

const expenses = () => getCollection(COLLECTIONS.EXPENSES);

/**
 * Lists the expenses of an apartment, optionally within a date range.
 * @param {number} apartmentId
 * @param {{ from?: string, to?: string, category?: string }} [filter] - ISO dates (inclusive).
 * @returns {Promise<object[]>} Newest first.
 */
export async function findByApartmentId(apartmentId, { from, to, category } = {}) {
  const query = { apartmentId };
  if (from || to) {
    query.date = {};
    if (from) query.date.$gte = from;
    if (to) query.date.$lte = to;
  }
  if (category) query.category = category;
  return expenses().find(query, { projection: NO_MONGO_ID }).sort({ date: -1, id: -1 }).toArray();
}

/**
 * Lists all expenses in the system, optionally since a date.
 * @param {{ since?: string }} [filter]
 * @returns {Promise<object[]>}
 */
export async function findAll({ since } = {}) {
  const query = since ? { date: { $gte: since } } : {};
  return expenses().find(query, { projection: NO_MONGO_ID }).sort({ date: -1, id: -1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return expenses().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {object} data - Validated expense fields.
 * @returns {Promise<object>}
 */
export async function create(data) {
  const expense = { id: await getNextSequence(COLLECTIONS.EXPENSES), ...data, createdAt: nowIso() };
  await expenses().insertOne({ ...expense });
  return expense;
}

/**
 * @param {number} id
 * @param {object} changes
 * @returns {Promise<object|null>}
 */
export async function update(id, changes) {
  return expenses().findOneAndUpdate(
    { id },
    { $set: sanitizeChanges(changes) },
    { returnDocument: 'after', projection: NO_MONGO_ID },
  );
}

/**
 * @param {number} id
 * @returns {Promise<boolean>}
 */
export async function remove(id) {
  const { deletedCount } = await expenses().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * @param {number} apartmentId
 * @returns {Promise<number>}
 */
export async function removeByApartmentId(apartmentId) {
  const { deletedCount } = await expenses().deleteMany({ apartmentId });
  return deletedCount;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return expenses().countDocuments(filter);
}
