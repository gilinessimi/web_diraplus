/**
 * @file MongoDB collection catalogue: names, indexes and `$jsonSchema` validators
 * for the 9 DiraPlus collections, plus helpers that apply them to a database.
 * The allowed values (roles, statuses, categories, event types) come from
 * `entities.js`, so each list is defined in one place only.
 */
import { APPLICATION_STATUSES, EVENT_TYPES, EXPENSE_CATEGORIES, LISTING_STATUSES, USER_ROLES } from './entities.js';

/** Collection names (single source of truth - never hard-code names elsewhere). */
export const COLLECTIONS = Object.freeze({
  APARTMENTS: 'apartments',
  USERS: 'users',
  LISTINGS: 'listings',
  EXPENSES: 'expenses',
  EVENTS: 'events',
  APPLICATIONS: 'applications',
  CANCELLATIONS: 'cancellations',
  VIEWS: 'views',
  COUNTERS: 'counters',
});

/** Collections whose documents carry a numeric auto-increment `id` (via `counters`). */
export const SEQUENCED_COLLECTIONS = Object.freeze([
  COLLECTIONS.APARTMENTS,
  COLLECTIONS.USERS,
  COLLECTIONS.LISTINGS,
  COLLECTIONS.EXPENSES,
  COLLECTIONS.EVENTS,
  COLLECTIONS.APPLICATIONS,
  COLLECTIONS.CANCELLATIONS,
]);

/**
 * Index definitions per collection.
 * @type {Record<string, { keys: Record<string, 1|-1>, options?: { unique?: boolean, name?: string } }[]>}
 */
export const COLLECTION_INDEXES = Object.freeze({
  [COLLECTIONS.APARTMENTS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { inviteCode: 1 }, options: { unique: true } },
  ],
  [COLLECTIONS.USERS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { username: 1 }, options: { unique: true } },
    { keys: { apartmentId: 1 } },
  ],
  [COLLECTIONS.LISTINGS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { apartmentId: 1 } },
    { keys: { status: 1, city: 1 } },
  ],
  [COLLECTIONS.EXPENSES]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { apartmentId: 1, date: -1 } },
  ],
  [COLLECTIONS.EVENTS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { apartmentId: 1, startsAt: 1 } },
    { keys: { listingId: 1 } },
  ],
  [COLLECTIONS.APPLICATIONS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { listingId: 1, userId: 1 }, options: { unique: true } },
    { keys: { userId: 1 } },
  ],
  [COLLECTIONS.CANCELLATIONS]: [
    { keys: { id: 1 }, options: { unique: true } },
    { keys: { listingId: 1 } },
    { keys: { cancelledAt: 1 } },
  ],
  [COLLECTIONS.VIEWS]: [{ keys: { listingId: 1 } }, { keys: { viewedAt: 1 } }],
  [COLLECTIONS.COUNTERS]: [],
});

/* --------------------------------------------------- $jsonSchema builders */

const num = { bsonType: 'number' };
const nullableNum = { bsonType: ['number', 'null'] };
const str = { bsonType: 'string' };
const strArray = { bsonType: 'array', items: { bsonType: 'string' } };
const numArray = { bsonType: 'array', items: { bsonType: 'number' } };

/**
 * Builds a `$jsonSchema` validator object.
 * @param {string[]} required - Required field names.
 * @param {Record<string, object>} properties - BSON property definitions.
 * @returns {{ $jsonSchema: object }}
 */
const schema = (required, properties) => ({
  $jsonSchema: { bsonType: 'object', required, properties },
});

