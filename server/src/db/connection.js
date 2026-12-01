/**
 * @file Database connection manager.
 *
 * - When `MONGODB_URI` is set, connects to MongoDB (e.g. Atlas) with the native driver.
 * - Otherwise (or when Atlas is unreachable and `ALLOW_MEMORY_FALLBACK=true`)
 *   uses the in-memory {@link MemoryDb}, so the project runs out-of-the-box.
 * - In both modes indexes are created and demo data is seeded when the DB is empty.
 *
 * Repositories access data exclusively through {@link getCollection}.
 */
import { MongoClient } from 'mongodb';
import { env } from '../config/env.js';
import { COLLECTIONS, ensureIndexes, ensureSchemas } from '../models/collections.js';
import { MemoryDb } from './memoryStore.js';
import { isDatabaseEmpty, seedDatabase } from '../seed/seeder.js';

/**
 * @typedef {'mongodb'|'memory'} DbMode
 */

const state = {
  /** @type {import('mongodb').Db | MemoryDb | null} */
  db: null,
  /** @type {MongoClient | null} */
  client: null,
  /** @type {DbMode | null} */
  mode: null,
  /** @type {Promise<void> | null} */
  connecting: null,
  /** @type {boolean} */
  seeded: false,
};

/**
 * Attempts to open a MongoDB connection.
 * @param {string} uri
 * @returns {Promise<{ client: MongoClient, db: import('mongodb').Db }>}
 */
async function openMongo(uri) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000, appName: 'DiraPlus' });
  await client.connect();
  const db = client.db(env.dbName);
  await db.command({ ping: 1 });
  return { client, db };
}

/**
 * Connects to the database once (subsequent calls reuse the same connection,
 * which also makes it safe for serverless cold starts). Idempotent and concurrency-safe.
 *
 * @param {{ autoSeed?: boolean, forceMemory?: boolean }} [options]
 *   - `autoSeed`: seed demo data when the database is empty (default: `SEED_ON_EMPTY`).
 *   - `forceMemory`: ignore `MONGODB_URI` and use the in-memory database.
 * @returns {Promise<{ mode: DbMode, seeded: boolean }>}
 */
export async function connectDb({ autoSeed = env.seedOnEmpty, forceMemory = false } = {}) {
  if (state.db) return { mode: state.mode, seeded: state.seeded };
  if (!state.connecting) {
    state.connecting = (async () => {
      let db;
      if (env.mongoUri && !forceMemory) {
        try {
          const opened = await openMongo(env.mongoUri);
          state.client = opened.client;
          db = opened.db;
          state.mode = 'mongodb';
          await ensureSchemas(db, env.schemaValidationAction);
          console.log(`[db] connected to MongoDB database "${env.dbName}"`);
        } catch (error) {
          if (!env.allowMemoryFallback) throw error;
          console.warn(`[db] MongoDB connection failed (${error.message}) - falling back to in-memory database`);
        }
      }
      if (!db) {
        db = new MemoryDb(env.dbName);
        state.mode = 'memory';
        console.log('[db] using in-memory database (set MONGODB_URI to use MongoDB Atlas)');
      }

      await ensureIndexes(db);
      if (autoSeed && (await isDatabaseEmpty(db))) {
        const summary = await seedDatabase(db);
        state.seeded = true;
        console.log('[db] seeded demo data:', summary);
      }
      // The waitlist status was removed: older registrations on the waitlist become regular registrations.
      await db.collection(COLLECTIONS.APPLICATIONS).updateMany({ status: 'waitlist' }, { $set: { status: 'registered' } });
      state.db = db;
    })().catch((error) => {
      state.connecting = null;
      state.mode = null;
      throw error;
    });
  }
  await state.connecting;
  return { mode: state.mode, seeded: state.seeded };
}

/**
 * Returns the connected database handle.
 * @returns {import('mongodb').Db | MemoryDb}
 * @throws {Error} When {@link connectDb} has not completed yet.
 */
export function getDb() {
  if (!state.db) {
    const error = new Error('Database is not connected yet');
    error.status = 503;
    throw error;
  }
  return state.db;
}

/**
 * Returns a collection handle by name.
 * @param {string} name - One of `COLLECTIONS.*`.
 * @returns {import('mongodb').Collection | import('./memoryStore.js').MemoryCollection}
 */
export function getCollection(name) {
  return getDb().collection(name);
}

/**
 * @returns {DbMode | null} Current storage mode, or null before connecting.
 */
export function getDbMode() {
  return state.mode;
}

/**
 * @returns {boolean} True once the database is ready for queries.
 */
export function isDbConnected() {
  return Boolean(state.db);
}

/**
 * Closes the MongoDB client (if any) and resets the connection state.
 * @returns {Promise<void>}
 */
export async function closeDb() {
  if (state.client) await state.client.close();
  Object.assign(state, { db: null, client: null, mode: null, connecting: null, seeded: false });
}
