/**
 * @file `npm run verify:phase1` - end-to-end verification of the data layer:
 * connection + auto-seed, seed integrity (entity validation & referential checks),
 * repository CRUD, counters, unique indexes, overlap queries and cascade helpers.
 *
 * Uses the in-memory DB by default; pass `--mongo` to run against MONGODB_URI.
 * (In MongoDB mode the temporary records are cleaned up, but sequences advance.)
 */
import assert from 'node:assert/strict';
import { closeDb, connectDb, getDbMode } from '../src/db/connection.js';
import { COLLECTIONS } from '../src/models/collections.js';
import { validateEntity, pickEntityFields } from '../src/models/entities.js';
import { verifyPassword } from '../src/utils/password.js';
import { DEMO_USERS } from '../src/seed/seedData.js';
import * as apartmentRepository from '../src/repositories/apartmentRepository.js';
import * as userRepository from '../src/repositories/userRepository.js';
import * as listingRepository from '../src/repositories/listingRepository.js';
import * as expenseRepository from '../src/repositories/expenseRepository.js';
import * as eventRepository from '../src/repositories/eventRepository.js';
import * as applicationRepository from '../src/repositories/applicationRepository.js';
import * as cancellationRepository from '../src/repositories/cancellationRepository.js';
import * as viewRepository from '../src/repositories/viewRepository.js';
import * as statsRepository from '../src/repositories/statsRepository.js';
import * as counterRepository from '../src/repositories/counterRepository.js';

let passed = 0;
/**
 * Runs a named check and prints the result.
 * @param {string} name
 * @param {() => Promise<void>|void} fn
 */