/** MongoDB-side document validators (defence in depth on top of service validation). */
export const COLLECTION_SCHEMAS = Object.freeze({
  [COLLECTIONS.APARTMENTS]: schema(
    ['id', 'name', 'city', 'address', 'totalRent', 'maxRoommates', 'inviteCode', 'createdAt'],
    { id: num, name: str, city: str, address: str, totalRent: num, maxRoommates: num, inviteCode: str, createdAt: str },
  ),
  [COLLECTIONS.USERS]: schema(['id', 'name', 'username', 'password', 'role', 'createdAt'], {
    id: num,
    name: str,
    username: str,
    password: str,
    role: { enum: [...USER_ROLES] },
    apartmentId: nullableNum,
    phone: str,
    createdAt: str,
  }),
  [COLLECTIONS.LISTINGS]: schema(
    ['id', 'apartmentId', 'publisherId', 'title', 'city', 'monthlyRent', 'moveInDate', 'roomType', 'status', 'createdAt'],
    {
      id: num,
      apartmentId: num,
      publisherId: num,
      title: str,
      city: str,
      neighborhood: str,
      monthlyRent: num,
      moveInDate: str,
      roomType: str,
      amenities: strArray,
      description: str,
      status: { enum: [...LISTING_STATUSES] },
      contactPhone: str,
      createdAt: str,
    },
  ),
  [COLLECTIONS.EXPENSES]: schema(
    ['id', 'apartmentId', 'paidByUserId', 'title', 'amount', 'category', 'splitBetweenUserIds', 'date', 'createdAt'],
    {
      id: num,
      apartmentId: num,
      paidByUserId: num,
      title: str,
      amount: num,
      category: { enum: [...EXPENSE_CATEGORIES] },
      splitBetweenUserIds: numArray,
      date: str,
      createdAt: str,
    },
  ),
  [COLLECTIONS.EVENTS]: schema(['id', 'apartmentId', 'title', 'type', 'startsAt', 'endTime', 'createdAt'], {
    id: num,
    apartmentId: num,
    listingId: nullableNum,
    title: str,
    type: { enum: [...EVENT_TYPES] },
    assignedUserId: nullableNum,
    startsAt: str,
    endTime: str,
    createdAt: str,
  }),
  [COLLECTIONS.APPLICATIONS]: schema(['id', 'listingId', 'userId', 'status', 'createdAt'], {
    id: num,
    listingId: num,
    userId: num,
    message: str,
    status: { enum: [...APPLICATION_STATUSES] },
    createdAt: str,
  }),
  [COLLECTIONS.CANCELLATIONS]: schema(['id', 'listingId', 'userId', 'cancelledAt'], {
    id: num,
    listingId: num,
    userId: num,
    reason: str,
    cancelledAt: str,
  }),
  [COLLECTIONS.VIEWS]: schema(['listingId', 'viewedAt'], {
    listingId: num,
    userId: nullableNum,
    viewedAt: str,
  }),
  [COLLECTIONS.COUNTERS]: schema(['_id', 'seq'], { _id: str, seq: num }),
});

/* ----------------------------------------------------------------- helpers */

/**
 * Creates all indexes defined in {@link COLLECTION_INDEXES}. Idempotent.
 * Works with both a real MongoDB `Db` and the in-memory `MemoryDb`.
 * @param {import('mongodb').Db | import('../db/memoryStore.js').MemoryDb} db
 * @returns {Promise<number>} Number of index definitions applied.
 */
export async function ensureIndexes(db) {
  let applied = 0;
  for (const [name, indexes] of Object.entries(COLLECTION_INDEXES)) {
    for (const { keys, options } of indexes) {
      // eslint-disable-next-line no-await-in-loop
      await db.collection(name).createIndex(keys, options || {});
      applied += 1;
    }
  }
  return applied;
}

/**
 * Creates the collections with `$jsonSchema` validators, or updates the
 * validator on existing ones (`collMod`). MongoDB only - errors such as missing
 * privileges on a shared Atlas cluster are logged and do not stop the server.
 * @param {import('mongodb').Db} db
 * @param {'warn'|'error'} [validationAction='warn']
 * @returns {Promise<void>}
 */
export async function ensureSchemas(db, validationAction = 'warn') {
  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name));
  for (const [name, validator] of Object.entries(COLLECTION_SCHEMAS)) {
    try {
      if (existing.has(name)) {
        // eslint-disable-next-line no-await-in-loop
        await db.command({ collMod: name, validator, validationLevel: 'moderate', validationAction });
      } else {
        // eslint-disable-next-line no-await-in-loop
        await db.createCollection(name, { validator, validationLevel: 'moderate', validationAction });
      }
    } catch (error) {
      console.warn(`[db] could not apply schema validator to "${name}": ${error.message}`);
    }
  }
}
