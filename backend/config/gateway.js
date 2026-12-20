/**
 * Payment gateway client (MOCK).
 * Replace charge()/query() bodies with the real gateway SDK (Razorpay, PayU, ...).
 * Contract the services rely on:
 *   charge(id, amountPaise, { method, timeoutMs }) -> { status: 'SUCCESS' | 'FAILED' }
 *       throws on timeout / network error  (service marks UNCERTAIN)
 *   query(id) -> 'SUCCESS' | 'FAILED' | other (unknown / pending)
 * charge() must be idempotent per id on the gateway side.
 */
const config = require('./index');

class GatewayTimeoutError extends Error {
  constructor() { super('Gateway timeout'); this.name = 'GatewayTimeoutError'; }
}

const txns = new Map();
let mode = 'success'; // success | fail | timeout | query-fail  (tests flip this)
let chargeCalls = 0;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new GatewayTimeoutError()), ms);
    promise.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); }
    );
  });
}

async function doCharge(id) {
  chargeCalls += 1;
  if (txns.has(id)) return { status: txns.get(id) };
  if (mode === 'fail') {
    txns.set(id, 'FAILED');
    return { status: 'FAILED' };
  }
  txns.set(id, 'SUCCESS');
  if (mode === 'timeout') return new Promise(() => {}); // money taken, reply lost
  return { status: 'SUCCESS' };
}

module.exports = {
  GatewayTimeoutError,
  charge(id, amountPaise, { timeoutMs = config.BOOKING_TIMEOUT_MS } = {}) {
    return withTimeout(doCharge(id), timeoutMs);
  },
  async query(id) {
    if (mode === 'query-fail') throw new Error('gateway unreachable');
    return txns.get(id) || 'NOT_FOUND';
  },
  // test helpers
  setMode(m) { mode = m; },
  stats() { return { chargeCalls }; },
  reset() { txns.clear(); chargeCalls = 0; mode = 'success'; },
};
