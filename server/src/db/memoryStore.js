/**
 * @file A small in-memory database that copies the part of the MongoDB driver
 * that our repositories use: find (with sort), findOne, insertOne/Many,
 * updateOne/Many, findOneAndUpdate (with upsert), deleteOne/Many,
 * countDocuments and createIndex (unique indexes are enforced).
 *
 * It lets the app run without MongoDB Atlas, while the repositories keep
 * using exactly the same code as with a real database.
 *
 * Supported query operators: $in, $ne, $gt, $gte, $lt, $lte, $or and RegExp values.
 * Supported update operators: $set and $inc.
 */
import { randomBytes } from 'node:crypto';

/* ------------------------------------------------------------------ helpers */

/**
 * True when the value is an object like `{ $gte: 5 }` (every key starts with "$").
 * @param {unknown} value
 * @returns {boolean}
 */
function isOperatorObject(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value) || value instanceof RegExp) return false;
  const keys = Object.keys(value);
  return keys.length > 0 && keys.every((key) => key.startsWith('$'));
}

/**
 * Creates a 24-character hex id that looks like a MongoDB ObjectId.
 * @returns {string}
 */
function generateObjectId() {
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return time + randomBytes(8).toString('hex');
}

/**
 * Compares two values for sorting. Empty values (null / undefined) come first,
 * like an ascending sort in MongoDB.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {number} Negative, zero or positive.
 */
function compareValues(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/* ------------------------------------------------------------ query engine */

/**
 * Checks one field value against a condition: a plain value, a RegExp,
 * or an operator object such as `{ $gte: '2025-01-01' }`.
 * @param {unknown} value - The field value in the document.
 * @param {unknown} condition
 * @returns {boolean}
 */
function matchCondition(value, condition) {
  if (condition instanceof RegExp) return typeof value === 'string' && condition.test(value);
  if (condition === null) return value === null || value === undefined;
  if (!isOperatorObject(condition)) return value === condition;

  return Object.entries(condition).every(([operator, arg]) => {
    switch (operator) {
      case '$ne':
        return !matchCondition(value, arg);
      case '$in':
        return arg.some((candidate) => matchCondition(value, candidate));
      case '$gt':
        return value != null && compareValues(value, arg) > 0;
      case '$gte':
        return value != null && compareValues(value, arg) >= 0;
      case '$lt':
        return value != null && compareValues(value, arg) < 0;
      case '$lte':
        return value != null && compareValues(value, arg) <= 0;
      default:
        throw new Error(`MemoryStore: unsupported query operator "${operator}"`);
    }
  });
}

/**
 * Returns true when a document matches a MongoDB-style filter.
 * @param {object} doc
 * @param {object} [filter={}]
 * @returns {boolean}
 */
function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') return condition.some((sub) => matchesFilter(doc, sub));
    return matchCondition(doc[key], condition);
  });
}

/**
 * Applies an update document (`$set` or `$inc`) to a document, in place.
 * @param {object} doc
 * @param {object} update - e.g. `{ $set: { status: 'filled' } }`.
 */
function applyUpdate(doc, update) {
  for (const [operator, fields] of Object.entries(update)) {
    for (const [field, value] of Object.entries(fields)) {
      if (operator === '$set') {
        doc[field] = structuredClone(value);
      } else if (operator === '$inc') {
        doc[field] = (Number(doc[field]) || 0) + value;
      } else {
        throw new Error(`MemoryStore: unsupported update operator "${operator}"`);
      }
    }
  }
}

/**
 * Sorts documents by a MongoDB sort object such as `{ createdAt: -1, id: -1 }`.
 * @param {object[]} docs
 * @param {Record<string, 1|-1>} [sortSpec]
 * @returns {object[]} The same array, sorted.
 */
function sortDocuments(docs, sortSpec) {
  if (!sortSpec) return docs;
  const entries = Object.entries(sortSpec);
  return docs.sort((a, b) => {
    for (const [field, direction] of entries) {
      const result = compareValues(a[field], b[field]);
      if (result !== 0) return direction < 0 ? -result : result;
    }
    return 0;
  });
}

/**
 * Applies a projection to a document copy.
 * Exclusion: `{ _id: 0 }` removes fields. Inclusion: `{ _id: 0, title: 1 }` keeps only those fields.
 * @param {object} doc
 * @param {Record<string, 0|1>} [projection]
 * @returns {object}
 */
