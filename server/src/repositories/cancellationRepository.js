/**
 * @file Data access for the `cancellations` collection - an append-only log of
 * withdrawn applications, used for analytics (applications vs. cancellations).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso } from './repositoryUtils.js';

const cancellations = () => getCollection(COLLECTIONS.CANCELLATIONS);

/**
 * Logs a cancellation.
 * @param {{ listingId: number, userId: number, reason?: string }} data
 * @returns {Promise<object>}
 */
export async function create({ listingId, userId, reason = '' }) {
  const cancellation = {
    id: await getNextSequence(COLLECTIONS.CANCELLATIONS),
    listingId,
    userId,
    reason,
    cancelledAt: nowIso(),
  };
  await cancellations().insertOne({ ...cancellation });
  return cancellation;
}

/**
 * @param {{ since?: string, listingId?: number, userId?: number }} [filter]
 * @returns {Promise<object[]>} Newest first.
 */
export async function findAll({ since, listingId, userId } = {}) {
  const query = {};
  if (since) query.cancelledAt = { $gte: since };
  if (listingId !== undefined) query.listingId = listingId;
  if (userId !== undefined) query.userId = userId;
  return cancellations().find(query, { projection: NO_MONGO_ID }).sort({ cancelledAt: -1 }).toArray();
}

/**
 * Cascade helper.
 * @param {number} listingId
 * @returns {Promise<number>}
 */
export async function removeByListingId(listingId) {
  const { deletedCount } = await cancellations().deleteMany({ listingId });
  return deletedCount;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return cancellations().countDocuments(filter);
}
