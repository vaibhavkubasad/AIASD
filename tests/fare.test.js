const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { start, api, login } = require('./helpers'); // sets env first
const config = require('../src/config');

let ctx, token;
before(async () => { ctx = await start(); token = await login(ctx.base); });
after(async () => { await ctx.close(); });

const fare = (body) => api(ctx.base, 'POST', '/journey/fare', { token, body });

test('AC4: valid stops show fare (paise x passengers)', async () => {
  const r = await fare({ source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: 2 });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.fare_paise, 2000);
});

test('same stop -> 400 SameStopError', async () => {
  const r = await fare({ source_stop_id: 'S1', dest_stop_id: 'S1', passenger_count: 1 });
  assert.strictEqual(r.status, 400);
  assert.strictEqual(r.body.error.code, 'SameStopError');
});

test('unknown stop -> 400 InvalidStopError', async () => {
  const r = await fare({ source_stop_id: 'S1', dest_stop_id: 'NOPE', passenger_count: 1 });
  assert.strictEqual(r.body.error.code, 'InvalidStopError');
});

test('bad passenger count -> 400 (0, 11, 1.5)', async () => {
  for (const n of [0, 11, 1.5, '2']) {
    const r = await fare({ source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: n });
    assert.strictEqual(r.status, 400);
    assert.strictEqual(r.body.error.code, 'InvalidPassengerCountError');
  }
});

test('no fare for pair -> 404 FareUnavailableError', async () => {
  const r = await fare({ source_stop_id: 'S2', dest_stop_id: 'S1', passenger_count: 1 });
  assert.strictEqual(r.status, 404);
  assert.strictEqual(r.body.error.code, 'FareUnavailableError');
});

test('NFR3: outside 6am-10pm -> 503', async () => {
  const saved = [config.ENFORCE_HOURS, config.OPEN_TIME, config.CLOSE_TIME];
  config.ENFORCE_HOURS = true; config.OPEN_TIME = '00:00'; config.CLOSE_TIME = '00:00'; // never open
  try {
    const r = await fare({ source_stop_id: 'S1', dest_stop_id: 'S2', passenger_count: 1 });
    assert.strictEqual(r.status, 503);
  } finally {
    [config.ENFORCE_HOURS, config.OPEN_TIME, config.CLOSE_TIME] = saved;
  }
});
