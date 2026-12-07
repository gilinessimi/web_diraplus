/**
 * @file `npm run verify:phase4` - checks for the feature modules:
 *  1. Required feature files exist; every screen and modal registry entry resolves.
 *  2. Architecture: feature modules never call fetch / import services/api.js.
 *  3. Pure logic: marketplace filtering, calendar grid & grouping, date helpers.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => path.join(root, 'src', p);
let passed = 0;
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

try {
  console.log('\nFeature modules (spec file list)');
  const REQUIRED = [
    'app/App.jsx', 'app/ScreenSwitcher.jsx', 'app/store/useApiStore.js', 'app/hooks/useSession.js', 'shared/components/Header.jsx',
    'features/home/pages/HomePage.jsx',
    'features/listings/pages/ListingsBoardPage.jsx', 'features/listings/components/ListingCard.jsx',
    'features/listings/components/ListingDetailModal.jsx', 'features/listings/hooks/useListingFilters.js',
    'features/applications/pages/MyApplicationsPage.jsx',
    'features/expenses/pages/ExpensesPage.jsx', 'features/expenses/components/ExpenseFormModal.jsx', 'features/expenses/components/DebtSettlementPanel.jsx',
    'features/calendar/pages/EventsCalendar.jsx', 'features/calendar/components/CalendarGrid.jsx',
    'features/lead/pages/LeadPanel.jsx', 'features/lead/components/ListingFormModal.jsx', 'features/lead/components/MembersPanel.jsx',
    'features/lead/components/ApartmentInfoCard.jsx',
    'features/statistics/pages/StatsDashboard.jsx', 'features/statistics/components/MonthlyCharts.jsx',
    'features/auth/pages/RegisterPage.jsx', 'features/auth/hooks/useRegisterForm.js',
    // form hooks + "confirm, then act" helpers (logic kept out of the components)
    'features/expenses/hooks/useExpenseForm.js', 'features/expenses/utils/expenseActions.js',
    'features/calendar/hooks/useEventForm.js', 'features/calendar/utils/eventActions.js', 'features/calendar/components/AvailabilityNotice.jsx',
    'features/lead/hooks/useListingForm.js', 'features/lead/utils/leadActions.js', 'features/lead/utils/groupApplications.js',
    'features/listings/hooks/useListingDetail.js', 'features/listings/utils/listingActions.js',
    'features/statistics/hooks/useStatsDashboard.js', 'shared/components/ui/EmptyState.jsx',
  ];
  await check(`all ${REQUIRED.length} spec'd feature files exist`, () => {
    assert.deepEqual(REQUIRED.filter((f) => !existsSync(src(f))), []);
  });
  await check('features follow the pages / components / hooks split', () => {
    const allowed = new Set(['pages', 'components', 'hooks', 'utils', 'data']);
    const problems = [];
    for (const feature of readdirSync(src('features'))) {
      const entries = readdirSync(src(`features/${feature}`));
      if (!entries.includes('pages')) problems.push(`${feature}: no pages/ folder`);
      entries.filter((e) => !allowed.has(e)).forEach((e) => problems.push(`${feature}/${e}: not inside pages/components/hooks/utils/data`));
      for (const dir of ['components', 'pages']) {
        if (!entries.includes(dir)) continue;
        readdirSync(src(`features/${feature}/${dir}`)).filter((f) => !f.endsWith('.jsx')).forEach((f) => problems.push(`${feature}/${dir}/${f}: not a component`));
      }
      if (entries.includes('hooks')) {
        readdirSync(src(`features/${feature}/hooks`)).filter((f) => !/^use[A-Z]\w*\.js$/.test(f)).forEach((f) => problems.push(`${feature}/hooks/${f}: not a hook`));
      }
    }
    assert.deepEqual(problems, []);
  });
  await check('every screen in ScreenSwitcher is a page (features/*/pages)', () => {
    const screens = [...readFileSync(src('app/ScreenSwitcher.jsx'), 'utf8').matchAll(/import\('\.\.\/features\/([^']+)'\)/g)].map((m) => m[1]);
    assert.ok(screens.length >= 9, `found ${screens.length}`);
    assert.deepEqual(screens.filter((s) => !/^[^/]+\/pages\//.test(s)), []);
  });
  await check('every lazy screen / modal import resolves to a file', () => {
    const imports = ['app/ScreenSwitcher.jsx', 'app/AppOverlays.jsx'].flatMap((f) =>
      [...readFileSync(src(f), 'utf8').matchAll(/import\('(\.\.\/[^']+)'\)/g)].map((m) => path.resolve(src('app'), m[1])),
    );
    assert.ok(imports.length >= 13, `found ${imports.length}`);
    assert.deepEqual(imports.filter((f) => !existsSync(f)), []);
  });
  await check('feature modules never call fetch or import services/api.js', () => {
    const walk = (d) => readdirSync(d).flatMap((f) => (statSync(path.join(d, f)).isDirectory() ? walk(path.join(d, f)) : [path.join(d, f)]));
    const offenders = walk(src('features')).filter((f) => {
      const code = readFileSync(f, 'utf8');
      // Real imports only - JSDoc type references like {import('.../api.js').ApiError} are fine.
      return /\bfetch\s*\(/.test(code) || /from\s+['"][^'"]*services\/api\.js['"]/.test(code);
    });
    assert.deepEqual(offenders.map((f) => path.relative(root, f)), []);
  });

  console.log('Marketplace filtering');
  const { filterListings, INITIAL_LISTING_FILTERS: F } = await import('../src/features/listings/hooks/useListingFilters.js');
  const L = [
    { id: 1, title: 'חדר מואר', city: 'חיפה', neighborhood: 'כרמל', roomType: 'חדר פרטי', monthlyRent: 1800, moveInDate: '2030-01-10', amenities: ['מזגן', 'מרפסת'], status: 'open', createdAt: '2026-01-01' },
    { id: 2, title: 'לופט', city: 'תל אביב', neighborhood: 'פלורנטין', roomType: 'חדר משותף', monthlyRent: 3400, moveInDate: '2030-02-01', amenities: ['מזגן'], status: 'open', createdAt: '2026-03-01' },
    { id: 3, title: 'יחידת הורים', city: 'חיפה', neighborhood: 'נווה שאנן', roomType: 'יחידת הורים', monthlyRent: 2500, moveInDate: '2030-01-20', amenities: ['מרפסת'], status: 'filled', createdAt: '2026-02-01' },
  ];
  const ids = (filters) => filterListings(L, { ...F, ...filters }).map((l) => l.id);
  await check('default hides filled rooms and sorts newest first', () => assert.deepEqual(ids({}), [2, 1]));
  await check('city + includeFilled', () => assert.deepEqual(ids({ city: 'חיפה', includeFilled: true }), [3, 1]));
  await check('price range is inclusive', () => assert.deepEqual(ids({ minPrice: '1800', maxPrice: '3400', sort: 'priceAsc' }), [1, 2]));
  await check('sort by move-in date + free-text search', () => {
    assert.deepEqual(ids({ includeFilled: true, sort: 'moveIn' }), [1, 3, 2]);
    assert.deepEqual(ids({ search: 'פלורנ' }), [2]);
  });
  await check('does not mutate the source array', () => {
    const before = L.map((l) => l.id).join();
    filterListings(L, { ...F, sort: 'priceDesc' });
    assert.equal(L.map((l) => l.id).join(), before);
  });

  console.log('Calendar & dates');
  const { buildMonthGrid, groupEventsByDay } = await import('../src/features/calendar/utils/calendarUtils.js');
  const { combineDateTime, toDateKey, toTimeValue } = await import('../src/utils/dates.js');
  await check('month grid: 42 cells, starts on Sunday, covers the whole month', () => {
    const grid = buildMonthGrid(2026, 10); // November 2026
    assert.equal(grid.length, 42);
    assert.equal(grid[0].date.getDay(), 0);
    const inMonth = grid.filter((c) => c.inMonth);
    assert.equal(inMonth.length, 30);
    assert.equal(inMonth[0].key, '2026-11-01');
    assert.equal(inMonth.at(-1).key, '2026-11-30');
  });
  await check('events are grouped by local start day and sorted', () => {
    const a = combineDateTime('2026-11-05', '18:00');
    const b = combineDateTime('2026-11-05', '09:00');
    const c = combineDateTime('2026-11-06', '10:00');
    const map = groupEventsByDay([{ id: 1, startsAt: a }, { id: 2, startsAt: b }, { id: 3, startsAt: c }]);
    assert.deepEqual(map.get('2026-11-05').map((e) => e.id), [2, 1]);
    assert.deepEqual(map.get('2026-11-06').map((e) => e.id), [3]);
  });
  await check('date/time round-trip (form <-> ISO)', () => {
    const iso = combineDateTime('2026-12-31', '23:30');
    assert.equal(toDateKey(iso), '2026-12-31');
    assert.equal(toTimeValue(iso), '23:30');
    assert.equal(combineDateTime('', '10:00'), null);
  });

  console.log(`\n✅ ${passed} checks passed\n`);
} catch (error) {
  console.error('\n❌ Verification failed:', error.message);
  process.exitCode = 1;
}
