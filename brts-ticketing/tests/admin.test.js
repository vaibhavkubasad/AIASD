const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const { start, api, login, gateway, journey } = require('./helpers');

let ctx, adminTok, userTok;
before(async () => {
  ctx = await start();
  adminTok = await login(ctx.base, 'admin');
  userTok = await login(ctx.base, 'alice');
});
after(async () => { await ctx.close(); });
beforeEach(() => gateway.reset());

const manage = (id, body, t = adminTok) => api(ctx.base, 'POST', `/admin/route/${id}`, { token: t, body });

test('normal user cannot manage routes (403)', async () => {
  const r = await manage('R9', { action: 'ADD', details: { route_name: 'X' } }, userTok);
  assert.strictEqual(r.status, 403);
  assert.strictEqual(r.body.error.code, 'UnauthorizedAdminError');
});

test('AC7: admin adds route with stops and fare, passenger can book on it', async () => {
  const r = await manage('R2', {
    action: 'ADD',
    details: {
      route_name: 'Second Route',
      stops: [{ stop_id: 'S4', stopname: 'Four' }, { stop_id: 'S5', stopname: 'Five' }],
      fares: [{ source_id: 'S4', dest_id: 'S5', amount_paise: 700 }],
    },
  });
  assert.strictEqual(r.status, 200);
  const f = await api(ctx.base, 'POST', '/journey/fare', { token: userTok, body: { source_stop_id: 'S4', dest_stop_id: 'S5', passenger_count: 3 } });
  assert.strictEqual(f.body.fare_paise, 2100);
});

test('AC7: admin updates fare', async () => {
  const r = await manage('R2', { action: 'UPDATE', details: { fares: [{ source_id: 'S4', dest_id: 'S5', amount_paise: 900 }] } });
  assert.strictEqual(r.status, 200);
  const f = await api(ctx.base, 'POST', '/journey/fare', { token: userTok, body: { source_stop_id: 'S4', dest_stop_id: 'S5', passenger_count: 1 } });
  assert.strictEqual(f.body.fare_paise, 900);
});

test('duplicate ADD -> 409, bad details -> 400, unknown action -> 409, missing route -> 404', async () => {
  assert.strictEqual((await manage('R2', { action: 'ADD', details: { route_name: 'again' } })).status, 409);
  assert.strictEqual((await manage('R3', { action: 'ADD', details: { route_name: '' } })).status, 400);
  assert.strictEqual((await manage('R3', { action: 'ADD', details: { route_name: 'x', fares: [{ source_id: 'A', dest_id: 'B', amount_paise: 1.5 }] } })).status, 400);
  assert.strictEqual((await manage('R2', { action: 'EXPLODE' })).status, 409);
  assert.strictEqual((await manage('NOPE', { action: 'REMOVE' })).status, 404);
});

test('failed ADD rolls back everything (no half-created route)', { skip: !process.env.TEST_DATABASE_URL && 'pg-mem ignores ROLLBACK; run npm run test:pg' }, async () => {
  const r = await manage('R5', {
    action: 'ADD',
    details: {
      route_name: 'Broken',
      stops: [{ stop_id: 'S7', stopname: 'Seven' }],
      fares: [{ source_id: 'S7', dest_id: 'GHOST', amount_paise: 100 }],
    },
  });
  assert.strictEqual(r.status, 404); // StopNotFoundError
  assert.strictEqual((await manage('R5', { action: 'REMOVE' })).status, 404); // route not left behind
});

test('REMOVE unused route = hard delete', async () => {
  const r = await manage('R2', { action: 'REMOVE' });
  assert.strictEqual(r.body.soft_deleted, false);
  const f = await api(ctx.base, 'POST', '/journey/fare', { token: userTok, body: { source_stop_id: 'S4', dest_stop_id: 'S5', passenger_count: 1 } });
  assert.strictEqual(f.status, 400);
});

test('REMOVE used route = soft delete, old ticket unchanged, no new bookings', async () => {
  const p = await api(ctx.base, 'POST', '/journey/pay', { token: userTok, key: 'admin-pay-001', body: journey });
  const t1 = await api(ctx.base, 'POST', '/ticket', { token: userTok, body: { payment_id: p.body.payment_id } });

  await manage('R1', { action: 'UPDATE', details: { stops: [{ stop_id: 'S1', stopname: 'Renamed' }], fares: [{ source_id: 'S1', dest_id: 'S2', amount_paise: 9999 }] } });
  const r = await manage('R1', { action: 'REMOVE' });
  assert.strictEqual(r.body.soft_deleted, true);

  const t2 = await api(ctx.base, 'POST', '/ticket', { token: userTok, body: { payment_id: p.body.payment_id } });
  assert.deepStrictEqual(t2.body.ticket, t1.body.ticket); // snapshot untouched
  assert.strictEqual(t2.body.ticket.source_stop.stopname, 'Stop One');
  assert.strictEqual(t2.body.ticket.fare_paise, 2000);

  const book = await api(ctx.base, 'POST', '/journey/fare', { token: userTok, body: { source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: 1 } });
  assert.strictEqual(book.status, 400);
});
