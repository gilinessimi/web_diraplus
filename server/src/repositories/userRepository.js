/**
 * @file Data access for the `users` collection.
 * Note: documents returned here include the password hash - the service layer
 * is responsible for stripping it before anything leaves the server.
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, escapeRegex, nowIso, sanitizeChanges } from './repositoryUtils.js';

const users = () => getCollection(COLLECTIONS.USERS);

/**
 * Lists users with optional filters.
 * @param {{ role?: string, apartmentId?: number|null, search?: string }} [filter]
 *   `search` matches name or username (case-insensitive).
 * @returns {Promise<object[]>}
 */
export async function findAll({ role, apartmentId, search } = {}) {
  const query = {};
  if (role) query.role = role;
  if (apartmentId !== undefined) query.apartmentId = apartmentId;
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    query.$or = [{ name: regex }, { username: regex }];
  }
  return users().find(query, { projection: NO_MONGO_ID }).sort({ id: 1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return users().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {number[]} ids
 * @returns {Promise<object[]>}
 */
export async function findByIds(ids) {
  return users().find({ id: { $in: ids } }, { projection: NO_MONGO_ID }).toArray();
}

/**
 * Username lookup is case-insensitive (usernames are stored lower-case).
 * @param {string} username
 * @returns {Promise<object|null>}
 */
export async function findByUsername(username) {
  return users().findOne({ username: String(username).toLowerCase() }, { projection: NO_MONGO_ID });
}

/**
 * @param {number} apartmentId
 * @returns {Promise<object[]>} All members of an apartment.
 */
export async function findByApartmentId(apartmentId) {
  return users().find({ apartmentId }, { projection: NO_MONGO_ID }).sort({ id: 1 }).toArray();
}

/**
 * @param {number} apartmentId
 * @returns {Promise<number>}
 */
export async function countByApartmentId(apartmentId) {
  return users().countDocuments({ apartmentId });
}

/**
 * Inserts a new user. The password must already be hashed by the service layer.
 * @param {object} data
 * @returns {Promise<object>} The created user (including the hash).
 */
export async function create(data) {
  const user = {
    id: await getNextSequence(COLLECTIONS.USERS),
    ...data,
    username: String(data.username).toLowerCase(),
    apartmentId: data.apartmentId ?? null,
    createdAt: nowIso(),
  };
  await users().insertOne({ ...user });
  return user;
}

/**
 * @param {number} id
 * @param {object} changes
 * @returns {Promise<object|null>}
 */
export async function update(id, changes) {
  const safe = sanitizeChanges(changes);
  if (safe.username) safe.username = String(safe.username).toLowerCase();
  return users().findOneAndUpdate({ id }, { $set: safe }, { returnDocument: 'after', projection: NO_MONGO_ID });
}

/**
 * Detaches all members from an apartment (used when an apartment is deleted).
 * @param {number} apartmentId
 * @returns {Promise<number>} Number of users updated.
 */
export async function clearApartment(apartmentId) {
  const { modifiedCount } = await users().updateMany({ apartmentId }, { $set: { apartmentId: null } });
  return modifiedCount;
}

/**
 * @param {number} id
 * @returns {Promise<boolean>}
 */
export async function remove(id) {
  const { deletedCount } = await users().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return users().countDocuments(filter);
}
