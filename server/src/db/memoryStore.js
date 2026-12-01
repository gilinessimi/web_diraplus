/**
 * @file In-memory database that implements the subset of the official MongoDB
 * driver API used by the DiraPlus repositories (find/sort/limit/toArray, findOne,
 * insertOne/Many, updateOne/Many, findOneAndUpdate with upsert, deleteOne/Many,
 * countDocuments, createIndex with unique enforcement).
 *
 * It lets the application run out-of-the-box without MongoDB Atlas, while the
 * repositories keep using the exact same code path as with a real database.
 */
import { randomBytes } from 'node:crypto';

/* ------------------------------------------------------------------ helpers */

/** @param {unknown} value @returns {boolean} */
const isPlainObject = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !(value instanceof RegExp);

/** @param {unknown} value @returns {boolean} True when every key is a `$operator`. */
const isOperatorObject = (value) =>
  isPlainObject(value) &&
  Object.keys(value).length > 0 &&
  Object.keys(value).every((key) => key.startsWith('$'));

/** @param {unknown} value @returns {unknown} Comparable primitive (Dates become epoch ms). */
const normalize = (value) => (value instanceof Date ? value.getTime() : value);

/**
 * Generates a 24-hex-character id that mimics a MongoDB ObjectId string.
 * @returns {string}
 */
function generateObjectId() {
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  return time + randomBytes(8).toString('hex');
}

/**
 * Deep-equality check suitable for query values.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
function valuesEqual(a, b) {
  const left = normalize(a);
  const right = normalize(b);
  if ((isPlainObject(left) && isPlainObject(right)) || (Array.isArray(left) && Array.isArray(right))) {
    return JSON.stringify(left) === JSON.stringify(right);
  }
  return left === right;
}

/**
 * Ordering comparison (nulls first, like MongoDB ascending sort).
 * @param {unknown} a
 * @param {unknown} b
 * @returns {number} Negative, zero or positive.
 */
function compareValues(a, b) {
  const left = normalize(a);
  const right = normalize(b);
  if (left == null && right == null) return 0;
  if (left == null) return -1;
  if (right == null) return 1;
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

/**
 * Reads a (possibly dotted) path from a document.
 * @param {object} doc
 * @param {string} path - e.g. "address.city"
 * @returns {unknown}
 */
function getPath(doc, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), doc);
}

/**
 * Writes a (possibly dotted) path on a document, creating intermediate objects.
 * @param {object} doc
 * @param {string} path
 * @param {unknown} value
 */
function setPath(doc, path, value) {
  const keys = path.split('.');
  let target = doc;
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (!isPlainObject(target[keys[i]])) target[keys[i]] = {};
    target = target[keys[i]];
  }
  target[keys[keys.length - 1]] = value;
}

/**
 * Removes a (possibly dotted) path from a document.
 * @param {object} doc
 * @param {string} path
 */
function unsetPath(doc, path) {
  const keys = path.split('.');
  const parent = keys.slice(0, -1).reduce((acc, key) => (acc == null ? undefined : acc[key]), doc);
  if (parent && typeof parent === 'object') delete parent[keys[keys.length - 1]];
}

/**
 * Tests a regular expression against a scalar or array field value.
 * @param {unknown} value
 * @param {RegExp} regex
 * @returns {boolean}
 */
function testRegex(value, regex) {
  if (Array.isArray(value)) return value.some((item) => testRegex(item, regex));
  return typeof value === 'string' && regex.test(value);
}

/* ------------------------------------------------------------ query engine */

/**
 * Evaluates a single field condition (either a literal or an operator object).
 * @param {unknown} value - Field value from the document.
 * @param {unknown} condition - Literal, RegExp, or `{ $op: arg }` object.
 * @returns {boolean}
 */
function matchCondition(value, condition) {
  if (!isOperatorObject(condition)) {
    if (condition instanceof RegExp) return testRegex(value, condition);
    if (condition === null) return value === null || value === undefined;
    if (Array.isArray(value) && !Array.isArray(condition)) {
      return value.some((item) => valuesEqual(item, condition));
    }
    return valuesEqual(value, condition);
  }

  return Object.entries(condition).every(([operator, arg]) => {
    switch (operator) {
      case '$eq':
        return matchCondition(value, arg);
      case '$ne':
        return !matchCondition(value, arg);
      case '$in':
        return arg.some((candidate) => matchCondition(value, candidate));
      case '$nin':
        return !arg.some((candidate) => matchCondition(value, candidate));
      case '$gt':
        return value != null && compareValues(value, arg) > 0;
      case '$gte':
        return value != null && compareValues(value, arg) >= 0;
      case '$lt':
        return value != null && compareValues(value, arg) < 0;
      case '$lte':
        return value != null && compareValues(value, arg) <= 0;
      case '$exists':
        return arg ? value !== undefined : value === undefined;
      case '$regex': {
        const regex = arg instanceof RegExp ? arg : new RegExp(arg, condition.$options || '');
        return testRegex(value, regex);
      }
      case '$options':
        return true;
      case '$size':
        return Array.isArray(value) && value.length === arg;
      case '$all':
        return Array.isArray(value) && arg.every((item) => value.some((v) => valuesEqual(v, item)));
      case '$not':
        return !matchCondition(value, arg);
      default:
        throw new Error(`MemoryStore: unsupported query operator "${operator}"`);
    }
  });
}

