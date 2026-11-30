// shared test setup: env, in-memory DB, seed data, tiny HTTP client

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.ENFORCE_HOURS = 'false';
process.env.BOOKING_TIMEOUT_MS = '150';
process.env.BCRYPT_ROUNDS = '4';

const bcrypt = require('bcryptjs');
const app = require('../src/app');
const gateway = require('../src/config/gateway');
const { runMigrations } = require('../db/migrate');
const userRepo = require('../src/repositories/user.repo');
const routeRepo = require('../src/repositories/route.repo');
const stopRepo = require('../src/repositories/stop.repo');
const fareRepo = require('../src/repositories/fare.repo');
const cardRepo = require('../src/repositories/card.repo');

const PW = 'Passw0rd!x';
const h = (s) => bcrypt.hashSync(s, 4);

async function start() {
  if (process.env.TEST_DATABASE_URL) { // real Postgres: wipe schema so every file starts clean
    const { pool } = require('../src/config/db');
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  await runMigrations();
  await userRepo.insert({ user_id: 'alice', password_hash: h(PW), role: 'USER' });
  await userRepo.insert({ user_id: 'bob', password_hash: h(PW), role: 'USER' });
  await userRepo.insert({ user_id: 'admin', password_hash: h(PW), role: 'ADMIN' });
  await cardRepo.insertCard({ card_id: 'C1', user_id: 'alice', card_last4: '1111', pin_hash: h('1234') });
  await cardRepo.insertCard({ card_id: 'C2', user_id: 'bob', card_last4: '2222', pin_hash: h('4321') });
  await routeRepo.insert('R1', 'Test Route');
  for (const [id, n] of [['S1', 'Stop One'], ['S2', 'Stop Two'], ['S3', 'Stop Three']]) {
    await stopRepo.insert({ stop_id: id, route_id: 'R1', stopname: n });
  }
  await fareRepo.insert({ source_id: 'S1', dest_id: 'S2', amount_paise: 1000 });
  await fareRepo.insert({ source_id: 'S1', dest_id: 'S3', amount_paise: 2500 });
  gateway.reset();

  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: () => new Promise((r) => server.close(r)) };
}

async function api(base, method, path, { token, body, key } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  try { json = await res.json(); } catch (_) { /* no body */ }
  return { status: res.status, body: json };
}

async function login(base, user_id = 'alice') {
  const r = await api(base, 'POST', '/auth/login', { body: { user_id, password: PW } });
  return r.body.access_token;
}

const journey = { source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: 2, payment_method: 'UPI' };

module.exports = { start, api, login, gateway, PW, journey };


