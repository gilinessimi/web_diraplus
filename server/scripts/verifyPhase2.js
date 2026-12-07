/**
 * @file `npm run verify:phase2` - HTTP integration tests of the whole backend:
 * middleware -> routes -> controllers -> services -> repositories (in-memory DB).
 * Starts the Express app on a random port and exercises every endpoint group,
 * RBAC rules and business logic (debt simplification, conflict detection,
 * applications/cancellations, cascade delete, stats).
 */
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';

const { connectDb, closeDb } = await import('../src/db/connection.js');
const { createApp } = await import('../src/app.js');
const { splitAmount, calculateNetBalances, simplifyDebts } = await import('../src/services/expenseService.js');
const { signToken } = await import('../src/services/tokenService.js');
const { intervalsOverlap } = await import('../src/services/eventService.js');
const { env } = await import('../src/config/env.js');

await connectDb({ forceMemory: !process.argv.includes('--mongo') });
const server = createApp().listen(0);
await new Promise((resolve) => server.once('listening', resolve));
const BASE = `http://127.0.0.1:${server.address().port}/api`;

let passed = 0;
let section = '';
/** @param {string} name @param {() => Promise<void>|void} fn */
async function check(name, fn) {
  try {
    await fn();
  } catch (error) {
    error.message = `[${section}] ${name}: ${error.message}`;
    throw error;
  }
  passed += 1;
  console.log(`  ✓ ${name}`);
}
/** @param {string} name */
const group = (name) => {
  section = name;
  console.log(name);
};

/**
 * Minimal HTTP client.
 * @param {string} method
 * @param {string} path
 * @param {{ token?: string, body?: unknown, raw?: string }} [options]
 * @returns {Promise<{ status: number, body: any, text: string }>}
 */
