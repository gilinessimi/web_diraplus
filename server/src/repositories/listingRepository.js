/**
 * @file Data access for the `listings` collection (marketplace rooms).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso, sanitizeChanges } from './repositoryUtils.js';

const listings = () => getCollection(COLLECTIONS.LISTINGS);

/**
 * Lists listings with optional equality filters. Rich filtering (price range,
 * amenities, free text) is done client-side with `useMemo`.
 * @param {{ status?: string, city?: string, apartmentId?: number }} [filter]
 * @returns {Promise<object[]>} Newest first.
 */
export async function findAll({ status, city, apartmentId } = {}) {
  const query = {};
  if (status) query.status = status;
  if (city) query.city = city;
  if (apartmentId !== undefined) query.apartmentId = apartmentId;
  return listings().find(query, { projection: NO_MONGO_ID }).sort({ createdAt: -1, id: -1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return listings().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {number[]} ids
 * @returns {Promise<object[]>}
 */
export async function findByIds(ids) {
  return listings().find({ id: { $in: ids } }, { projection: NO_MONGO_ID }).toArray();
}

/**
 * @param {number} apartmentId
 * @returns {Promise<object[]>}
 */
export async function findByApartmentId(apartmentId) {
  return findAll({ apartmentId });
}

/**
 * @param {object} data - Validated listing fields.
 * @returns {Promise<object>}
 */
export async function create(data) {
  const listing = {
    id: await getNextSequence(COLLECTIONS.LISTINGS),
    amenities: [],
    description: '',
    status: 'open',
    ...data,
    createdAt: nowIso(),
  };
  await listings().insertOne({ ...listing });
  return listing;
}

/**
 * @param {number} id
 * @param {object} changes
 * @returns {Promise<object|null>}
 */
export async function update(id, changes) {
  return listings().findOneAndUpdate(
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
  const { deletedCount } = await listings().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * @param {number} apartmentId
 * @returns {Promise<number>} Number of listings deleted.
 */
export async function removeByApartmentId(apartmentId) {
  const { deletedCount } = await listings().deleteMany({ apartmentId });
  return deletedCount;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return listings().countDocuments(filter);
}
