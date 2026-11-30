const { pool } = require('../config/db');

exports.contains = async (jti, db = pool) =>
  (await db.query('SELECT 1 FROM revoked_tokens WHERE jti = $1', [jti])).rows.length > 0;

exports.add = async (jti, expiresAt, db = pool) => {
  await db.query('INSERT INTO revoked_tokens (jti, expires_at) VALUES ($1, $2)', [jti, expiresAt]);
};

exports.purgeExpired = async (db = pool) => {
  await db.query('DELETE FROM revoked_tokens WHERE expires_at < now()');
  await db.query('DELETE FROM session_card_verifications WHERE expires_at < now()');
};
