const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { start, api, login, gateway, journey } = require('./helpers');

let ctx, token;
before(async () => { ctx = await start(); token = await login(ctx.base); });
after(async () => { await ctx.close(); });
beforeEach(() => gateway.reset());

const pay = (key) => api(ctx.base, 'POST', '/journey/pay', { token, key, body: journey });
const ticket = (payment_id, t = token) => api(ctx.base, 'POST', '/ticket', { token: t, body: { payment_id } });

test('AC6: ticket has id, source, destination, date, time, passenger count, fare', async () => {
  const p = await pay('tkt-key-0001');
  const r = await ticket(p.body.payment_id);
  assert.strictEqual(r.status, 200);
  const t = r.body.ticket;
  assert.match(t.ticket_id, /^TKT-[0-9A-F]{10}$/);
  assert.strictEqual(t.source_stop.stopname, 'Stop One');
  assert.strictEqual(t.destination_stop.stopname, 'Stop Two');
  assert.match(t.date, /^\d{4}-\d{2}-\d{2}$/);
  assert.match(t.time, /^\d{2}:\d{2}:\d{2}$/);
  assert.strictEqual(t.passenger_count, 2);
  assert.strictEqual(t.fare_paise, 2000);
});

test('one ticket per payment (same ticket on repeat)', async () => {
  const p = await pay('tkt-key-0002');
  const a = await ticket(p.body.payment_id);
  const b = await ticket(p.body.payment_id);
  assert.strictEqual(a.body.ticket.ticket_id, b.body.ticket.ticket_id);
});

test("other user's payment looks like not found", async () => {
  const p = await pay('tkt-key-0003');
  const bob = await login(ctx.base, 'bob');
  assert.strictEqual((await ticket(p.body.payment_id, bob)).status, 404);
});

test('no ticket while payment outcome unknown (202), ticket after verify', async () => {
  gateway.setMode('timeout');
  assert.strictEqual((await pay('tkt-key-0004')).status, 202);
  gateway.setMode('query-fail');
  const { pool } = require('../src/config/db');
  const row = (await pool.query("SELECT payment_id FROM payments WHERE request_id = 'tkt-key-0004'")).rows[0];
  assert.strictEqual((await ticket(row.payment_id)).status, 202);
  gateway.setMode('success');
  assert.strictEqual((await ticket(row.payment_id)).status, 200);
});

test('declined payment -> no ticket (402)', async () => {
  gateway.setMode('fail');
  await pay('tkt-key-0005');
  const { pool } = require('../src/config/db');
  const row = (await pool.query("SELECT payment_id FROM payments WHERE request_id = 'tkt-key-0005'")).rows[0];
  assert.strictEqual((await ticket(row.payment_id)).status, 402);
});

test('unauthenticated -> 401', async () => {
  assert.strictEqual((await ticket('x', null)).status, 401);
});