async function api(method, path, { token, body, raw } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${BASE}${path}`, { method, headers, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null, text };
}
const login = async (username) => (await api('POST', '/auth/login', { body: { username, password: '1234' } })).body.data.token;
const hebrew = /[֐-׿]/;
const day = (offset, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

try {
  console.log(`\nDiraPlus Phase 2 verification - ${BASE}\n`);

  /* ------------------------------------------------------------ platform */
  group('Platform & middleware');
  await check('GET /api/health -> 200 with db mode', async () => {
    const { status, body } = await api('GET', '/health');
    assert.equal(status, 200);
    assert.ok(['memory', 'mongodb'].includes(body.data.db.mode));
  });
  await check('unknown route -> 404 JSON envelope', async () => {
    const { status, body } = await api('GET', '/nope');
    assert.equal(status, 404);
    assert.equal(body.ok, false);
    assert.equal(body.error.code, 'ROUTE_NOT_FOUND');
  });
  await check('malformed JSON -> 400 INVALID_JSON', async () => {
    const { status, body } = await api('POST', '/auth/login', { raw: '{bad' });
    assert.equal(status, 400);
    assert.equal(body.error.code, 'INVALID_JSON');
  });
  await check('invalid id param -> 400', async () => {
    assert.equal((await api('GET', '/listings/abc')).status, 400);
  });
  await check('helmet security headers are set; CORS still allows the client origin', async () => {
    const origin = env.clientOrigins[0];
    const response = await fetch(`${BASE}/health`, { headers: { Origin: origin } });
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('access-control-allow-origin'), origin === '*' ? '*' : origin);
  });

  /* ---------------------------------------------------------------- auth */
  group('Authentication & tokens');
  await check('wrong password -> 401 (Hebrew message)', async () => {
    const { status, body } = await api('POST', '/auth/login', { body: { username: 'lead', password: 'x' } });
    assert.equal(status, 401);
    assert.match(body.error.message, hebrew);
  });
  await check('there is no system administrator account', async () => {
    assert.equal((await api('POST', '/auth/login', { body: { username: 'admin', password: '1234' } })).status, 401);
  });
  const lead = await login('lead');
  const yonatan = await login('yonatan');
  const roni = await login('roni');
  const uri = await login('uri');
  const roommate = await login('roommate');
  const maya = await login('maya');
  const alon = await login('alon');
  const michal = await login('michal');
  await check('demo users log in; response has no password', async () => {
    const { body } = await api('POST', '/auth/login', { body: { username: 'Lead', password: '1234' } });
    assert.equal(body.data.user.role, 'lead');
    assert.equal(body.data.user.password, undefined);
    assert.ok(body.data.token && body.data.expiresAt);
  });
  await check('GET /auth/me works with token, 401 without', async () => {
    assert.equal((await api('GET', '/auth/me', { token: roommate })).body.data.username, 'roommate');
    assert.equal((await api('GET', '/auth/me')).status, 401);
  });
  await check('tampered and expired tokens are rejected', async () => {
    const tampered = `${roommate.slice(0, -3)}abc`;
    assert.equal((await api('GET', '/auth/me', { token: tampered })).status, 401);
    const { token: expired } = signToken({ id: 2, role: 'lead' }, { ttlHours: -1 });
    const res = await api('GET', '/auth/me', { token: expired });
    assert.equal(res.status, 401);
    assert.match(res.body.error.message, /פג תוקף/);
  });
  await check('forged role claim does not grant lead rights (role is re-read from DB)', async () => {
    const { token } = signToken({ id: 3, role: 'lead' });
    assert.equal((await api('POST', '/listings', { token, body: {} })).status, 403);
  });
  await check('optionalAuth: invalid token on public route degrades to guest', async () => {
    const { status, body } = await api('GET', '/bootstrap', { token: 'garbage' });
    assert.equal(status, 200);
    assert.equal(body.data.role, 'guest');
    assert.equal(body.data.sessionExpired, true);
  });

  /* ----------------------------------------------------------- bootstrap */
  group('Bootstrap (role-tailored state)');
  await check('guest: listings + public apartments, no private data', async () => {
    const { body, text } = await api('GET', '/bootstrap');
    const d = body.data;
    assert.equal(d.role, 'guest');
    assert.equal(d.listings.length, 10);
    assert.ok(d.apartments.every((a) => a.inviteCode === undefined && a.address === undefined));
    assert.deepEqual([d.expenses.length, d.events.length, d.members.length], [0, 0, 0]);
    assert.equal(d.users, undefined);
    assert.ok(d.meta.expenseCategories.length === 5 && d.publicStats.openListings > 0);
    assert.ok(!text.includes('scrypt$'));
  });
  await check('roommate: apartment, expenses, debts, events, own applications', async () => {
    const { body, text } = await api('GET', '/bootstrap', { token: roommate });
    const d = body.data;
    assert.equal(d.role, 'roommate');
    assert.equal(d.apartment.id, 1);
    assert.equal(d.apartment.inviteCode, undefined);
    assert.equal(d.members.length, 3);
    assert.ok(d.expenses.length >= 12 && d.debtBalances.settlements.length > 0);
    assert.ok(d.events.some((e) => e.scope === 'viewing'), 'applicant should see viewings of listings applied to');
    assert.equal(d.myApplications.length, 2);
    assert.ok(d.stats.monthly.length === 6 && d.stats.kpis.length === 6, 'roommates see the apartment dashboard');
    assert.ok(!text.includes('scrypt$'));
  });
  await check('lead: managed listings, applications to own listings, invite code', async () => {
    const d = (await api('GET', '/bootstrap', { token: lead })).body.data;
    assert.equal(d.apartment.inviteCode, 'KRM-4821');
    assert.ok(d.managedListings.length === 3 && d.managedListings.every((l) => l.apartmentId === 1 && l.canManage));
    assert.ok(d.applications.length >= 3 && d.applications.every((a) => a.listing.apartmentId === 1 || a.userId === 2));
    assert.ok(d.applications.every((a) => a.applicant.phone));
    assert.ok(d.members.length === 3 && d.members[0].isLead && d.members[0].id === 2, 'members listed, lead first');
  });

  /* ------------------------------------------------------ debt algorithm */
  group('Debt simplification algorithm');
  await check('splitAmount distributes remainders exactly (100 / 3)', () => {
    const shares = [...splitAmount(10000, [3, 1, 2]).values()];
    assert.equal(shares.reduce((a, b) => a + b, 0), 10000);
    assert.deepEqual(shares.sort(), [3333, 3333, 3334]);
  });
  await check('known scenario: A paid 90, B paid 30 (split A,B,C) -> C->A 40, B->A 10', () => {
    const balances = calculateNetBalances([
      { paidByUserId: 1, amount: 90, splitBetweenUserIds: [1, 2, 3] },
      { paidByUserId: 2, amount: 30, splitBetweenUserIds: [1, 2, 3] },
    ]);
    assert.deepEqual(simplifyDebts(balances), [
      { fromUserId: 3, toUserId: 1, amountCents: 4000 },
      { fromUserId: 2, toUserId: 1, amountCents: 1000 },
    ]);
  });
  await check('random property test: nets sum to 0, ≤ n-1 transfers, settlements zero all balances', () => {
    for (let run = 0; run < 200; run += 1) {
      const people = [1, 2, 3, 4, 5].slice(0, 2 + (run % 4));
      const expenses = Array.from({ length: 1 + (run % 7) }, (_, i) => ({
        paidByUserId: people[(run + i) % people.length],
        amount: Math.round(Math.random() * 100000) / 100 + 0.01,
        splitBetweenUserIds: people.filter((_, j) => (j + i + run) % 3 !== 0 || j === 0),
      }));
      const balances = calculateNetBalances(expenses, people);
      assert.equal([...balances.values()].reduce((s, b) => s + b.net, 0), 0);
      const tx = simplifyDebts(balances);
      assert.ok(tx.length <= people.length - 1);
      const after = new Map([...balances].map(([id, b]) => [id, b.net]));
      tx.forEach(({ fromUserId, toUserId, amountCents }) => {
        assert.ok(amountCents > 0);
        after.set(fromUserId, after.get(fromUserId) + amountCents);
        after.set(toUserId, after.get(toUserId) - amountCents);
      });
      assert.ok([...after.values()].every((v) => v === 0));
    }
  });
  await check('GET /expenses/balances returns consistent who-owes-whom report', async () => {
    const d = (await api('GET', '/expenses/balances', { token: roommate })).body.data;
    assert.equal(d.apartmentId, 1);
    assert.ok(Math.abs(d.balances.reduce((s, b) => s + b.net, 0)) < 0.001);
    assert.ok(d.settlements.length <= d.balances.length - 1);
    assert.ok(d.settlements.every((s) => s.fromUser && s.toUser && s.amount > 0));
  });

  /* ------------------------------------------------------------ expenses */
  group('Expenses (scope & permissions)');
  await check('guest -> 401; roommate other apartment -> 403; user without apartment -> 403', async () => {
    assert.equal((await api('GET', '/expenses')).status, 401);
    assert.equal((await api('GET', '/expenses?apartmentId=2', { token: roommate })).status, 403);
    assert.equal((await api('GET', '/expenses', { token: alon })).status, 403);
  });
  let createdExpenseId;
  await check('roommate adds expense: payer=self, split defaults to all members', async () => {
    const { status, body } = await api('POST', '/expenses', { token: roommate, body: { title: 'נייר טואלט', amount: '45.5', category: 'קניות' } });
    assert.equal(status, 201);
    assert.equal(body.data.paidByUserId, 3);
    assert.deepEqual(body.data.splitBetweenUserIds.sort(), [2, 3, 4]);
    assert.equal(body.data.amount, 45.5);
    createdExpenseId = body.data.id;
  });
  await check('validation: bad category/amount -> 400 with Hebrew details', async () => {
    const { status, body } = await api('POST', '/expenses', { token: roommate, body: { title: 'x', amount: -3, category: 'מזון' } });
    assert.equal(status, 400);
    assert.equal(body.error.code, 'VALIDATION_ERROR');
    assert.ok(body.error.details.length >= 2 && hebrew.test(body.error.details[0].message));
  });
  await check('roommate cannot record on behalf of others or split with outsiders', async () => {
    assert.equal((await api('POST', '/expenses', { token: roommate, body: { title: 'חשמל', amount: 10, paidByUserId: 4 } })).status, 403);
    assert.equal((await api('POST', '/expenses', { token: roommate, body: { title: 'חשמל', amount: 10, splitBetweenUserIds: [3, 5] } })).status, 400);
  });
  await check('edit permission: payer & lead yes, other roommate no', async () => {
    assert.equal((await api('PUT', `/expenses/${createdExpenseId}`, { token: maya, body: { amount: 50 } })).status, 403);
    assert.equal((await api('PUT', `/expenses/${createdExpenseId}`, { token: lead, body: { amount: 50 } })).body.data.amount, 50);
    assert.equal((await api('DELETE', `/expenses/${createdExpenseId}`, { token: roommate })).status, 200);
  });
  await check('POST /expenses/settle records a repayment that clears the debt', async () => {
    const before = (await api('GET', '/expenses/balances', { token: lead })).body.data;
    const debt = before.settlements[0];
    const tokens = { 2: lead, 3: roommate, 4: maya };
    const res = await api('POST', '/expenses/settle', { token: tokens[debt.fromUserId], body: { toUserId: debt.toUserId, amount: debt.amount } });
    assert.equal(res.status, 201);
    const after = (await api('GET', '/expenses/balances', { token: lead })).body.data;
    const netBefore = before.balances.find((b) => b.userId === debt.fromUserId).net;
    const netAfter = after.balances.find((b) => b.userId === debt.fromUserId).net;
    assert.ok(Math.abs(netAfter - (netBefore + debt.amount)) < 0.001);
  });

  /* -------------------------------------------------------------- events */
  group('Calendar & conflict detection');
  const slot = { startsAt: day(30, 10), endTime: day(30, 11) };
  await check('pure overlap helper uses half-open intervals', () => {
    assert.equal(intervalsOverlap(slot, { startsAt: day(30, 10, 30), endTime: day(30, 12) }), true);
    assert.equal(intervalsOverlap(slot, { startsAt: day(30, 11), endTime: day(30, 12) }), false);
  });
  let cleaningId;
  await check('roommate creates a chore (assigned to self)', async () => {
    const { status, body } = await api('POST', '/events', { token: roommate, body: { title: 'ניקיון מטבח', type: 'תורנות ניקיון', ...slot } });
    assert.equal(status, 201);
    assert.equal(body.data.assignedUserId, 3);
    cleaningId = body.data.id;
  });
  await check('overlapping hosting -> 409 with conflict details', async () => {
    const { status, body } = await api('POST', '/events', { token: maya, body: { title: 'מסיבה', type: 'אירוח', startsAt: day(30, 10, 30), endTime: day(30, 13) } });
    assert.equal(status, 409);
    assert.equal(body.error.details.conflicts[0].id, cleaningId);
    assert.match(body.error.message, /המשבצת תפוסה/);
  });
  await check('bill reminder does not occupy space; back-to-back slot allowed', async () => {
    assert.equal((await api('POST', '/events', { token: maya, body: { title: 'תשלום מים', type: 'תשלום חשבון', ...slot } })).status, 201);
    assert.equal((await api('POST', '/events', { token: maya, body: { title: 'אירוח חברים', type: 'אירוח', startsAt: slot.endTime, endTime: day(30, 12) } })).status, 201);
  });
  await check('availability endpoint reports conflicts', async () => {
    const q = new URLSearchParams({ startsAt: day(30, 10, 15), endTime: day(30, 10, 45), type: 'אירוח' });
    const d = (await api('GET', `/events/availability?${q}`, { token: roommate })).body.data;
    assert.equal(d.available, false);
    assert.equal(d.conflicts.length, 1);
  });
  await check('viewings: roommate -> 403, lead -> 201 (must be linked to own open listing)', async () => {
    const viewing = { title: 'ביקור', type: 'ביקור שוכר', listingId: 1, startsAt: day(31, 18), endTime: day(31, 18, 45) };
    assert.equal((await api('POST', '/events', { token: roommate, body: viewing })).status, 403);
    assert.equal((await api('POST', '/events', { token: lead, body: { ...viewing, listingId: 4 } })).status, 400);
    assert.equal((await api('POST', '/events', { token: lead, body: viewing })).status, 201);
  });
  await check('end before start -> 400; update into conflict -> 409', async () => {
    assert.equal((await api('POST', '/events', { token: roommate, body: { title: 'x1', type: 'אירוח', startsAt: day(32, 12), endTime: day(32, 11) } })).status, 400);
    const res = await api('PUT', `/events/${cleaningId}`, { token: roommate, body: { startsAt: day(30, 11, 30), endTime: day(30, 12, 30) } });
    assert.equal(res.status, 409);
  });
  await check('only assignee/lead may edit; lead can delete', async () => {
    assert.equal((await api('DELETE', `/events/${cleaningId}`, { token: maya })).status, 403);
    assert.equal((await api('DELETE', `/events/${cleaningId}`, { token: lead })).status, 200);
  });

  /* ------------------------------------------------------------ listings */
  group('Listings (ownership & cascade)');
  await check('roommate cannot create listings (403)', async () => {
    assert.equal((await api('POST', '/listings', { token: roommate, body: {} })).status, 403);
  });
  let newListingId;
  await check('lead creates listing: apartment forced to own, city/phone defaulted', async () => {
    const { status, body } = await api('POST', '/listings', {
      token: lead,
      body: { apartmentId: 2, title: 'חדר חדש לבדיקה', neighborhood: 'רמת רבין', monthlyRent: 1500, moveInDate: '2030-02-01', roomType: 'חדר פרטי', amenities: ['מזגן'] },
    });
    assert.equal(status, 201);
    assert.equal(body.data.apartmentId, 1);
    assert.equal(body.data.city, 'כרמיאל');
    assert.equal(body.data.contactPhone, '052-3456789');
    newListingId = body.data.id;
  });
  await check('lead cannot edit another apartment listing; that apartment lead can', async () => {
    assert.equal((await api('PUT', '/listings/4', { token: lead, body: { monthlyRent: 1 } })).status, 403);
    assert.equal((await api('PUT', '/listings/4', { token: yonatan, body: { monthlyRent: 2350 } })).body.data.monthlyRent, 2350);
  });
  await check('invalid amenity -> 400; unknown listing -> 404', async () => {
    assert.equal((await api('PUT', `/listings/${newListingId}`, { token: lead, body: { amenities: ['בריכה'] } })).status, 400);
    assert.equal((await api('GET', '/listings/9999')).status, 404);
  });

  /* -------------------------------------------------------- applications */
  group('Applications & cancellations');
  await check('alon registers for listing 4; duplicate -> 409', async () => {
    const { status, body } = await api('POST', '/applications', { token: alon, body: { listingId: 4, message: 'שלום!' } });
    assert.equal(status, 409, 'alon already has an application on listing 4 in the seed');
    assert.match(body.error.message, /כבר נרשמת/);
    const fresh = await api('POST', '/applications', { token: alon, body: { listingId: 5 } });
    assert.equal(fresh.status, 201);
    assert.equal(fresh.body.data.status, 'registered');
  });
  await check('cannot apply to own apartment, to a filled room, or as lead', async () => {
    assert.equal((await api('POST', '/applications', { token: roommate, body: { listingId: 1 } })).status, 409);
    assert.equal((await api('POST', '/applications', { token: alon, body: { listingId: 2 } })).status, 409);
    assert.equal((await api('POST', '/applications', { token: lead, body: { listingId: 4 } })).status, 403);
  });
  await check('unregister logs a cancellation record', async () => {
    const cancellations = async () => (await api('GET', '/stats/apartment', { token: yonatan })).body.data.kpis.find((k) => k.key === 'cancellations').value;
    const before = await cancellations();
    const res = await api('DELETE', '/applications/listing/5', { token: alon });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.cancellation.reason, 'בוטל על ידי המשתמש');
    assert.equal(await cancellations(), before + 1, 'the apartment dashboard of listing 5 counts the cancellation');
  });
  await check('applicant cannot review; lead of another apartment cannot see applicants', async () => {
    assert.equal((await api('PATCH', '/applications/2/status', { token: michal, body: { status: 'approved' } })).status, 403);
    assert.equal((await api('GET', '/listings/4/applications', { token: lead })).status, 403);
  });
  await check('approve: applicant moves in, listing -> filled, other candidates cancelled', async () => {
    const app = (await api('GET', '/listings/1/applications', { token: lead })).body.data.find((a) => a.userId === 14);
    const res = await api('PATCH', `/applications/${app.id}/status`, { token: lead, body: { status: 'approved' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'approved');
    assert.equal(res.body.data.listing.status, 'filled');
    assert.equal((await api('GET', '/auth/me', { token: michal })).body.data.apartmentId, 1);
    assert.equal((await api('DELETE', `/applications/${app.id}`, { token: michal })).status, 409);
    const left = (await api('GET', '/listings/1/applications', { token: lead })).body.data;
    assert.deepEqual(left.map((a) => a.userId), [14], 'the other registration on listing 1 was cancelled');
  });
  await check('capacity: approving into a full apartment -> 409', async () => {
    const created = await api('POST', '/auth/register', { body: { name: 'מועמד בדיקה', username: 'tester', password: '1234' } });
    assert.equal(created.status, 201);
    const tester = await login('tester');
    const app = (await api('POST', '/applications', { token: tester, body: { listingId: 3 } })).body.data;
    const res = await api('PATCH', `/applications/${app.id}/status`, { token: lead, body: { status: 'approved' } });
    assert.equal(res.status, 409);
    assert.match(res.body.error.message, /מלאה/);
  });

  /* -------------------------------------------------------------- cascade */
  group('Cascade delete');
  await check('lead deletes listing 6 -> related events/applications/cancellations/views removed', async () => {
    const res = await api('DELETE', '/listings/6', { token: roni });
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.ok(d.events >= 1 && d.applications >= 2 && d.cancellations >= 1 && d.views >= 1, JSON.stringify(d));
    const mine = (await api('GET', '/applications/mine', { token: roommate })).body.data;
    assert.ok(mine.every((a) => a.listingId !== 6));
    const events = (await api('GET', '/events', { token: roni })).body.data;
    assert.ok(events.every((e) => e.listingId !== 6));
  });
  await check('lead deletes own new listing', async () => {
    assert.equal((await api('DELETE', `/listings/${newListingId}`, { token: lead })).status, 200);
  });

  /* ---------------------------------------------------------------- views */
  group('Views');
  await check('guest view recorded; repeated user view deduplicated; lead view ignored', async () => {
    const g = await api('POST', '/views', { body: { listingId: 5 } });
    assert.equal(g.body.data.recorded, true);
    assert.equal((await api('POST', '/views', { token: alon, body: { listingId: 5 } })).body.data.recorded, true);
    const dup = (await api('POST', '/views', { token: alon, body: { listingId: 5 } })).body.data;
    assert.deepEqual([dup.recorded, dup.reason], [false, 'duplicate']);
    assert.equal((await api('POST', '/views', { token: lead, body: { listingId: 3 } })).body.data.reason, 'lead');
  });
  await check('view stats only for managers of the listing', async () => {
    assert.equal((await api('GET', '/views/listing/5', { token: lead })).status, 403);
    const d = (await api('GET', '/views/listing/5', { token: yonatan })).body.data;
    assert.ok(d.total >= 2 && d.guestViews >= 1);
  });

  /* ---------------------------------------------------------------- users */
  group('Users');
  await check('no user list or user admin endpoints; members endpoint is own apartment only', async () => {
    assert.equal((await api('GET', '/users', { token: lead })).status, 404);
    assert.equal((await api('POST', '/users', { token: lead, body: {} })).status, 404);
    const members = (await api('GET', '/users/me/apartment-members', { token: roommate })).body.data;
    assert.ok(members.length >= 3 && members.every((m) => [2, 3, 4, 14].includes(m.id)));
    assert.equal((await api('GET', '/users/6', { token: roommate })).status, 403, 'a user of another apartment is hidden');
  });
  await check('self-update: name ok, role ignored, password needs current password', async () => {
    const res = await api('PUT', '/users/3', { token: roommate, body: { name: 'איתי כהן-לוי', role: 'lead' } });
    assert.equal(res.body.data.name, 'איתי כהן-לוי');
    assert.equal(res.body.data.role, 'roommate');
    assert.equal((await api('PUT', '/users/3', { token: roommate, body: { password: '5678', currentPassword: 'bad' } })).status, 400);
    assert.equal((await api('PUT', '/users/4', { token: lead, body: { name: 'האקר' } })).status, 403, 'even the lead cannot edit another user');
  });

  /* ----------------------------------------------------- register / apts */
  group('Registration & apartments');
  await check('register forces role=roommate and joins via invite code', async () => {
    const res = await api('POST', '/auth/register', { body: { name: 'נטע חדשה', username: 'neta', password: 'abcd', role: 'lead', inviteCode: 'hod-7310' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'roommate');
    assert.equal(res.body.data.user.apartmentId, 2);
  });
  await check('register: full apartment 409, bad code 404, short password 400, taken username 409', async () => {
    assert.equal((await api('POST', '/auth/register', { body: { name: 'עוד אחד', username: 'neta2', password: 'abcd', inviteCode: 'HOD-7310' } })).status, 409);
    assert.equal((await api('POST', '/auth/register', { body: { name: 'עוד אחד', username: 'neta3', password: 'abcd', inviteCode: 'NOPE-1' } })).status, 404);
    assert.equal((await api('POST', '/auth/register', { body: { name: 'עוד אחד', username: 'neta4', password: '1' } })).status, 400);
    assert.equal((await api('POST', '/auth/register', { body: { name: 'עוד אחד', username: 'neta', password: 'abcd' } })).status, 409);
  });
  await check('apartment visibility: invite code only for the lead', async () => {
    assert.ok((await api('GET', '/apartments')).body.data.every((a) => !a.inviteCode));
    const forLead = (await api('GET', '/apartments', { token: lead })).body.data;
    assert.equal(forLead.find((a) => a.id === 1).inviteCode, 'KRM-4821');
    assert.equal(forLead.find((a) => a.id === 2).inviteCode, undefined);
  });
  await check('join by invite code: already in apartment -> 409', async () => {
    assert.equal((await api('POST', '/apartments/join', { token: roommate, body: { inviteCode: 'HFA-6187' } })).status, 409);
  });
  await check('only the apartment lead may update or delete it', async () => {
    assert.equal((await api('PUT', '/apartments/4', { token: lead, body: { totalRent: 1 } })).status, 403);
    assert.equal((await api('DELETE', '/apartments/4', { token: roommate })).status, 403);
    assert.equal((await api('PUT', '/apartments/4', { token: uri, body: { totalRent: 5500, inviteCode: 'MINE-1' } })).body.data.totalRent, 5500);
    assert.equal((await api('GET', '/apartments/4', { token: uri })).body.data.inviteCode, 'HFA-6187', 'invite code cannot be edited');
  });
  await check('lead deletes own apartment 4 with cascade; everyone detached as roommates', async () => {
    const res = await api('DELETE', '/apartments/4', { token: uri });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.listings === 2 && res.body.data.detachedUsers === 2);
    const me = (await api('GET', '/auth/me', { token: uri })).body.data;
    assert.deepEqual([me.apartmentId, me.role], [null, 'roommate']);
    assert.ok((await api('GET', '/listings')).body.data.every((l) => l.apartmentId !== 4));
  });

  /* --------------------------------------------------- apartment sign-up */
  group('Apartment sign-up & lead tools');
  const newApartment = { name: 'דירת הבדיקה', city: 'חיפה', address: 'רחוב הנשיא 5', totalRent: 6000, maxRoommates: 3 };
  let founder;
  let newApartmentId;
  let inviteCode;
  await check('register an apartment: registrant becomes its lead, invite code generated', async () => {
    const res = await api('POST', '/auth/register-apartment', { body: { name: 'דנה מייסדת', username: 'dana', password: 'abcd', role: 'roommate', apartment: newApartment } });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'lead');
    founder = res.body.data.token;
    newApartmentId = res.body.data.user.apartmentId;
    const d = (await api('GET', '/bootstrap', { token: founder })).body.data;
    assert.equal(d.apartment.name, 'דירת הבדיקה');
    assert.match(d.apartment.inviteCode, /^HFA-\d{4}$/);
    inviteCode = d.apartment.inviteCode;
  });
  await check('invalid apartment or taken username -> nothing is created', async () => {
    const count = async () => (await api('GET', '/apartments')).body.data.length;
    const before = await count();
    assert.equal((await api('POST', '/auth/register-apartment', { body: { name: 'מישהו', username: 'someone', password: 'abcd', apartment: { ...newApartment, maxRoommates: 0 } } })).status, 400);
    assert.equal((await api('POST', '/auth/register-apartment', { body: { name: 'מישהו', username: 'dana', password: 'abcd', apartment: newApartment } })).status, 409);
    assert.equal(await count(), before);
  });
  let joiner;
  await check('a roommate joins with the invite code', async () => {
    const res = await api('POST', '/auth/register', { body: { name: 'עידו מצטרף', username: 'ido', password: 'abcd', inviteCode } });
    assert.equal(res.status, 201);
    assert.deepEqual([res.body.data.user.role, res.body.data.user.apartmentId], ['roommate', newApartmentId]);
    joiner = res.body.data.token;
  });
  await check('roommate cannot remove members or hand over the lead role', async () => {
    assert.equal((await api('DELETE', `/apartments/${newApartmentId}/members/1`, { token: joiner })).status, 403);
    assert.equal((await api('POST', `/apartments/${newApartmentId}/transfer-lead`, { token: joiner, body: { userId: 1 } })).status, 403);
  });
  await check('lead cannot leave or remove themself; lead of another apartment cannot act here', async () => {
    assert.equal((await api('POST', '/apartments/leave', { token: founder })).status, 409);
    const danaId = (await api('GET', '/auth/me', { token: founder })).body.data.id;
    assert.equal((await api('DELETE', `/apartments/${newApartmentId}/members/${danaId}`, { token: founder })).status, 409);
    assert.equal((await api('DELETE', `/apartments/${newApartmentId}/members/${danaId}`, { token: lead })).status, 403);
  });
  await check('hand over the lead role: exactly one lead afterwards', async () => {
    const idoId = (await api('GET', '/auth/me', { token: joiner })).body.data.id;
    const res = await api('POST', `/apartments/${newApartmentId}/transfer-lead`, { token: founder, body: { userId: idoId } });
    assert.equal(res.status, 200);
    const members = (await api('GET', '/users/me/apartment-members', { token: joiner })).body.data;
    assert.deepEqual(members.map((m) => [m.username, m.role]), [['ido', 'lead'], ['dana', 'roommate']]);
  });
  await check('new lead removes a roommate; a roommate can leave on their own', async () => {
    const danaId = (await api('GET', '/auth/me', { token: founder })).body.data.id;
    assert.equal((await api('DELETE', `/apartments/${newApartmentId}/members/${danaId}`, { token: joiner })).status, 200);
    assert.equal((await api('GET', '/auth/me', { token: founder })).body.data.apartmentId, null);
    assert.equal((await api('POST', '/apartments/leave', { token: maya })).status, 200);
    assert.equal((await api('GET', '/auth/me', { token: maya })).body.data.apartmentId, null);
  });

  /* ------------------------------------------------------------ bug fixes */
  group('Bug fixes');
  await check('B6: query operators in ?city / ?status are ignored (no operator injection)', async () => {
    const all = (await api('GET', '/listings')).body.data.length;
    const injected = await api('GET', `/listings?${encodeURI('city[$ne]=כרמיאל&status[$ne]=open')}`);
    assert.equal(injected.status, 200);
    assert.equal(injected.body.data.length, all);
  });
  await check('B9: POST /views -> 201 when the view is counted, 200 when it is not', async () => {
    assert.equal((await api('POST', '/views', { body: { listingId: 5 } })).status, 201);
    const skipped = await api('POST', '/views', { token: yonatan, body: { listingId: 5 } });
    assert.deepEqual([skipped.status, skipped.body.data.recorded, skipped.body.data.reason], [200, false, 'lead']);
  });
  let choreId;
  await check('B8: approving a member of another apartment unassigns their old events and cancels their other registrations', async () => {
    // The roommate (id 3, apartment 1) has a chore, a pending registration to listing 4 and a big
    // shared expense (the expense is used by the B1 check below).
    const chore = await api('POST', '/events', { token: roommate, body: { title: 'ניקיון סלון', type: 'תורנות ניקיון', startsAt: day(40, 10), endTime: day(40, 11) } });
    assert.equal(chore.status, 201);
    choreId = chore.body.data.id;
    const expense = await api('POST', '/expenses', { token: lead, body: { title: 'שיפוץ מטבח', amount: 10000, splitBetweenUserIds: [2, 3] } });
    assert.equal(expense.status, 201);
    const mineBefore = (await api('GET', '/applications/mine', { token: roommate })).body.data;
    assert.ok(mineBefore.some((a) => a.listingId === 4 && a.status === 'registered'));

    const listing = await api('POST', '/listings', {
      token: joiner,
      body: { title: 'חדר בדירת הבדיקה', neighborhood: 'הדר', monthlyRent: 1800, moveInDate: '2030-03-01', roomType: 'חדר פרטי', contactPhone: '050-1234567' },
    });
    assert.equal(listing.status, 201);
    const app = (await api('POST', '/applications', { token: roommate, body: { listingId: listing.body.data.id } })).body.data;
    const res = await api('PATCH', `/applications/${app.id}/status`, { token: joiner, body: { status: 'approved' } });
    assert.equal(res.status, 200);
    assert.equal((await api('GET', '/auth/me', { token: roommate })).body.data.apartmentId, newApartmentId);

    const oldChore = (await api('GET', '/events', { token: lead })).body.data.find((e) => e.id === choreId);
    assert.equal(oldChore.assignedUserId, null, 'unassigned from the chore of the old apartment');
    const mineAfter = (await api('GET', '/applications/mine', { token: roommate })).body.data;
    assert.deepEqual(mineAfter.map((a) => [a.listingId, a.status]), [[listing.body.data.id, 'approved']], 'the registration to listing 4 was cancelled');
  });
  await check('B1: a debt with a former member can still be settled', async () => {
    const before = (await api('GET', '/expenses/balances', { token: lead })).body.data;
    const debt = before.settlements.find((s) => s.fromUserId === 3);
    assert.ok(debt, 'the former member (id 3) still owes money in apartment 1');
    const res = await api('POST', '/expenses/settle', { token: lead, body: { fromUserId: 3, toUserId: debt.toUserId, amount: debt.amount } });
    assert.equal(res.status, 201);
    const after = (await api('GET', '/expenses/balances', { token: lead })).body.data;
    const netBefore = before.balances.find((b) => b.userId === 3).net;
    const netAfter = after.balances.find((b) => b.userId === 3).net;
    assert.ok(Math.abs(netAfter - (netBefore + debt.amount)) < 0.001);
    const stranger = await api('POST', '/expenses/settle', { token: lead, body: { fromUserId: 13, toUserId: 2, amount: 5 } });
    assert.equal(stranger.status, 400, 'a user who never had a balance in the apartment is still rejected');
  });

  /* ---------------------------------------------------------------- stats */
  group('Statistics');
  await check('apartment dashboard: 6 KPIs, 6 months, 5 categories, payments and listings', async () => {
    const d = (await api('GET', '/stats/apartment', { token: lead })).body.data;
    assert.equal(d.apartmentId, 1);
    assert.equal(d.kpis.length, 6);
    assert.equal(d.monthly.length, 6);
    assert.ok(d.monthly.every((m) => m.label && typeof m.applications === 'number' && typeof m.expenses === 'number'));
    assert.ok(d.monthly.some((m) => m.views > 0));
    assert.equal(d.expensesByCategory.length, 5);
    assert.ok(d.paidByMember.length >= 2 && d.paidByMember.every((p) => p.name && p.amount > 0));
    assert.ok(d.listings.length >= 2 && d.listings.every((l) => l.title && typeof l.views === 'number'));
  });
  await check('dashboard scoped to own apartment; public stats open to guests', async () => {
    assert.equal((await api('GET', '/stats/apartment', { token: alon })).status, 403, 'no apartment');
    assert.equal((await api('GET', '/stats/apartment')).status, 401);
    assert.equal((await api('GET', '/stats/summary', { token: lead })).status, 404, 'the system-wide summary is gone');
    assert.ok((await api('GET', '/stats/public')).body.data.avgRent > 0);
  });

  /* ------------------------------------------- database outage (run last) */
  group('Database outage');
  await check('B7: optionalAuth passes a database error on instead of reporting an expired session', async () => {
    const { optionalAuth } = await import('../src/middleware/authMiddleware.js');
    const { token } = signToken({ id: 2, role: 'lead' });
    await closeDb(); // simulate a database outage
    const req = { headers: { authorization: `Bearer ${token}` } };
    const forwarded = await new Promise((resolve) => {
      optionalAuth(req, {}, resolve);
    });
    assert.equal(forwarded?.status, 503);
    assert.equal(req.authInvalid, undefined);
  });

  console.log(`\n✅ ${passed} checks passed\n`);
} catch (error) {
  console.error('\n❌ Verification failed:', error.message);
  if (error.actual !== undefined) console.error('   actual:', error.actual, ' expected:', error.expected);
  process.exitCode = 1;
} finally {
  server.close();
  await closeDb();
}
