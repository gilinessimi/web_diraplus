/**
 * @file Data access for the `events` collection (apartment calendar items).
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';
import { getNextSequence } from './counterRepository.js';
import { NO_MONGO_ID, nowIso, sanitizeChanges } from './repositoryUtils.js';

const events = () => getCollection(COLLECTIONS.EVENTS);

/**
 * Lists the events of an apartment, optionally limited to a time window.
 * @param {number} apartmentId
 * @param {{ from?: string, to?: string }} [range] - ISO timestamps; returns events overlapping the window.
 * @returns {Promise<object[]>} Chronological order.
 */
export async function findByApartmentId(apartmentId, { from, to } = {}) {
  const query = { apartmentId };
  if (from) query.endTime = { $gt: from };
  if (to) query.startsAt = { $lt: to };
  return events().find(query, { projection: NO_MONGO_ID }).sort({ startsAt: 1, id: 1 }).toArray();
}

/**
 * @param {{ since?: string }} [filter]
 * @returns {Promise<object[]>} All events.
 */
export async function findAll({ since } = {}) {
  const query = since ? { startsAt: { $gte: since } } : {};
  return events().find(query, { projection: NO_MONGO_ID }).sort({ startsAt: 1, id: 1 }).toArray();
}

/**
 * @param {number} id
 * @returns {Promise<object|null>}
 */
export async function findById(id) {
  return events().findOne({ id }, { projection: NO_MONGO_ID });
}

/**
 * @param {number} listingId
 * @returns {Promise<object[]>} Viewings linked to a listing.
 */
export async function findByListingId(listingId) {
  return events().find({ listingId }, { projection: NO_MONGO_ID }).sort({ startsAt: 1 }).toArray();
}

/**
 * @param {number} userId
 * @returns {Promise<object[]>} Events assigned to a user.
 */
export async function findByAssignedUserId(userId) {
  return events().find({ assignedUserId: userId }, { projection: NO_MONGO_ID }).sort({ startsAt: 1 }).toArray();
}

/**
 * Finds events in the same apartment whose time range overlaps `[startsAt, endTime)`.
 * Two ranges overlap iff `existing.startsAt < endTime && existing.endTime > startsAt`.
 * Used by the conflict-detection logic in `eventService`.
 * @param {number} apartmentId
 * @param {string} startsAt - ISO timestamp.
 * @param {string} endTime - ISO timestamp.
 * @param {number} [excludeId] - Event to ignore (when updating).
 * @returns {Promise<object[]>}
 */
export async function findOverlapping(apartmentId, startsAt, endTime, excludeId) {
  const query = {
    apartmentId,
    startsAt: { $lt: endTime },
    endTime: { $gt: startsAt },
  };
  if (excludeId !== undefined) query.id = { $ne: excludeId };
  return events().find(query, { projection: NO_MONGO_ID }).sort({ startsAt: 1 }).toArray();
}

/**
 * @param {object} data - Validated event fields.
 * @returns {Promise<object>}
 */
export async function create(data) {
  const event = {
    id: await getNextSequence(COLLECTIONS.EVENTS),
    listingId: null,
    assignedUserId: null,
    ...data,
    createdAt: nowIso(),
  };
  await events().insertOne({ ...event });
  return event;
}

/**
 * @param {number} id
 * @param {object} changes
 * @returns {Promise<object|null>}
 */
export async function update(id, changes) {
  return events().findOneAndUpdate(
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
  const { deletedCount } = await events().deleteOne({ id });
  return deletedCount > 0;
}

/**
 * Cascade helper: removes all events linked to a listing.
 * @param {number} listingId
 * @returns {Promise<number>}
 */
export async function removeByListingId(listingId) {
  const { deletedCount } = await events().deleteMany({ listingId });
  return deletedCount;
}

/**
 * @param {number} apartmentId
 * @returns {Promise<number>}
 */
export async function removeByApartmentId(apartmentId) {
  const { deletedCount } = await events().deleteMany({ apartmentId });
  return deletedCount;
}

/**
 * Unassigns a user from all events (used when a user is deleted).
 * @param {number} userId
 * @returns {Promise<number>}
 */
export async function unassignUser(userId) {
  const { modifiedCount } = await events().updateMany({ assignedUserId: userId }, { $set: { assignedUserId: null } });
  return modifiedCount;
}

/**
 * @param {object} [filter={}]
 * @returns {Promise<number>}
 */
export async function count(filter = {}) {
  return events().countDocuments(filter);
}
