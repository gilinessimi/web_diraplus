/**
 * @file Seeds a database (MongoDB or in-memory) with the demo dataset and
 * aligns the `counters` sequences with the inserted ids.
 *
 * Receives the `db` handle explicitly, so it can run during `connectDb()`
 * before repositories are available.
 */
import { COLLECTIONS, SEQUENCED_COLLECTIONS } from '../models/collections.js';
import { buildSeedData } from './seedData.js';

/** Maps collection names to the keys returned by `buildSeedData()`. */
const DATA_KEYS = Object.freeze({
  [COLLECTIONS.APARTMENTS]: 'apartments',
  [COLLECTIONS.USERS]: 'users',
  [COLLECTIONS.LISTINGS]: 'listings',
  [COLLECTIONS.EXPENSES]: 'expenses',
  [COLLECTIONS.EVENTS]: 'events',
  [COLLECTIONS.APPLICATIONS]: 'applications',
  [COLLECTIONS.CANCELLATIONS]: 'cancellations',
  [COLLECTIONS.VIEWS]: 'views',
});

/**
 * A database is considered empty when it has no users.
 * @param {import('mongodb').Db | import('../db/memoryStore.js').MemoryDb} db
 * @returns {Promise<boolean>}
 */
export async function isDatabaseEmpty(db) {
  return (await db.collection(COLLECTIONS.USERS).countDocuments({})) === 0;
}

/**
 * Inserts the demo dataset.
 * @param {import('mongodb').Db | import('../db/memoryStore.js').MemoryDb} db
 * @param {{ reset?: boolean, now?: Date }} [options]
 *   - `reset`: delete all existing documents first (used by `npm run seed`).
 *   - `now`: reference date for relative dates (useful for tests).
 * @returns {Promise<Record<string, number>>} Inserted document count per collection.
 */
export async function seedDatabase(db, { reset = false, now = new Date() } = {}) {
  const data = buildSeedData(now);

  if (reset) {
    for (const name of Object.values(COLLECTIONS)) {
      // eslint-disable-next-line no-await-in-loop
      await db.collection(name).deleteMany({});
    }
  }

  const summary = {};
  for (const [collectionName, key] of Object.entries(DATA_KEYS)) {
    const docs = data[key].map((doc) => ({ ...doc }));
    // eslint-disable-next-line no-await-in-loop
    if (docs.length) await db.collection(collectionName).insertMany(docs);
    summary[collectionName] = docs.length;
  }

  for (const collectionName of SEQUENCED_COLLECTIONS) {
    const maxId = data[DATA_KEYS[collectionName]].reduce((max, doc) => Math.max(max, doc.id), 0);
    // eslint-disable-next-line no-await-in-loop
    await db
      .collection(COLLECTIONS.COUNTERS)
      .updateOne({ _id: collectionName }, { $set: { seq: maxId } }, { upsert: true });
  }
  summary[COLLECTIONS.COUNTERS] = SEQUENCED_COLLECTIONS.length;

  return summary;
}
