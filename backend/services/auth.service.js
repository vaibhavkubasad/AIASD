const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const userRepo = require('../repositories/user.repo');
const revokedRepo = require('../repositories/revoked.repo');
const sessionRepo = require('../repositories/session.repo');
const audit = require('../repositories/audit.repo');
const { newUuid } = require('../utils/uuid');
const {
  CardAuthenticationError, InvalidRequestError, UnauthorizedAdminError,
} = require('../errors');

// compared against when user is unknown, so response time does not reveal user existence
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', config.BCRYPT_ROUNDS);

// FR0
async function registerUser({ user_id, password, name, phone }) {
  if (await userRepo.exists(user_id)) throw new InvalidRequestError('User ID not available');
  const password_hash = await bcrypt.hash(password, config.BCRYPT_ROUNDS);
  try {
    await userRepo.insert({ user_id, name, phone, password_hash, role: 'USER' });
  } catch (e) {
    if (e.code === '23505') throw new InvalidRequestError('User ID not available'); // race
    throw e;
  }
  return { user_id };
}

// AC0, AC1: one generic error for unknown ID and wrong password
async function login(user_id, password) {
  const user = await userRepo.find(user_id);
  const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
  if (!user || !ok) {
    await audit.safeLog('LOGIN_FAIL', null, { user_id: String(user_id).slice(0, 64) });
    throw new CardAuthenticationError(config.GENERIC_LOGIN_ERROR);
  }
  const claims = { sub: user.user_id, role: user.role, jti: newUuid() };
  const token = jwt.sign(claims, config.JWT_SECRET, { algorithm: 'HS256', expiresIn: config.ACCESS_TTL_SEC });
  return { access_token: token, token_type: 'Bearer', expires_in: config.ACCESS_TTL_SEC };
}

// AC2, AC3
async function authenticateUser(authHeader) {
  const m = /^Bearer (.+)$/i.exec(authHeader || '');
  if (!m) throw new CardAuthenticationError('Please log in');
  let claims;
  try {
    claims = jwt.verify(m[1], config.JWT_SECRET, { algorithms: ['HS256'] }); // signature + expiry
  } catch (_) {
    throw new CardAuthenticationError('Session expired, log in');
  }
  if (await revokedRepo.contains(claims.jti)) throw new CardAuthenticationError('Session ended, log in');
  return claims;
}

// AC7: role from verified token AND matched to DB
async function authorizeAdmin(authHeader) {
  const claims = await authenticateUser(authHeader);
  const user = await userRepo.find(claims.sub);
  if (claims.role !== 'ADMIN' || !user || user.role !== 'ADMIN') throw new UnauthorizedAdminError();
  return claims;
}

// AC3
async function logout(claims) {
  try {
    await revokedRepo.add(claims.jti, new Date(claims.exp * 1000));
  } catch (e) {
    if (e.code !== '23505') throw e; // already revoked
  }
  await sessionRepo.clear(claims.jti); // PIN-verified flag dies with the session
}

module.exports = { registerUser, login, authenticateUser, authorizeAdmin, logout };
