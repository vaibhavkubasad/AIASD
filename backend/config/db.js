const config = require('./index');

let pool;
if (config.NODE_ENV === 'test' && !process.env.TEST_DATABASE_URL) {
  // in-memory Postgres for quick tests (no server needed).
  // NOTE: pg-mem ignores ROLLBACK, so use TEST_DATABASE_URL (real Postgres) for transaction tests.
  const { newDb } = require('pg-mem');
  const { Pool } = newDb().adapters.createPg();
  pool = new Pool();
} else {
  const { Pool } = require('pg');
  const connectionString = process.env.TEST_DATABASE_URL || config.DATABASE_URL;
  pool = new Pool({
    connectionString,
    ssl: connectionString && connectionString.includes('supabase')
      ? { rejectUnauthorized: false }
      : undefined,
  });
}

// run fn(client) inside BEGIN/COMMIT, ROLLBACK on any error
async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, withTransaction };
