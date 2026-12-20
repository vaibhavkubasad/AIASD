const { test, before } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { PassThrough } = require('node:stream');
const jwt = require('jsonwebtoken');

// App & database setup
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.ENFORCE_HOURS = 'false';
process.env.BOOKING_TIMEOUT_MS = '150';
process.env.BCRYPT_ROUNDS = '4';

const app = require('../src/app');
const { runMigrations } = require('../db/migrate');
const userRepo = require('../src/repositories/user.repo');
const bcrypt = require('bcryptjs');

const PW = 'Passw0rd!x';

// In-process HTTP dispatcher to avoid sandbox TCP socket EACCES
function dispatch(method, url, { body, headers = {} } = {}) {
  return new Promise((resolve) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;

    let payload = null;
    if (body !== undefined) {
      payload = Buffer.from(JSON.stringify(body));
    }

    req.headers = {
      'content-type': 'application/json',
      ...(payload ? { 'content-length': String(payload.length) } : {}),
      ...headers,
    };

    const res = new http.ServerResponse(req);
    const chunks = [];
    res.write = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return true;
    };
    res.end = (chunk) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try { json = JSON.parse(text); } catch (_) {}
      resolve({ status: res.statusCode, body: json || text });
    };

    app(req, res);

    if (payload) {
      req.push(payload);
    }
    req.push(null);
  });
}

before(async () => {
  await runMigrations();
  await userRepo.insert({ user_id: 'alice', password_hash: bcrypt.hashSync(PW, 4), role: 'USER' });
  await userRepo.insert({ user_id: 'admin', password_hash: bcrypt.hashSync(PW, 4), role: 'ADMIN' });
});

test('TC-LOGIN-01 (Positive): Valid credentials successfully return JWT access token', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: 'alice', password: PW },
  });

  assert.strictEqual(res.status, 200);
  assert.ok(res.body.access_token, 'access_token must be present');
  assert.strictEqual(res.body.token_type, 'Bearer');
  assert.strictEqual(typeof res.body.expires_in, 'number');
});

test('TC-LOGIN-02 & TC-LOGIN-03 (Security): Bad password and unknown user return IDENTICAL generic error', async () => {
  const wrongPassRes = await dispatch('POST', '/auth/login', {
    body: { user_id: 'alice', password: 'IncorrectPassword!99' },
  });

  const unknownUserRes = await dispatch('POST', '/auth/login', {
    body: { user_id: 'non_existent_user_999', password: PW },
  });

  assert.strictEqual(wrongPassRes.status, 401);
  assert.strictEqual(unknownUserRes.status, 401);
  assert.deepStrictEqual(
    wrongPassRes.body,
    unknownUserRes.body,
    'Error response for wrong password and unknown user must be indistinguishable'
  );
  assert.strictEqual(wrongPassRes.body.error.message, 'Invalid user ID or password');
});

test('TC-LOGIN-04 (Boundary): Missing password field is rejected', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: 'alice' },
  });

  assert.strictEqual(res.status, 400);
  assert.ok(res.body.error);
});

test('TC-LOGIN-05 (Boundary): Missing user_id field is rejected', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { password: PW },
  });

  assert.strictEqual(res.status, 400);
  assert.ok(res.body.error);
});

test('TC-LOGIN-06 (Boundary): Empty payload strings are rejected with authentication error', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: '', password: '' },
  });

  assert.strictEqual(res.status, 401);
  assert.strictEqual(res.body.error.message, 'Invalid user ID or password');
});

test('TC-LOGIN-07 (Security): Non-string types are rejected by schema validation', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: 12345, password: { nested: 'exploit' } },
  });

  assert.strictEqual(res.status, 400);
});

test('TC-LOGIN-08 (Claims): Access token contains correct claims (sub, role, jti, exp)', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: 'alice', password: PW },
  });

  assert.strictEqual(res.status, 200);
  const decoded = jwt.decode(res.body.access_token);

  assert.strictEqual(decoded.sub, 'alice');
  assert.strictEqual(decoded.role, 'USER');
  assert.ok(decoded.jti, 'jti claim must exist for revocation tracking');
  assert.ok(decoded.exp > Math.floor(Date.now() / 1000), 'exp claim must be in the future');
});

test('TC-LOGIN-FAIL-01 (Deliberate Failure): Expects specific error message for non-existent user', async () => {
  const res = await dispatch('POST', '/auth/login', {
    body: { user_id: 'non_existent_user_999', password: PW },
  });

  // This will FAIL: System correctly returns "Invalid user ID or password" (AC1 generic error)
  // but this test incorrectly expects "User does not exist"
  assert.strictEqual(res.body.error.message, 'User does not exist');
});