async function check(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

/** @param {string} iso @returns {string} YYYY-MM */
const monthKey = (iso) => iso.slice(0, 7);

async function main() {
  const useMongo = process.argv.includes('--mongo');
  const { mode } = await connectDb({ forceMemory: !useMongo });
  console.log(`\nDiraPlus Phase 1 verification (mode: ${mode})\n`);

  const [apartments, users, listings, applications, cancellations, views] = await Promise.all([
    apartmentRepository.findAll(),
    userRepository.findAll(),
    listingRepository.findAll(),
    applicationRepository.findAll(),
    cancellationRepository.findAll(),
    viewRepository.findAll(),
  ]);
  const expenses = await expenseRepository.findAll();
  const events = await eventRepository.findAll();

  console.log('Seed volume');
  await check('>= 4 apartments in כרמיאל, הוד השרון, תל אביב, חיפה', () => {
    assert.ok(apartments.length >= 4);
    for (const city of ['כרמיאל', 'הוד השרון', 'תל אביב', 'חיפה']) {
      assert.ok(apartments.some((a) => a.city === city), `missing city ${city}`);
    }
  });
  await check('>= 10 listings, >= 12 expenses, >= 10 events', () => {
    assert.ok(listings.length >= 10, `listings=${listings.length}`);
    assert.ok(expenses.length >= 12, `expenses=${expenses.length}`);
    assert.ok(events.length >= 10, `events=${events.length}`);
  });
  await check('applications, cancellations and views exist', () => {
    assert.ok(applications.length > 0 && cancellations.length > 0 && views.length > 0);
  });
  await check('no MongoDB _id leaks from repositories', () => {
    for (const doc of [...apartments, ...users, ...listings, ...expenses, ...events, ...applications, ...views]) {
      assert.equal(doc._id, undefined);
    }
  });

  console.log('Demo users');
  for (const demo of DEMO_USERS) {
    // eslint-disable-next-line no-await-in-loop
    await check(`${demo.username} / ${demo.password} has role "${demo.role}" and a hashed password`, async () => {
      const user = await userRepository.findByUsername(demo.username);
      assert.ok(user, 'user missing');
      assert.equal(user.role, demo.role);
      assert.notEqual(user.password, demo.password, 'password stored in plain text');
      assert.ok(verifyPassword(demo.password, user.password), 'password does not verify');
      assert.ok(!verifyPassword('wrong', user.password));
    });
  }
  await check('lead and roommate demo users share an apartment', async () => {
    const lead = await userRepository.findByUsername('lead');
    const roommate = await userRepository.findByUsername('roommate');
    assert.ok(lead.apartmentId && lead.apartmentId === roommate.apartmentId);
  });

  console.log('Entity validation of all seed documents');
  const groups = { apartment: apartments, user: users, listing: listings, expense: expenses, event: events, application: applications, cancellation: cancellations, view: views };
  for (const [entity, docs] of Object.entries(groups)) {
    // eslint-disable-next-line no-await-in-loop
    await check(`${docs.length} ${entity} documents are valid`, () => {
      for (const doc of docs) {
        const { valid, errors } = validateEntity(entity, pickEntityFields(entity, doc));
        assert.ok(valid, `${entity} ${doc.id ?? ''}: ${JSON.stringify(errors)}`);
      }
    });
  }

  console.log('Referential integrity');
  const aptIds = new Set(apartments.map((a) => a.id));
  const userById = new Map(users.map((u) => [u.id, u]));
  const listingIds = new Set(listings.map((l) => l.id));
  await check('listings belong to an apartment and are published by its lead', () => {
    for (const l of listings) {
      assert.ok(aptIds.has(l.apartmentId));
      const publisher = userById.get(l.publisherId);
      assert.ok(publisher && publisher.role === 'lead' && publisher.apartmentId === l.apartmentId, `listing ${l.id}`);
    }
  });
  await check('expense payer and split members live in the apartment', () => {
    for (const e of expenses) {
      for (const uid of [e.paidByUserId, ...e.splitBetweenUserIds]) {
        assert.equal(userById.get(uid)?.apartmentId, e.apartmentId, `expense ${e.id} user ${uid}`);
      }
    }
  });
  await check('events reference valid apartment members and listings', () => {
    for (const ev of events) {
      if (ev.assignedUserId !== null) assert.equal(userById.get(ev.assignedUserId)?.apartmentId, ev.apartmentId);
      if (ev.listingId !== null) {
        assert.equal(listings.find((l) => l.id === ev.listingId)?.apartmentId, ev.apartmentId, `event ${ev.id}`);
      }
    }
  });
  await check('applications/cancellations/views reference existing listings & users', () => {
    for (const a of [...applications, ...cancellations]) assert.ok(listingIds.has(a.listingId) && userById.has(a.userId));
    for (const v of views) assert.ok(listingIds.has(v.listingId) && (v.userId === null || userById.has(v.userId)));
  });
  await check('no duplicate applications (listingId, userId)', () => {
    const keys = applications.map((a) => `${a.listingId}:${a.userId}`);
    assert.equal(new Set(keys).size, keys.length);
  });
  await check('no overlapping events inside the same apartment', async () => {
    for (const ev of events) {
      // eslint-disable-next-line no-await-in-loop
      const overlaps = await eventRepository.findOverlapping(ev.apartmentId, ev.startsAt, ev.endTime, ev.id);
      assert.equal(overlaps.length, 0, `event ${ev.id} overlaps ${overlaps.map((o) => o.id)}`);
    }
  });

  console.log('Time distribution (last 6 months)');
  const months = new Set(
    Array.from({ length: 6 }, (_, i) => {
      const d = new Date();
      return monthKey(new Date(d.getFullYear(), d.getMonth() - i, 15).toISOString());
    }),
  );
  await check('views and expenses span all of the last 6 months', () => {
    for (const docs of [views.map((v) => v.viewedAt), expenses.map((e) => e.date)]) {
      const covered = new Set(docs.map(monthKey));
      for (const m of months) assert.ok(covered.has(m), `month ${m} missing`);
    }
  });
  await check('cancellations span >= 5 distinct months; upcoming events exist', () => {
    assert.ok(new Set(cancellations.map((c) => monthKey(c.cancelledAt))).size >= 5);
    assert.ok(events.filter((e) => e.startsAt > new Date().toISOString()).length >= 5);
  });

  console.log('Repository behaviour');
  const lead = await userRepository.findByUsername('LEAD');
  await check('username lookup is case-insensitive; search uses name/username', async () => {
    assert.equal(lead.username, 'lead');
    const found = await userRepository.findAll({ search: 'כהן' });
    assert.ok(found.some((u) => u.username === 'roommate'));
    assert.equal((await userRepository.findAll({ role: 'admin' })).length, 0, 'there is no system administrator account');
    assert.equal((await userRepository.findAll({ role: 'lead' })).length, 4, 'one lead per demo apartment');
  });

  const nextBefore = await counterRepository.getCurrentSequence(COLLECTIONS.LISTINGS);
  const tempListing = await listingRepository.create({
    apartmentId: lead.apartmentId, publisherId: lead.id, title: 'חדר בדיקה', city: 'כרמיאל', neighborhood: 'בדיקה',
    monthlyRent: 1000, moveInDate: '2030-01-01', roomType: 'חדר פרטי', amenities: ['מזגן'], status: 'open', contactPhone: '050-0000000',
  });
  await check('create() assigns the next counter id and createdAt', () => {
    assert.equal(tempListing.id, nextBefore + 1);
    assert.ok(tempListing.createdAt);
  });
  await check('update() ignores immutable fields and returns the new document', async () => {
    const updated = await listingRepository.update(tempListing.id, { monthlyRent: 1100, id: 999, createdAt: 'x' });
    assert.equal(updated.monthlyRent, 1100);
    assert.equal(updated.id, tempListing.id);
    assert.equal(updated.createdAt, tempListing.createdAt);
    assert.equal(updated._id, undefined);
  });

  const roommate = await userRepository.findByUsername('roommate');
  const app = await applicationRepository.create({ listingId: tempListing.id, userId: roommate.id, message: 'בדיקה', status: 'registered' });
  await check('unique index rejects a duplicate application (E11000)', async () => {
    await assert.rejects(
      applicationRepository.create({ listingId: tempListing.id, userId: roommate.id, status: 'registered' }),
      (error) => error.code === 11000,
    );
    assert.equal((await applicationRepository.findByListingAndUser(tempListing.id, roommate.id)).id, app.id);
  });

  const startsAt = '2030-01-01T10:00:00.000Z';
  const endTime = '2030-01-01T11:00:00.000Z';
  const ev = await eventRepository.create({
    apartmentId: lead.apartmentId, listingId: tempListing.id, title: 'ביקור בדיקה', type: 'ביקור שוכר', assignedUserId: lead.id, startsAt, endTime,
  });
  await check('findOverlapping() detects overlaps and allows back-to-back slots', async () => {
    assert.equal((await eventRepository.findOverlapping(lead.apartmentId, '2030-01-01T10:30:00.000Z', '2030-01-01T11:30:00.000Z')).length, 1);
    assert.equal((await eventRepository.findOverlapping(lead.apartmentId, endTime, '2030-01-01T12:00:00.000Z')).length, 0);
    assert.equal((await eventRepository.findOverlapping(lead.apartmentId, startsAt, endTime, ev.id)).length, 0);
    assert.equal((await eventRepository.findOverlapping(lead.apartmentId + 1, startsAt, endTime)).length, 0);
  });

  await viewRepository.create({ listingId: tempListing.id, userId: null });
  await cancellationRepository.create({ listingId: tempListing.id, userId: roommate.id, reason: 'בדיקה' });
  await check('cascade helpers remove all related documents of a listing', async () => {
    assert.equal(await viewRepository.countByListing(tempListing.id), 1);
    assert.equal(await eventRepository.removeByListingId(tempListing.id), 1);
    assert.equal(await applicationRepository.removeByListingId(tempListing.id), 1);
    assert.equal(await cancellationRepository.removeByListingId(tempListing.id), 1);
    assert.equal(await viewRepository.removeByListingId(tempListing.id), 1);
    assert.equal(await listingRepository.remove(tempListing.id), true);
    assert.equal(await listingRepository.findById(tempListing.id), null);
  });

  await check('statsRepository returns counts and projections', async () => {
    const counts = await statsRepository.getCollectionCounts();
    assert.equal(counts.listings, listings.length);
    assert.equal(counts.views, views.length);
    assert.ok(counts.openListings > 0 && counts.activeApplications > 0);
    const since = new Date(Date.now() - 183 * 864e5).toISOString();
    assert.ok((await statsRepository.getTimestampsSince(COLLECTIONS.VIEWS, 'viewedAt', since)).length > 0);
    const exp = await statsRepository.getExpensesSince(since);
    assert.ok(exp.length >= 12 && exp.every((e) => e.amount && e.category && e._id === undefined));
  });

  console.log(`\n✅ ${passed} checks passed (mode: ${getDbMode()})\n`);
  await closeDb();
}

main().catch(async (error) => {
  console.error('\n❌ Verification failed:', error);
  await closeDb();
  process.exit(1);
});
