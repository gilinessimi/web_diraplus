/**
 * @file Data access for the `views` collection (listing page views for analytics).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { NO_MONGO_ID, nowIso } from './repositoryUtils.js';

const views = () => getCollection(COLLECTIONS.VIEWS);

/**
 * Records a single view of a listing.
 * @param {{ listingId: number, userId?: number|null }} data - `userId` is null for guests.
 * @returns {Promise<object>}
 */
export async function create({ listingId, userId = null }) {
  const view = { listingId, userId, viewedAt: nowIso() };
  await views().insertOne({ ...view });
  return view;
}

/**
 * @param {number} listingId
 * @returns {Promise<number>}
 */
export async function countByListing(listingId) {
  return views().countDocuments({ listingId });
}

/**
 * Returns a `{ [listingId]: viewCount }` map for many listings.
 * @param {number[]} listingIds
 * @returns {Promise<Record<number, number>>}
 */
export async function countByListings(listingIds) {
  const docs = await views()
    .find({ listingId: { $in: listingIds } }, { projection: { _id: 0, listingId: 1 } })
    .toArray();
  const counts = {};
  for (const id of listingIds) counts[id] = 0;
  for (const doc of docs) counts[doc.listingId] += 1;
  return counts;
}

/**
 * @param {{ since?: string, listingId?: number }} [filter]
 * @returns {Promise<object[]>}
 */
export async function findAll({ since, listingId } = {}) {
  const query = {};
  if (since) query.viewedAt = { $gte: since };
  if (listingId !== undefined) query.listingId = listingId;
  return views().find(query, { projection: NO_MONGO_ID }).sort({ viewedAt: -1 }).toArray();
}

/**
 * Cascade helper.
 * @param {number} listingId
 * @returns {Promise<number>}
 */
export async function removeByListingId(listingId) {
  const { deletedCount } = await views().deleteMany({ listingId });
  return deletedCount;
}
