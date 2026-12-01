/**
 * @file Data access for the `apartments` collection.
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso, sanitizeChanges } from './repositoryUtils.js';

const apartments = () => getCollection(COLLECTIONS.APARTMENTS);

/**
 * Lists apartments, optionally filtered by city.
 * @param {{ city?: string }} [filter]
 * @returns {Promise<object[]>} Apartments sorted by id.
 */
export async function findAll({ city } = {}) {
  const query = city ? { city } : {};
  return apartments().find(query, { projection: NO_MONGO_ID }).sort({ id: 1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return apartments().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {number[]} ids
 * @returns {Promise<object[]>}
 */
export async function findByIds(ids) {
  return apartments().find({ id: { $in: ids } }, { projection: NO_MONGO_ID }).toArray();
}

/**
 * @param {string} inviteCode - Case-sensitive invite code.
 * @returns {Promise<object|null>}
 */
export async function findByInviteCode(inviteCode) {
  return apartments().findOne({ inviteCode }, { projection: NO_MONGO_ID });
}

/**
 * Inserts a new apartment with an auto-incremented id.
 * @param {object} data - Validated apartment fields.
 * @returns {Promise<object>} The created apartment.
 */
export async function create(data) {
  const apartment = { id: await getNextSequence(COLLECTIONS.APARTMENTS), ...data, createdAt: nowIso() };
  await apartments().insertOne({ ...apartment });
  return apartment;
}

/**
 * @param {number} id
 * @param {object} changes - Partial apartment fields.
 * @returns {Promise<object|null>} Updated apartment or null if not found.
 */
export async function update(id, changes) {
  return apartments().findOneAndUpdate(
    { id },
    { $set: sanitizeChanges(changes) },
    { returnDocument: 'after', projection: NO_MONGO_ID },
  );
}

/**
 * @param {number} id
 * @returns {Promise<boolean>} True when a document was deleted.
 */
export async function remove(id) {
  const { deletedCount } = await apartments().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * @returns {Promise<number>}
 */
export async function count() {
  return apartments().countDocuments({});
}
