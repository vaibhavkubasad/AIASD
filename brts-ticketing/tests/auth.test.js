const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { start, api, login, PW } = require('./helpers');

let ctx;
before(async () => { ctx = await start(); });
after(async () => { await ctx.close(); });

test('AC0: valid login issues access token', async () => {
  const r = await api(ctx.base, 'POST', '/auth/login', { body: { user_id: 'alice', password: PW } });
  assert.strictEqual(r.status, 200);
  assert.ok(r.body.access_token);
});

test('AC1: bad password and unknown user get the SAME generic error', async () => {
  const a = await api(ctx.base, 'POST', '/auth/login', { body: { user_id: 'alice', password: 'wrong-password' } });
  const b = await api(ctx.base, 'POST', '/auth/login', { body: { user_id: 'nobody', password: 'wrong-password' } });
  assert.strictEqual(a.status, 401);
  assert.deepStrictEqual(a.body, b.body);
  assert.strictEqual(a.body.error.message, 'Invalid user ID or password');
});

test('AC2: no token -> denied, asked to log in', async () => {
  const r = await api(ctx.base, 'POST', '/journey/fare', { body: { source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: 1 } });
  assert.strictEqual(r.status, 401);
  assert.match(r.body.error.message, /log in/i);
});

test('AC2: tampered token rejected', async () => {
  const t = await login(ctx.base);
  const r = await api(ctx.base, 'POST', '/ticket', { token: t.slice(0, -3) + 'abc', body: { payment_id: 'x' } });
  assert.strictEqual(r.status, 401);
});

test('AC3: logged-out token is rejected', async () => {
  const t = await login(ctx.base);
  assert.strictEqual((await api(ctx.base, 'POST', '/auth/logout', { token: t })).status, 200);
  const r = await api(ctx.base, 'POST', '/ticket', { token: t, body: { payment_id: 'x' } });
  assert.strictEqual(r.status, 401);
  assert.match(r.body.error.message, /ended/i);
});

test('register: ok, duplicate rejected, short password rejected, unknown field rejected', async () => {
  const ok = await api(ctx.base, 'POST', '/auth/register', { body: { user_id: 'carol', password: PW } });
  assert.strictEqual(ok.status, 201);
  assert.strictEqual((await api(ctx.base, 'POST', '/auth/register', { body: { user_id: 'carol', password: PW } })).status, 400);
  assert.strictEqual((await api(ctx.base, 'POST', '/auth/register', { body: { user_id: 'dave', password: 'short' } })).status, 400);
  assert.strictEqual((await api(ctx.base, 'POST', '/auth/register', { body: { user_id: 'erin', password: PW, role: 'ADMIN' } })).status, 400);
});

test('unlisted route denied by default', async () => {
  assert.strictEqual((await api(ctx.base, 'GET', '/nope')).status, 404);
});
