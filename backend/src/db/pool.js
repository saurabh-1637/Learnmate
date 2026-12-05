import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { validateConfig } from '../config.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCHEMA_PATH = path.resolve(__dirname, 'schema.sql');

export class DatabaseUnavailableError extends Error {
  constructor(message = 'Database service is temporarily unavailable. Please try again later.', options) {
    super(message, options);
    this.name = 'DatabaseUnavailableError';
    this.statusCode = 503;
  }
}

let activePool = null;
let cachedPoolUrl = '';
let schemaInitializedForPool = new WeakSet();
let schemaInitPromises = new WeakMap();

function shouldUseSsl(connectionString, explicitSsl) {
  if (explicitSsl === 'true') return { rejectUnauthorized: true };
  if (explicitSsl === 'false') return false;
  if (/neon\.tech|sslmode=require/i.test(connectionString)) {
    return { rejectUnauthorized: true };
  }
  return false;
}

export function setPoolForTesting(customPool) {
  activePool = customPool;
  cachedPoolUrl = '__TEST_POOL__';
}

export function resetPoolForTesting() {
  activePool = null;
  cachedPoolUrl = '';
}

export function getPool() {
  if (cachedPoolUrl === '__TEST_POOL__') {
    if (!activePool) {
      throw new DatabaseUnavailableError();
    }
    return activePool;
  }

  const config = validateConfig(process.env);
  if (!config.databaseUrl) {
    throw new DatabaseUnavailableError(
      'Database is not configured. Set DATABASE_URL in backend/.env.'
    );
  }

  if (!activePool || cachedPoolUrl !== config.databaseUrl) {
    activePool = new Pool({
      connectionString: config.databaseUrl,
      ssl: shouldUseSsl(config.databaseUrl, config.dbSsl),
      max: 10,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
    });

    activePool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err?.message || 'Unknown pool error');
    });

    cachedPoolUrl = config.databaseUrl;
  }

  return activePool;
}

export async function ensureSchema(pool = getPool()) {
  if (schemaInitializedForPool.has(pool)) {
    return;
  }

  let pending = schemaInitPromises.get(pool);
  if (!pending) {
    pending = (async () => {
      const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
      await pool.query(schemaSql);
      schemaInitializedForPool.add(pool);
    })().finally(() => {
      schemaInitPromises.delete(pool);
    });
    schemaInitPromises.set(pool, pending);
  }

  await pending;
}

function isDatabaseConnectivityError(err) {
  if (!err) return false;
  if (err instanceof DatabaseUnavailableError) return true;
  const code = String(err.code || '');
  const connCodes = new Set([
    'ECONNREFUSED',
    'ENOTFOUND',
    'ETIMEDOUT',
    'ECONNRESET',
    '57P01',
    '57P02',
    '57P03',
    '08000',
    '08003',
    '08006',
    '3D000',
    '28P01',
  ]);
  if (connCodes.has(code)) return true;
  const msg = String(err.message || '').toLowerCase();
  return (
    msg.includes('connection terminated') ||
    msg.includes('timeout exceeded') ||
    msg.includes('connect econnrefused')
  );
}

export async function withTransaction(fn) {
  let pool;
  try {
    pool = getPool();
    await ensureSchema(pool);
  } catch (err) {
    if (err instanceof DatabaseUnavailableError) throw err;
    console.error('Database initialization failure:', err?.message || err);
    throw new DatabaseUnavailableError(undefined, { cause: err });
  }

  let client;
  try {
    client = await pool.connect();
  } catch (err) {
    console.error('Database connection acquisition failure:', err?.message || err);
    throw new DatabaseUnavailableError(undefined, { cause: err });
  }

  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('Database rollback failure:', rollbackErr?.message || rollbackErr);
    }

    if (isDatabaseConnectivityError(err)) {
      console.error('Database transaction failure:', err?.message || err);
      throw new DatabaseUnavailableError(undefined, { cause: err });
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth() {
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    return { connected: true };
  } catch (err) {
    console.error('Database health check failed:', err?.message || err);
    return { connected: false };
  }
}
