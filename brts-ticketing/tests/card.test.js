const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { start, api, login, gateway } = require('./helpers');

let ctx, alice, bob;
before(async () => {
  ctx = await start();
  alice = await login(ctx.base, 'alice');
  bob = await login(ctx.base, 'bob');
});
after(async () => { await ctx.close(); });
beforeEach(() => gateway.reset());

const verify = (id, pin, t) => api(ctx.base, 'POST', `/card/${id}/verify-pin`, { token: t, body: { pin } });
const balance = (id, t) => api(ctx.base, 'GET', `/card/${id}/balance`, { token: t });
const recharge = (id, amount, key, t) => api(ctx.base, 'POST', `/card/${id}/recharge`, { token: t, key, body: { amount_paise: amount } });

test('balance / recharge need PIN verified first', async () => {
  const b = await balance('C1', alice);
  assert.strictEqual(b.status, 401);
  assert.match(b.body.error.message, /Verify PIN/);
  assert.strictEqual((await recharge('C1', 50000, 'card-key-0001', alice)).status, 401);
});

test('AC8: correct PIN grants access for this session, balance masked card', async () => {
  assert.strictEqual((await verify('C1', '1234', alice)).status, 200);
  const b = await balance('C1', alice);
  assert.strictEqual(b.status, 200);
  assert.strictEqual(b.body.balance_paise, 0);
  assert.strictEqual(b.body.card_last4, '1111');
  assert.ok(!('pin_hash' in b.body));
});

test('AC9: recharge updates balance; replay of same key credits once', async () => {
  const a = await recharge('C1', 50000, 'card-key-0002', alice);
  assert.strictEqual(a.status, 200);
  assert.strictEqual(a.body.balance_paise, 50000);
  const b = await recharge('C1', 50000, 'card-key-0002', alice);
  assert.strictEqual(b.body.balance_paise, 50000);
  assert.strictEqual((await balance('C1', alice)).body.balance_paise, 50000);
  assert.strictEqual(gateway.stats().chargeCalls, 1);
});

test('recharge amount limits (min 200, max 1000 rupees) and non-integer', async () => {
  for (const amt of [19999, 100001, 250.5, '50000']) {
    const r = await recharge('C1', amt, `card-bad-${String(amt).replace('.', '_')}-xx`, alice);
    assert.strictEqual(r.status, 400, `amount ${amt}`);
  }
});

test('recharge timeout -> 202, balance untouched; retry verifies and credits ONCE', async () => {
  const before = (await balance('C1', alice)).body.balance_paise;
  gateway.setMode('timeout');
  const first = await recharge('C1', 30000, 'card-key-timeout', alice);
  assert.strictEqual(first.status, 202);
  assert.strictEqual((await balance('C1', alice)).body.balance_paise, before);

  gateway.setMode('success');
  const retry = await recharge('C1', 30000, 'card-key-timeout', alice);
  assert.strictEqual(retry.status, 200);
  assert.strictEqual(retry.body.balance_paise, before + 30000);
  const again = await recharge('C1', 30000, 'card-key-timeout', alice);
  assert.strictEqual(again.body.balance_paise, before + 30000);
});

test('gateway decline -> 500 RechargeFailedError, balance untouched', async () => {
  const before = (await balance('C1', alice)).body.balance_paise;
  gateway.setMode('fail');
  const r = await recharge('C1', 30000, 'card-key-declined', alice);
  assert.strictEqual(r.status, 500);
  assert.strictEqual((await balance('C1', alice)).body.balance_paise, before);
});

test("card of another user -> 403, even with a PIN-verified session of your own", async () => {
  assert.strictEqual((await verify('C2', '4321', alice)).status, 403);
  assert.strictEqual((await balance('C2', alice)).status, 403);
});

test('PIN verified flag is per session: new login must verify again', async () => {
  const alice2 = await login(ctx.base, 'alice');
  assert.strictEqual((await balance('C1', alice2)).status, 401);
});

test('logout kills the verified flag with the token', async () => {
  const t = await login(ctx.base, 'alice');
  await verify('C1', '1234', t);
  await api(ctx.base, 'POST', '/auth/logout', { token: t });
  assert.strictEqual((await balance('C1', t)).status, 401);
});

test('3 wrong PINs lock the card; correct PIN refused while locked', async () => {
  for (let i = 0; i < 3; i++) {
    const r = await verify('C2', '0000', bob);
    assert.strictEqual(r.status, 401);
    assert.strictEqual(r.body.error.message, 'Invalid PIN');
  }
  const locked = await verify('C2', '4321', bob);
  assert.strictEqual(locked.status, 401);
  assert.strictEqual(locked.body.error.message, 'PIN locked');
});

test('bad PIN format -> 400', async () => {
  assert.strictEqual((await verify('C1', 'abcd', alice)).status, 400);
});