function projectDocument(doc, projection) {
  if (!projection) return doc;
  const entries = Object.entries(projection);
  const isInclusion = entries.some(([key, flag]) => key !== '_id' && flag);

  if (!isInclusion) {
    const result = { ...doc };
    for (const [key, flag] of entries) {
      if (!flag) delete result[key];
    }
    return result;
  }

  const result = {};
  if (projection._id !== 0 && doc._id !== undefined) result._id = doc._id;
  for (const [key, flag] of entries) {
    if (key !== '_id' && flag && doc[key] !== undefined) result[key] = doc[key];
  }
  return result;
}

/**
 * Builds an error like MongoDB's duplicate key error (code 11000).
 * @param {string} collectionName
 * @param {string[]} fields
 * @returns {Error & { code: number, keyPattern: object }}
 */
function duplicateKeyError(collectionName, fields) {
  const error = new Error(`E11000 duplicate key error collection: ${collectionName} index: ${fields.join('_')}`);
  error.name = 'MongoServerError';
  error.code = 11000;
  error.keyPattern = Object.fromEntries(fields.map((field) => [field, 1]));
  return error;
}

/* ------------------------------------------------------------------ classes */

/**
 * The result of `find()`. The query runs only when `toArray()` is called.
 */
class MemoryCursor {
  /**
   * @param {MemoryCollection} collection
   * @param {object} filter
   * @param {{ sort?: object, limit?: number, projection?: object }} options
   */
  constructor(collection, filter, options = {}) {
    this._collection = collection;
    this._filter = filter;
    this._sort = options.sort;
    this._limit = options.limit;
    this._projection = options.projection;
  }

  /** @param {object} spec @returns {MemoryCursor} */
  sort(spec) {
    this._sort = spec;
    return this;
  }

  /**
   * Runs the query.
   * @returns {Promise<object[]>} Copies of the matching documents.
   */
  async toArray() {
    let docs = this._collection._docs.filter((doc) => matchesFilter(doc, this._filter));
    docs = sortDocuments(docs, this._sort);
    if (this._limit) docs = docs.slice(0, this._limit);
    return docs.map((doc) => projectDocument(structuredClone(doc), this._projection));
  }
}

/**
 * In-memory version of a MongoDB `Collection`.
 */
export class MemoryCollection {
  /** @param {string} name */
  constructor(name) {
    this.collectionName = name;
    /** @type {object[]} */
    this._docs = [];
    /** @type {string[][]} Field lists of the unique indexes. */
    this._uniqueIndexes = [];
  }

  /**
   * @param {object} [filter={}]
   * @param {{ sort?: object, limit?: number, projection?: object }} [options]
   * @returns {MemoryCursor}
   */
  find(filter = {}, options = {}) {
    return new MemoryCursor(this, filter, options);
  }

  /**
   * @param {object} [filter={}]
   * @param {{ projection?: object }} [options]
   * @returns {Promise<object|null>}
   */
  async findOne(filter = {}, options = {}) {
    const [doc] = await this.find(filter, { ...options, limit: 1 }).toArray();
    return doc ?? null;
  }

  /**
   * @param {object} doc
   * @returns {Promise<{ acknowledged: boolean, insertedId: unknown }>}
   */
  async insertOne(doc) {
    const copy = structuredClone(doc);
    if (copy._id === undefined) copy._id = generateObjectId();
    this._assertUnique(copy);
    this._docs.push(copy);
    doc._id = copy._id;
    return { acknowledged: true, insertedId: copy._id };
  }

  /**
   * @param {object[]} docs
   * @returns {Promise<{ acknowledged: boolean, insertedCount: number }>}
   */
  async insertMany(docs) {
    for (const doc of docs) {
      await this.insertOne(doc);
    }
    return { acknowledged: true, insertedCount: docs.length };
  }

