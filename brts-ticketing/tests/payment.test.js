const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { start, api, login, gateway, journey } = require('./helpers');

let ctx, token;
before(async () => { ctx = await start(); token = await login(ctx.base); });
after(async () => { await ctx.close(); });
beforeEach(() => gateway.reset());

const pay = (key, body = journey, t = token) => api(ctx.base, 'POST', '/journey/pay', { token: t, key, body });

test('AC5: successful payment confirms booking', async () => {
  const r = await pay('key-success-1');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.booking_status, 'CONFIRMED');
  assert.strictEqual(r.body.fare_paise, 2000);
});

test('same Idempotency-Key never charges twice', async () => {
  const a = await pay('key-replay-001');
  const b = await pay('key-replay-001');
  assert.strictEqual(b.status, 200);
  assert.strictEqual(a.body.payment_id, b.body.payment_id);
  assert.strictEqual(gateway.stats().chargeCalls, 1);
});

test('gateway declines -> 402, no confirmation', async () => {
  gateway.setMode('fail');
  const r = await pay('key-declined-1');
  assert.strictEqual(r.status, 402);
  assert.strictEqual(r.body.error.code, 'PaymentFailedError');
});

test('timeout -> 202, retry same key verifies and does NOT charge again', async () => {
  gateway.setMode('timeout');
  const first = await pay('key-timeout-01');
  assert.strictEqual(first.status, 202);
  assert.strictEqual(first.body.status, 'PENDING');

  gateway.setMode('success');
  const retry = await pay('key-timeout-01');
  assert.strictEqual(retry.status, 200);
  assert.strictEqual(retry.body.payment_status, 'SUCCESS');
  assert.strictEqual(gateway.stats().chargeCalls, 1);
});

test('missing Idempotency-Key -> 400', async () => {
  const r = await pay(undefined);
  assert.strictEqual(r.status, 400);
});

test('bad payment_method -> 400, unauthenticated -> 401', async () => {
  assert.strictEqual((await pay('key-method-01', { ...journey, payment_method: 'BITCOIN' })).status, 400);
  assert.strictEqual((await pay('key-noauth-01', journey, null)).status, 401);
});

test("another user cannot reuse someone else's key", async () => {
  await pay('key-owner-001');
  const bob = await login(ctx.base, 'bob');
  const r = await pay('key-owner-001', journey, bob);
  assert.strictEqual(r.status, 400);
});
