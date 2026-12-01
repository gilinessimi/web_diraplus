/**
 * @file CLI entry point: `npm run seed`
 * Wipes and re-seeds the configured database (MongoDB Atlas when MONGODB_URI is set).
 */
import { closeDb, connectDb, getDb, getDbMode } from '../db/connection.js';
import { seedDatabase } from './seeder.js';
import { DEMO_USERS } from './seedData.js';

/**
 * Runs the seeding process and exits the process with a proper status code.
 * @returns {Promise<void>}
 */
async function main() {
  await connectDb({ autoSeed: false });
  if (getDbMode() === 'memory') {
    console.warn('[seed] MONGODB_URI is not set - seeding the in-memory database (data is not persisted).');
  }
  const summary = await seedDatabase(getDb(), { reset: true });
  console.log('[seed] done:', summary);
  console.table(DEMO_USERS);
  await closeDb();
}

main().catch(async (error) => {
  console.error('[seed] failed:', error);
  await closeDb();
  process.exit(1);
});
