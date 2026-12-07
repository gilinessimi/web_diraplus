/**
 * @file Repository for the `counters` collection: atomic auto-increment sequences
 * that provide the numeric `id` field of every domain document.
 */
import { getCollection } from '../db/connection.js';
import { COLLECTIONS } from '../models/collections.js';

const counters = () => getCollection(COLLECTIONS.COUNTERS);

/**
 * Atomically increments and returns the next value of a sequence.
 * It is a single `findOneAndUpdate` with `$inc` (and `upsert` for a new sequence),
 * so two requests at the same time never get the same id.
 * @param {string} sequenceName - Usually the collection name, e.g. "listings".
 * @returns {Promise<number>} The new sequence value (starting at 1).
 */
export async function getNextSequence(sequenceName) {
  const counter = await counters().findOneAndUpdate(
    { _id: sequenceName },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return counter.seq;
}

/**
 * Reads the current value of a sequence without changing it.
 * @param {string} sequenceName
 * @returns {Promise<number>} 0 when the sequence does not exist yet.
 */
export async function getCurrentSequence(sequenceName) {
  const counter = await counters().findOne({ _id: sequenceName });
  return counter?.seq ?? 0;
}
