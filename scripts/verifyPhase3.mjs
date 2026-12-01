/**
 * @file `npm run verify:phase3` - verifies the client core WITHOUT a browser:
 *  1. Architecture rules: `fetch` only in services/api.js; no component imports api.js.
 *  2. api.js: envelope unwrapping, structured errors, timeout & network errors.
 *  3. Stores + auth flows against the REAL backend (in-process, in-memory DB):
 *     bootstrap per role, login/logout, CRUD actions with toasts & slice refresh,
 *     calendar conflict surfacing, 401 session-expiry handling, preferences persistence.
 */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

process.env.NODE_ENV = 'test';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ---------- browser-ish globals: in-memory localStorage ---------- */
const memory = new Map();
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
  clear: () => memory.clear(),
};

let passed = 0;
/** @param {string} name @param {() => unknown} fn */
async function check(name, fn) {
  try {
    await fn();
  } catch (error) {
    error.message = `${name}: ${error.message}`;
    throw error;
  }
  passed += 1;
  console.log(`  ✓ ${name}`);
}

/* ---------- 1. architecture ---------- */
console.log('\nArchitecture (separation of concerns)');
const files = (function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const full = path.join(dir, f);
    return statSync(full).isDirectory() ? walk(full) : /\.(jsx?|mjs)$/.test(f) ? [full] : [];
  });
})(path.join(root, 'src'));
await check('`fetch(` is used only in src/services/api.js', () => {
  const offenders = files.filter((f) => /\bfetch\s*\(/.test(readFileSync(f, 'utf8')) && !f.endsWith(path.join('services', 'api.js')));
  assert.deepEqual(offenders.map((f) => path.relative(root, f)), []);
});
await check('no .jsx component imports services/api.js directly', () => {
  const offenders = files.filter((f) => f.endsWith('.jsx') && /services\/api\.js/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders.map((f) => path.relative(root, f)), []);
});

/* ---------- backend in-process ---------- */
const { connectDb, closeDb } = await import('../server/src/db/connection.js');
const { createApp } = await import('../server/src/app.js');
await connectDb({ forceMemory: true });
const backend = createApp().listen(0);
await new Promise((r) => backend.once('listening', r));
const BASE = `http://127.0.0.1:${backend.address().port}/api`;

const api = await import('../src/services/api.js');
const { apiStore, apiActions } = await import('../src/app/store/useApiStore.js');
const { sessionStore, setSession, getToken } = await import('../src/app/store/sessionStore.js');
const auth = await import('../src/app/store/authActions.js');
const { toastStore } = await import('../src/app/store/toastStore.js');
const { navigationStore, navigate } = await import('../src/app/store/navigationStore.js');
const prefs = await import('../src/app/store/preferencesStore.js');
const { canAccess, navItemsFor } = await import('../src/app/routes.js');
const { validateApartment, validateRegister } = await import('../src/utils/validators.js');

api.configureApi({ baseUrl: BASE, getToken, onUnauthorized: auth.handleUnauthorized });
const lastToast = () => toastStore.getState().toasts.at(-1);
const clearToasts = () => toastStore.setState({ toasts: [] });

try {
  /* ---------- 2. api.js ---------- */
  console.log('services/api.js');
  await check('unwraps { ok, data } envelope', async () => {
    const health = await api.healthApi.get();
    assert.equal(health.status, 'ok');
  });
  await check('throws ApiError with status/code/Hebrew message', async () => {
    await assert.rejects(api.authApi.login({ username: 'lead', password: 'x' }), (e) => e instanceof api.ApiError && e.status === 401 && /שגויים/.test(e.message));
  });
  await check('request timeout -> ApiError.isTimeout', async () => {
    const hang = createServer(() => {}).listen(0);
    await new Promise((r) => hang.once('listening', r));
    api.configureApi({ baseUrl: `http://127.0.0.1:${hang.address().port}/api` });
    await assert.rejects(api.request('/slow', { timeout: 300 }), (e) => e.isTimeout && e.code === 'TIMEOUT');
    hang.closeAllConnections();
    hang.close();
  });
  await check('unreachable server -> ApiError.isNetworkError', async () => {
    api.configureApi({ baseUrl: 'http://127.0.0.1:9/api' });
    await assert.rejects(api.request('/x', { timeout: 3000 }), (e) => e.isNetworkError && /לא ניתן להתחבר/.test(e.message));
    api.configureApi({ baseUrl: BASE });
  });
  await check('query string skips empty values', async () => {
    const list = await api.request('/listings', { query: { status: 'open', city: '', apartmentId: undefined } });
    assert.ok(list.length > 0 && list.every((l) => l.status === 'open'));
  });

  /* ---------- 3. stores & flows ---------- */
  console.log('Stores, session & auth flows');
  await check('guest bootstrap -> status ready, public data only', async () => {
    assert.equal(await apiActions.loadBootstrap(), true);
    const s = apiStore.getState();
    assert.equal(s.status, 'ready');
    assert.equal(s.role, 'guest');
    assert.equal(s.listings.length, 10);
    assert.deepEqual([s.expenses.length, s.members.length], [0, 0]);
    assert.equal(s.users, undefined, 'there is no users list in the client state');
    assert.equal(s.dbMode, 'memory');
  });
  await check('failed login -> { ok:false }, no session stored', async () => {
    const result = await auth.login({ username: 'roommate', password: 'nope' });
    assert.equal(result.ok, false);
    assert.match(result.error.message, /שגויים/);
    assert.equal(getToken(), null);
  });
  await check('login roommate -> session persisted, role data loaded, greeting toast, redirect', async () => {
    navigationStore.setState({ redirectAfterLogin: { screen: 'expenses', param: null } });
    const result = await auth.login({ username: 'roommate', password: '1234' });
    assert.equal(result.ok, true);
    assert.ok(getToken());
    assert.equal(JSON.parse(localStorage.getItem('diraplus.session')).user.username, 'roommate');
    const s = apiStore.getState();
    assert.equal(s.role, 'roommate');
    assert.ok(s.expenses.length >= 12 && s.debtBalances.settlements.length > 0 && s.events.length > 0);
    assert.match(lastToast().message, /איתי כהן/);
    assert.equal(navigationStore.getState().screen, 'expenses', 'should return to the remembered route');
  });
  await check('createExpense -> pending flag, success toast, expenses & balances refreshed', async () => {
    const before = apiStore.getState();
    const promise = apiActions.createExpense({ title: 'חלב ולחם', amount: 30, category: 'קניות' });
    assert.equal(apiStore.getState().pending.saveExpense, true);
    const result = await promise;
    assert.equal(result.ok, true);
    const after = apiStore.getState();
    assert.equal(after.pending.saveExpense, false);
    assert.equal(after.expenses.length, before.expenses.length + 1);
    assert.notDeepEqual(after.debtBalances, before.debtBalances);
    assert.equal(lastToast().type, 'success');
  });
  await check('validation error -> { ok:false } + error toast (Hebrew)', async () => {
    const result = await apiActions.createExpense({ title: 'x', amount: -1, category: 'קניות' });
    assert.equal(result.ok, false);
    assert.equal(result.error.code, 'VALIDATION_ERROR');
    assert.equal(lastToast().type, 'error');
  });
  await check('calendar conflict surfaces details for the form', async () => {
    const d = new Date();
    d.setDate(d.getDate() + 40);
    d.setHours(10, 0, 0, 0);
    const startsAt = d.toISOString();
    const endTime = new Date(d.getTime() + 3600e3).toISOString();
    assert.equal((await apiActions.createEvent({ title: 'ניקיון', type: 'תורנות ניקיון', startsAt, endTime })).ok, true);
    const clash = await apiActions.createEvent({ title: 'מסיבה', type: 'אירוח', startsAt, endTime });
    assert.equal(clash.ok, false);
    assert.equal(clash.error.status, 409);
    assert.equal(clash.error.details.conflicts.length, 1);
    const avail = await apiActions.checkAvailability({ startsAt, endTime, type: 'אירוח' });
    assert.equal(avail.data.available, false);
  });
  await check('apply + cancel application refresh myApplications', async () => {
    const before = apiStore.getState().myApplications.length;
    assert.equal((await apiActions.applyToListing(5, 'היי')).ok, true);
    assert.equal(apiStore.getState().myApplications.length, before + 1);
    assert.equal((await apiActions.cancelApplicationForListing(5, 'שיניתי דעה')).ok, true);
    assert.equal(apiStore.getState().myApplications.length, before);
  });
  await check('recordView silently bumps the local view counter', async () => {
    const before = apiStore.getState().listings.find((l) => l.id === 9).viewCount;
    await apiActions.recordView(9);
    assert.equal(apiStore.getState().listings.find((l) => l.id === 9).viewCount, before + 1);
  });
  await check('expired/invalid token -> session cleared, warning toast, redirect to login', async () => {
    clearToasts();
    navigate('calendar');
    setSession({ token: 'tampered.token.value', expiresAt: new Date(Date.now() + 3600e3).toISOString(), user: sessionStore.getState().user });
    await apiActions.refresh(['expenses', 'events']);
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(getToken(), null);
    assert.equal(localStorage.getItem('diraplus.session'), null);
    assert.equal(toastStore.getState().toasts.filter((t) => /פג תוקף/.test(t.message)).length, 1, 'exactly one expiry toast');
    assert.equal(navigationStore.getState().screen, 'login');
    assert.equal(navigationStore.getState().redirectAfterLogin.screen, 'calendar');
    assert.equal(apiStore.getState().role, 'guest');
  });
  await check('there is no admin account; lead login loads members and the apartment dashboard', async () => {
    assert.equal((await auth.login({ username: 'admin', password: '1234' })).ok, false);
    await auth.login({ username: 'lead', password: '1234' });
    const s = apiStore.getState();
    assert.equal(s.role, 'lead');
    assert.equal(s.apartment.inviteCode, 'KRM-4821');
    assert.ok(s.members.length >= 3 && s.members[0].isLead);
    assert.equal(s.stats.kpis.length, 6);
    assert.ok(s.stats.paidByMember.length > 0 && s.stats.listings.length > 0);
    await auth.logout();
  });
  await check('registerApartment -> the user becomes lead and lands on the lead screen', async () => {
    const r = await auth.registerApartment({
      name: 'נגה מייסדת',
      username: 'noga',
      password: 'abcd',
      phone: '',
      apartment: { name: 'דירת הורד', city: 'חיפה', address: 'רחוב הורד 3', totalRent: 5000, maxRoommates: 2 },
    });
    assert.equal(r.ok, true);
    const s = apiStore.getState();
    assert.equal(s.role, 'lead');
    assert.equal(s.apartment.name, 'דירת הורד');
    assert.match(s.apartment.inviteCode, /^HFA-\d{4}$/);
    assert.equal(navigationStore.getState().screen, 'lead');
  });
  await check('a roommate joins the new apartment; the lead hands over the role', async () => {
    const code = apiStore.getState().apartment.inviteCode;
    const apartmentId = apiStore.getState().apartment.id;
    await auth.logout();
    assert.equal((await auth.register({ name: 'עמית מצטרף', username: 'amit', password: 'abcd', phone: '', inviteCode: code })).ok, true);
    const amitId = apiStore.getState().user.id;
    await auth.logout();
    await auth.login({ username: 'noga', password: 'abcd' });
    assert.equal((await apiActions.transferLead(apartmentId, amitId)).ok, true);
    assert.equal(apiStore.getState().role, 'roommate', 'store reloaded with the new role');
    assert.equal(apiStore.getState().members.find((m) => m.isLead).id, amitId);
  });
  await check('logout -> data reset, guest bootstrap, info toast', async () => {
    await auth.logout();
    const s = apiStore.getState();
    assert.equal(getToken(), null);
    assert.equal(s.role, 'guest');
    assert.deepEqual([s.members.length, s.expenses.length, s.stats], [0, 0, null]);
    assert.match(lastToast().message, /התנתקת/);
  });
  await check('register with invite code joins the apartment', async () => {
    const r = await auth.register({ name: 'דנה חדשה', username: 'dana', password: 'abcd', phone: '', inviteCode: 'hfa-6187' });
    assert.equal(r.ok, true);
    assert.equal(apiStore.getState().apartment.id, 4);
    await auth.logout();
  });
  await check('session restore discards expired tokens', async () => {
    localStorage.setItem('diraplus.session', JSON.stringify({ token: 't', expiresAt: '2000-01-01T00:00:00Z', user: { id: 1 } }));
    const fresh = await import(`../src/app/store/sessionStore.js?fresh=${Date.now()}`);
    assert.equal(fresh.sessionStore.getState().token, null);
    assert.equal(localStorage.getItem('diraplus.session'), null);
  });

  console.log('Preferences, routing & validation');
  await check('theme toggle persists in localStorage', () => {
    prefs.setTheme('light');
    prefs.toggleTheme();
    assert.equal(prefs.preferencesStore.getState().theme, 'dark');
    assert.equal(JSON.parse(localStorage.getItem('diraplus.preferences')).theme, 'dark');
  });
  await check('frontend RBAC matrix matches the spec', () => {
    assert.ok(canAccess('listings', 'guest') && !canAccess('expenses', 'guest'));
    assert.ok(canAccess('lead', 'lead') && !canAccess('lead', 'roommate'));
    assert.ok(canAccess('stats', 'roommate') && canAccess('stats', 'lead') && !canAccess('stats', 'guest'));
    assert.ok(!canAccess('users', 'lead') && !canAccess('lead', 'admin'), 'no user-management screen and no admin role');
    assert.ok(!canAccess('login', 'roommate'));
    assert.deepEqual(navItemsFor('guest').map((i) => i.key), ['home', 'listings']);
    assert.ok(navItemsFor('lead').some((i) => i.key === 'lead') && !navItemsFor('roommate').some((i) => i.key === 'lead'));
  });
  await check('register validator mirrors server rules', () => {
    const e = validateRegister({ name: 'א', username: 'א', password: '12', confirmPassword: '13', phone: '123', inviteCode: '' });
    assert.deepEqual(Object.keys(e).sort(), ['confirmPassword', 'name', 'password', 'phone', 'username']);
    assert.deepEqual(validateRegister({ name: 'דנה', username: 'dana', password: '1234', confirmPassword: '1234', phone: '050-1234567', inviteCode: '' }), {});
  });
  await check('apartment validator mirrors server rules', () => {
    const e = validateApartment({ aptName: 'א', city: '', address: '', totalRent: '-5', maxRoommates: '0' });
    assert.deepEqual(Object.keys(e).sort(), ['address', 'aptName', 'city', 'maxRoommates', 'totalRent']);
    assert.deepEqual(validateApartment({ aptName: 'דירת הגפן', city: 'כרמיאל', address: 'הגפן 12', totalRent: '4800', maxRoommates: '4' }), {});
  });

  console.log(`\n✅ ${passed} checks passed\n`);
} catch (error) {
  console.error('\n❌ Verification failed:', error.message);
  process.exitCode = 1;
} finally {
  backend.close();
  await closeDb();
  // pending toast timers would keep the process alive
  setTimeout(() => process.exit(process.exitCode ?? 0), 50);
}