  /**
   * Updates the first matching document. With `upsert: true` a new document is
   * inserted when nothing matches.
   * @param {object} filter
   * @param {object} update
   * @param {{ upsert?: boolean }} [options]
   */
  async updateOne(filter, update, options = {}) {
    const index = this._docs.findIndex((doc) => matchesFilter(doc, filter));
    if (index === -1) {
      if (!options.upsert) return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 0 };
      const created = this._buildUpsert(filter, update);
      await this.insertOne(created);
      return { acknowledged: true, matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: created._id };
    }
    this._updateAt(index, update);
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
  }

  /**
   * @param {object} filter
   * @param {object} update
   */
  async updateMany(filter, update) {
    let modifiedCount = 0;
    for (let index = 0; index < this._docs.length; index += 1) {
      if (matchesFilter(this._docs[index], filter)) {
        this._updateAt(index, update);
        modifiedCount += 1;
      }
    }
    return { acknowledged: true, matchedCount: modifiedCount, modifiedCount };
  }

  /**
   * Updates one document and returns it, like driver v6 does
   * (the document itself, or null when nothing matched).
   * @param {object} filter
   * @param {object} update
   * @param {{ upsert?: boolean, returnDocument?: 'before'|'after', projection?: object }} [options]
   * @returns {Promise<object|null>}
   */
  async findOneAndUpdate(filter, update, options = {}) {
    const returnAfter = options.returnDocument === 'after';
    const index = this._docs.findIndex((doc) => matchesFilter(doc, filter));

    if (index === -1) {
      if (!options.upsert) return null;
      const created = this._buildUpsert(filter, update);
      await this.insertOne(created);
      return returnAfter ? projectDocument(structuredClone(created), options.projection) : null;
    }

    const before = structuredClone(this._docs[index]);
    this._updateAt(index, update);
    const result = returnAfter ? structuredClone(this._docs[index]) : before;
    return projectDocument(result, options.projection);
  }

  /** @param {object} filter @returns {Promise<{ deletedCount: number }>} */
  async deleteOne(filter) {
    const index = this._docs.findIndex((doc) => matchesFilter(doc, filter));
    if (index === -1) return { acknowledged: true, deletedCount: 0 };
    this._docs.splice(index, 1);
    return { acknowledged: true, deletedCount: 1 };
  }

  /** @param {object} [filter={}] @returns {Promise<{ deletedCount: number }>} */
  async deleteMany(filter = {}) {
    const before = this._docs.length;
    this._docs = this._docs.filter((doc) => !matchesFilter(doc, filter));
    return { acknowledged: true, deletedCount: before - this._docs.length };
  }

  /** @param {object} [filter={}] @returns {Promise<number>} */
  async countDocuments(filter = {}) {
    return this._docs.filter((doc) => matchesFilter(doc, filter)).length;
  }

  /**
   * Registers an index. In memory only unique indexes matter (they are enforced).
   * @param {Record<string, 1|-1>} keys
   * @param {{ unique?: boolean, name?: string }} [options]
   * @returns {Promise<string>} The index name.
   */
  async createIndex(keys, options = {}) {
    const fields = Object.keys(keys);
    if (options.unique && !this._uniqueIndexes.some((idx) => idx.join() === fields.join())) {
      this._uniqueIndexes.push(fields);
    }
    return options.name || fields.map((field) => `${field}_${keys[field]}`).join('_');
  }

  /* -------------------------------------------------------------- private */

  /**
   * Updates the document at `index` (checking unique indexes first).
   * @param {number} index
   * @param {object} update
   */
  _updateAt(index, update) {
    const original = this._docs[index];
    const updated = structuredClone(original);
    applyUpdate(updated, update);
    this._assertUnique(updated, original);
    this._docs[index] = updated;
  }

  /**
   * Builds the document that an upsert inserts: the plain fields of the filter
   * plus the update. Example: `{ _id: 'users' }` + `{ $inc: { seq: 1 } }` -> `{ _id: 'users', seq: 1 }`.
   * @param {object} filter
   * @param {object} update
   * @returns {object}
   */
  _buildUpsert(filter, update) {
    const base = {};
    for (const [key, value] of Object.entries(filter)) {
      if (!key.startsWith('$') && !isOperatorObject(value)) base[key] = structuredClone(value);
    }
    applyUpdate(base, update);
    return base;
  }

  /**
   * Throws a duplicate key error if `doc` breaks a unique index.
   * @param {object} doc
   * @param {object} [ignore] - The document being replaced (not compared with itself).
   */
  _assertUnique(doc, ignore) {
    const idClash = this._docs.some((existing) => existing !== ignore && existing._id === doc._id);
    if (idClash) throw duplicateKeyError(this.collectionName, ['_id']);

    for (const fields of this._uniqueIndexes) {
      if (fields.some((field) => doc[field] === undefined)) continue;
      const clash = this._docs.some(
        (existing) => existing !== ignore && fields.every((field) => existing[field] === doc[field]),
      );
      if (clash) throw duplicateKeyError(this.collectionName, fields);
    }
  }
}

/**
 * In-memory version of a MongoDB `Db`.
 */
export class MemoryDb {
  /** @param {string} name */
  constructor(name) {
    this.databaseName = name;
    /** @type {Map<string, MemoryCollection>} */
    this._collections = new Map();
  }

  /**
   * Returns a collection, creating it the first time it is used.
   * @param {string} name
   * @returns {MemoryCollection}
   */
  collection(name) {
    if (!this._collections.has(name)) this._collections.set(name, new MemoryCollection(name));
    return this._collections.get(name);
  }
}