/**
 * Returns true when a document satisfies a MongoDB-style filter.
 * Supports `$or`, `$and`, `$nor` and field-level operators.
 * @param {object} doc
 * @param {object} [filter={}]
 * @returns {boolean}
 */
export function matchesFilter(doc, filter = {}) {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === '$or') return condition.some((sub) => matchesFilter(doc, sub));
    if (key === '$and') return condition.every((sub) => matchesFilter(doc, sub));
    if (key === '$nor') return !condition.some((sub) => matchesFilter(doc, sub));
    return matchCondition(getPath(doc, key), condition);
  });
}

/**
 * Applies a MongoDB update document (`$set`, `$unset`, `$inc`, `$push`,
 * `$addToSet`, `$pull`, `$setOnInsert`) to a document in place.
 * @param {object} doc
 * @param {object} update
 * @param {{ isInsert?: boolean }} [options]
 */
function applyUpdate(doc, update, { isInsert = false } = {}) {
  const operators = Object.keys(update);
  if (!operators.length || !operators.every((key) => key.startsWith('$'))) {
    throw new Error('MemoryStore: update document must only contain update operators');
  }

  for (const [operator, fields] of Object.entries(update)) {
    for (const [path, arg] of Object.entries(fields)) {
      switch (operator) {
        case '$set':
          setPath(doc, path, structuredClone(arg));
          break;
        case '$setOnInsert':
          if (isInsert) setPath(doc, path, structuredClone(arg));
          break;
        case '$unset':
          unsetPath(doc, path);
          break;
        case '$inc':
          setPath(doc, path, (Number(getPath(doc, path)) || 0) + arg);
          break;
        case '$push': {
          const current = Array.isArray(getPath(doc, path)) ? getPath(doc, path) : [];
          const items = isPlainObject(arg) && Array.isArray(arg.$each) ? arg.$each : [arg];
          setPath(doc, path, [...current, ...structuredClone(items)]);
          break;
        }
        case '$addToSet': {
          const current = Array.isArray(getPath(doc, path)) ? [...getPath(doc, path)] : [];
          const items = isPlainObject(arg) && Array.isArray(arg.$each) ? arg.$each : [arg];
          items.forEach((item) => {
            if (!current.some((existing) => valuesEqual(existing, item))) current.push(structuredClone(item));
          });
          setPath(doc, path, current);
          break;
        }
        case '$pull': {
          const current = getPath(doc, path);
          if (Array.isArray(current)) {
            setPath(doc, path, current.filter((item) => !matchCondition(item, arg)));
          }
          break;
        }
        default:
          throw new Error(`MemoryStore: unsupported update operator "${operator}"`);
      }
    }
  }
}

/**
 * Sorts documents according to a MongoDB sort specification.
 * @param {object[]} docs
 * @param {Record<string, 1|-1>} [sortSpec]
 * @returns {object[]} The same array, sorted.
 */
function sortDocuments(docs, sortSpec) {
  if (!sortSpec) return docs;
  const entries = Object.entries(sortSpec);
  return docs.sort((a, b) => {
    for (const [path, direction] of entries) {
      const result = compareValues(getPath(a, path), getPath(b, path));
      if (result !== 0) return direction < 0 ? -result : result;
    }
    return 0;
  });
}

/**
 * Applies an inclusion or exclusion projection to a document copy.
 * @param {object} doc
 * @param {Record<string, 0|1|boolean>} [projection]
 * @returns {object}
 */
function projectDocument(doc, projection) {
  if (!projection || !Object.keys(projection).length) return doc;
  const entries = Object.entries(projection);
  const isInclusion = entries.some(([key, flag]) => key !== '_id' && Boolean(flag));

  if (!isInclusion) {
    const result = { ...doc };
    entries.forEach(([key, flag]) => {
      if (!flag) delete result[key];
    });
    return result;
  }

  const result = {};
  if (projection._id !== 0 && projection._id !== false && doc._id !== undefined) result._id = doc._id;
  entries.forEach(([key, flag]) => {
    if (key !== '_id' && flag) {
      const value = getPath(doc, key);
      if (value !== undefined) setPath(result, key, value);
    }
  });
  return result;
}

/**
 * Builds a MongoDB-like duplicate key error (code 11000).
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
 * Lazy cursor returned by {@link MemoryCollection#find}.
 */
class MemoryCursor {
  /**
   * @param {MemoryCollection} collection
   * @param {object} filter
   * @param {{ sort?: object, limit?: number, skip?: number, projection?: object }} options
   */
  constructor(collection, filter, options = {}) {
    this._collection = collection;
    this._filter = filter;
    this._sort = options.sort;
    this._limit = options.limit;
    this._skip = options.skip;
    this._projection = options.projection;
  }

