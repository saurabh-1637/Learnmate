import dotenv from 'dotenv';
import { getPool, ensureSchema } from './pool.js';

dotenv.config();

async function runMigration() {
  const pool = getPool();
  await ensureSchema(pool);
  console.log('Database schema verified and applied successfully.');
  await pool.end();
}

runMigration().catch((err) => {
  console.error('Migration failed:', err?.message || err);
  process.exit(1);
});
