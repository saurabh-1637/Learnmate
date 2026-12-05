import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { validateConfig } from '../config.js';
import {
  MAX_MOCK_RUNS,
  RUN_CLEANUP_INTERVAL_MS,
  RUN_TTL_MS,
} from '../constants.js';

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

function createMockPool() {
  // MOCKED — in-memory store for runs and run_events when DATABASE_URL is not configured
  const runs = new Map();
  const runEvents = [];
  const runEventsByRunId = new Map();
  const rowLocks = new Map();

  function cleanupExpiredMockRuns(now = Date.now()) {
    let removedAny = false;
    for (const [id, row] of runs.entries()) {
      const lastAccessed = row.last_accessed_at ?? row.created_at?.getTime?.() ?? now;
      if (now - lastAccessed > RUN_TTL_MS) {
        runs.delete(id);
        runEventsByRunId.delete(id);
        rowLocks.delete(id);
        removedAny = true;
      }
    }
    if (removedAny) {
      let writeIdx = 0;
      for (let i = 0; i < runEvents.length; i += 1) {
        if (runs.has(runEvents[i].run_id)) {
          runEvents[writeIdx] = runEvents[i];
          writeIdx += 1;
        }
      }
      runEvents.length = writeIdx;
    }
  }

  const cleanupTimer = setInterval(() => cleanupExpiredMockRuns(), RUN_CLEANUP_INTERVAL_MS);
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  function evictOldestCompletedRunsIfNeeded() {
    cleanupExpiredMockRuns();
    if (runs.size <= MAX_MOCK_RUNS) return;
    for (const [id, row] of runs.entries()) {
      if (row.status === 'completed') {
        runs.delete(id);
        runEventsByRunId.delete(id);
      }
      if (runs.size <= MAX_MOCK_RUNS) return;
    }
    const oldestKey = runs.keys().next().value;
    if (oldestKey) {
      runs.delete(oldestKey);
      runEventsByRunId.delete(oldestKey);
    }
  }

  function acquireRunLock(runId) {
    const prev = rowLocks.get(runId) || Promise.resolve();
    let releaseCurrent;
    const current = new Promise((resolve) => {
      releaseCurrent = resolve;
    });
    const tail = prev.then(() => current);
    rowLocks.set(runId, tail);

    return prev.then(() => () => {
      releaseCurrent();
      if (rowLocks.get(runId) === tail) {
        rowLocks.delete(runId);
      }
    });
  }

  function executeQuery(sql, params = [], txState = null) {
    const normalized = String(sql || '').replace(/\s+/g, ' ').trim();
    const upper = normalized.toUpperCase();

    if (upper === 'SELECT 1') {
      return { rows: [{ '?column?': 1 }] };
    }

    if (
      upper.startsWith('CREATE TABLE') ||
      upper.startsWith('CREATE INDEX') ||
      upper.startsWith('CREATE UNIQUE INDEX') ||
      upper.startsWith('ALTER TABLE')
    ) {
      return { rows: [] };
    }

    if (upper.startsWith('INSERT INTO RUNS')) {
      evictOldestCompletedRunsIfNeeded();
      const id = params[0];
      const owner_uid = params.length > 1 ? params[1] : null;
      const now = Date.now();
      runs.set(id, {
        id,
        owner_uid,
        status: 'active',
        turns_used: 0,
        hints_used: 0,
        clarification_used: false,
        understanding_level: null,
        created_at: new Date(now),
        completed_at: null,
        last_accessed_at: now,
      });
      return { rows: [] };
    }

    if (upper.startsWith('INSERT INTO RUN_EVENTS')) {
      const id = params[0];
      const run_id = params[1];
      let event_type = params[2];
      let turn_number;
      let response_type;

      if (upper.includes("VALUES ($1, $2, 'RUN_STARTED', 0, 'WELCOME')")) {
        event_type = 'run_started';
        turn_number = 0;
        response_type = 'welcome';
      } else if (upper.includes("VALUES ($1, $2, 'RUN_RESET', $3, 'REDIRECT')")) {
        event_type = 'run_reset';
        turn_number = params[2];
        response_type = 'redirect';
      } else if (upper.includes("VALUES ($1, $2, $3, $4, 'SOLUTION')")) {
        event_type = params[2];
        turn_number = params[3];
        response_type = 'solution';
      } else if (upper.includes("VALUES ($1, $2, 'LEARNER_SUBMISSION', $3, '")) {
        event_type = 'learner_submission';
        turn_number = params[2];
        const match = normalized.match(/'([a-z_]+)'\s*\)$/i);
        response_type = match ? match[1].toLowerCase() : 'redirect';
      }

      const evt = {
        id,
        run_id,
        event_type,
        turn_number,
        response_type,
        created_at: new Date(Date.now() + runEvents.length),
      };
      runEvents.push(evt);
      const bucket = runEventsByRunId.get(run_id);
      if (bucket) {
        bucket.push(evt);
      } else {
        runEventsByRunId.set(run_id, [evt]);
      }
      return { rows: [] };
    }

    if (upper.startsWith('SELECT') && upper.includes('FROM RUNS WHERE ID = $1')) {
      const [id] = params;
      const row = runs.get(id);
      if (!row) return { rows: [] };
      const now = Date.now();
      if (now - (row.last_accessed_at ?? now) > RUN_TTL_MS) {
        runs.delete(id);
        runEventsByRunId.delete(id);
        return { rows: [] };
      }
      row.last_accessed_at = now;
      return { rows: [{ ...row }] };
    }

    if (upper.startsWith('SELECT') && upper.includes('FROM RUN_EVENTS WHERE RUN_ID = $1')) {
      const [runId] = params;
      const bucket = runEventsByRunId.get(runId) || [];
      const rows = bucket.map((e) => ({
        turn_number: e.turn_number,
        event_type: e.event_type,
        response_type: e.response_type,
      }));
      return { rows };
    }

    if (upper.startsWith('UPDATE RUNS SET')) {
      const [id] = params;
      const existing = runs.get(id);
      if (!existing) return { rows: [] };

      if (txState && !txState.savedRuns.has(id)) {
        txState.savedRuns.set(id, { ...existing });
      }

      const updated = { ...existing };
      if (upper.includes("STATUS = 'COMPLETED'")) {
        updated.status = 'completed';
        updated.completed_at = new Date();
      }
      if (upper.includes('TURNS_USED = $2')) {
        updated.turns_used = params[1];
      }
      if (upper.includes("UNDERSTANDING_LEVEL = 'GETTING STARTED'")) {
        updated.understanding_level = 'Getting Started';
      } else if (upper.includes('UNDERSTANDING_LEVEL = $3')) {
        updated.understanding_level = params[2];
      }
      if (upper.includes('CLARIFICATION_USED = TRUE')) {
        updated.clarification_used = true;
      }
      if (upper.includes('HINTS_USED = $3')) {
        updated.hints_used = params[2];
      }

      updated.last_accessed_at = Date.now();
      runs.set(id, updated);
      return { rows: [] };
    }

    return { rows: [] };
  }

  return {
    async query(sql, params) {
      return executeQuery(sql, params);
    },
    async connect() {
      const heldReleases = [];
      let txState = null;

      const releaseAllLocks = () => {
        while (heldReleases.length > 0) {
          const fn = heldReleases.pop();
          fn();
        }
      };

      return {
        async query(sql, params) {
          const upper = String(sql || '').trim().toUpperCase();
          if (upper === 'BEGIN') {
            txState = {
              savedRuns: new Map(),
              eventsStartLen: runEvents.length,
              createdRunIds: [],
            };
            return { rows: [] };
          }
          if (upper === 'COMMIT') {
            txState = null;
            releaseAllLocks();
            return { rows: [] };
          }
          if (upper === 'ROLLBACK') {
            if (txState) {
              for (const [id, prev] of txState.savedRuns.entries()) {
                runs.set(id, prev);
              }
              for (const id of txState.createdRunIds) {
                runs.delete(id);
                runEventsByRunId.delete(id);
              }
              const rolledBackEvents = runEvents.splice(txState.eventsStartLen);
              for (const evt of rolledBackEvents) {
                const bucket = runEventsByRunId.get(evt.run_id);
                if (bucket) {
                  const idx = bucket.indexOf(evt);
                  if (idx !== -1) bucket.splice(idx, 1);
                  if (bucket.length === 0) runEventsByRunId.delete(evt.run_id);
                }
              }
              txState = null;
            }
            releaseAllLocks();
            return { rows: [] };
          }
          if (upper.includes('FOR UPDATE') && Array.isArray(params) && params[0]) {
            const releaseLock = await acquireRunLock(String(params[0]));
            heldReleases.push(releaseLock);
          }
          if (txState && upper.startsWith('INSERT INTO RUNS') && Array.isArray(params) && params[0]) {
            txState.createdRunIds.push(params[0]);
          }
          return executeQuery(sql, params, txState);
        },
        release() {
          txState = null;
          releaseAllLocks();
        },
      };
    },
    async end() {
      clearInterval(cleanupTimer);
    },
  };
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
    if (!activePool || cachedPoolUrl !== '__MOCK_POOL__') {
      console.warn('[AI Studio] DATABASE_URL not configured — using in-memory mock pool');
      activePool = createMockPool();
      cachedPoolUrl = '__MOCK_POOL__';
    }
    return activePool;
  }

  if (!activePool || cachedPoolUrl !== config.databaseUrl) {
    activePool = new Pool({
      connectionString: config.databaseUrl,
      ssl: shouldUseSsl(config.databaseUrl, config.dbSsl),
      max: 10,
      connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 30000,
      statement_timeout: 15000,
      query_timeout: 15000,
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
