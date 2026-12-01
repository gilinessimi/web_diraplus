/**
 * @file Data access for the `applications` collection (room registrations).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso } from './repositoryUtils.js';

const applications = () => getCollection(COLLECTIONS.APPLICATIONS);

/**
 * @param {{ status?: string, listingIds?: number[] }} [filter]
 * @returns {Promise<object[]>} Newest first.
 */
export async function findAll({ status, listingIds } = {}) {
  const query = {};
  if (status) query.status = status;
  if (listingIds) query.listingId = { $in: listingIds };
  return applications().find(query, { projection: NO_MONGO_ID }).sort({ createdAt: -1, id: -1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return applications().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {number} listingId
 * @returns {Promise<object[]>} Oldest first (registration order).
 */
export async function findByListingId(listingId) {
  return applications().find({ listingId }, { projection: NO_MONGO_ID }).sort({ createdAt: 1, id: 1 }).toArray();
}

/**
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
export async function findByUserId(userId) {
  return applications().find({ userId }, { projection: NO_MONGO_ID }).sort({ createdAt: -1, id: -1 }).toArray();
}

/**
 * Used for duplicate-application prevention.
 * @param {number} listingId
 * @param {number} userId
 * @returns {Promise<object|null>}
 */
export async function findByListingAndUser(listingId, userId) {
  return applications().findOne({ listingId, userId }, { projection: NO_MONGO_ID });
}

/**
 * Counts applications on a listing, optionally by status(es).
 * @param {number} listingId
 * @param {string[]} [statuses]
 * @returns {Promise<number>}
 */
export async function countByListing(listingId, statuses) {
  const query = { listingId };
  if (statuses?.length) query.status = { $in: statuses };
  return applications().countDocuments(query);
}

/**
 * @param {object} data - `{ listingId, userId, message, status }`.
 * @returns {Promise<object>}
 */
export async function create(data) {
  const application = {
    id: await getNextSequence(COLLECTIONS.APPLICATIONS),
    message: '',
    status: 'registered',
    ...data,
    createdAt: nowIso(),
  };
  await applications().insertOne({ ...application });
  return application;
}

/**
 * @param {number} id
 * @param {string} status - One of `APPLICATION_STATUSES`.
 * @returns {Promise<object|null>}
 */
export async function updateStatus(id, status) {
  return applications().findOneAndUpdate(
    { id },
    { $set: { status } },
    { returnDocument: 'after', projection: NO_MONGO_ID },
  );
}

/**
 * @param {number} id
 * @returns {Promise<boolean>}
 */
export async function remove(id) {
  const { deletedCount } = await applications().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * Cascade helper.
 * @param {number} listingId
 * @returns {Promise<number>}
 */
export async function removeByListingId(listingId) {
  const { deletedCount } = await applications().deleteMany({ listingId });
  return deletedCount;
}

/**
 * @param {number} userId
 * @returns {Promise<number>}
 */
export async function removeByUserId(userId) {
  const { deletedCount } = await applications().deleteMany({ userId });
  return deletedCount;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return applications().countDocuments(filter);
}