  /** @param {object} spec @returns {MemoryCursor} */
  sort(spec) {
    this._sort = spec;
    return this;
  }

  /** @param {number} count @returns {MemoryCursor} */
  limit(count) {
    this._limit = count;
    return this;
  }

  /** @param {number} count @returns {MemoryCursor} */
  skip(count) {
    this._skip = count;
    return this;
  }

  /** @param {object} projection @returns {MemoryCursor} */
  project(projection) {
    this._projection = projection;
    return this;
  }

  /**
   * Executes the query.
   * @returns {Promise<object[]>} Deep copies of the matching documents.
   */
  async toArray() {
    let docs = this._collection._docs.filter((doc) => matchesFilter(doc, this._filter));
    docs = sortDocuments(docs, this._sort);
    if (this._skip) docs = docs.slice(this._skip);
    if (this._limit) docs = docs.slice(0, this._limit);
    return docs.map((doc) => projectDocument(structuredClone(doc), this._projection));
  }
}

/**
 * In-memory equivalent of a MongoDB `Collection`.
 */
export class MemoryCollection {
  /** @param {string} name */
  constructor(name) {
    this.collectionName = name;
    /** @type {object[]} */
    this._docs = [];
    /** @type {string[][]} */
    this._uniqueIndexes = [];
  }

  /**
   * @param {object} [filter={}]
   * @param {{ sort?: object, limit?: number, skip?: number, projection?: object }} [options]
   * @returns {MemoryCursor}
   */
  find(filter = {}, options = {}) {
    return new MemoryCursor(this, filter, options);
  }

  /**
   * @param {object} [filter={}]
   * @param {{ sort?: object, projection?: object }} [options]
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
      // eslint-disable-next-line no-await-in-loop
      await this.insertOne(doc);
    }
    return { acknowledged: true, insertedCount: docs.length };
  }

  /**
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
    this._replaceAt(index, update);
    return { acknowledged: true, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 };
  }

  /**
   * @param {object} filter
   * @param {object} update
   */
  async updateMany(filter, update) {
    let modifiedCount = 0;
    this._docs.forEach((doc, index) => {
      if (matchesFilter(doc, filter)) {
        this._replaceAt(index, update);
        modifiedCount += 1;
      }
    });
    return { acknowledged: true, matchedCount: modifiedCount, modifiedCount };
  }

  /**
   * Mirrors driver v6 semantics: resolves to the document itself (or null).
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
    this._replaceAt(index, update);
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
   * Registers an index. Only `unique` indexes have runtime effect in memory.
   * @param {Record<string, 1|-1>} keys
   * @param {{ unique?: boolean, name?: string }} [options]
   * @returns {Promise<string>} Index name.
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
   * Applies an update to the document at `index`, enforcing unique indexes.
   * @param {number} index
   * @param {object} update
   */
  _replaceAt(index, update) {
    const original = this._docs[index];
    const updated = structuredClone(original);
    applyUpdate(updated, update);
    this._assertUnique(updated, original);
    this._docs[index] = updated;
  }

  /**
   * Builds the document inserted by an upsert: equality fields from the filter + update.
   * @param {object} filter
   * @param {object} update
   * @returns {object}
   */
  _buildUpsert(filter, update) {
    const base = {};
    Object.entries(filter).forEach(([key, value]) => {
      if (!key.startsWith('$') && !isOperatorObject(value)) setPath(base, key, structuredClone(value));
    });
    applyUpdate(base, update, { isInsert: true });
    return base;
  }

  /**
   * Throws a duplicate-key error if `doc` violates a unique index.
   * @param {object} doc
   * @param {object} [ignore] - The document being replaced (excluded from the check).
   */
  _assertUnique(doc, ignore) {
    const idClash = this._docs.some((existing) => existing !== ignore && valuesEqual(existing._id, doc._id));
    if (idClash) throw duplicateKeyError(this.collectionName, ['_id']);

    for (const fields of this._uniqueIndexes) {
      const values = fields.map((field) => getPath(doc, field));
      if (values.some((value) => value === undefined)) continue;
      const clash = this._docs.some(
        (existing) =>
          existing !== ignore && fields.every((field, i) => valuesEqual(getPath(existing, field), values[i])),
      );
      if (clash) throw duplicateKeyError(this.collectionName, fields);
    }
  }
}

/**
 * In-memory equivalent of a MongoDB `Db`.
 */
export class MemoryDb {
  /** @param {string} name */
  constructor(name) {
    this.databaseName = name;
    /** @type {Map<string, MemoryCollection>} */
    this._collections = new Map();
  }

  /**
   * Returns (and lazily creates) a collection.
   * @param {string} name
   * @returns {MemoryCollection}
   */
  collection(name) {
    if (!this._collections.has(name)) this._collections.set(name, new MemoryCollection(name));
    return this._collections.get(name);
  }
}
