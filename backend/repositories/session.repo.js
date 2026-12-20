const { pool } = require('../config/db');

// PIN-verified flag lives per session (jti) + card
exports.markCardVerified = async (jti, cardId, expiresAt, db = pool) => {
  await db.query('DELETE FROM session_card_verifications WHERE jti = $1 AND card_id = $2', [jti, cardId]);
  await db.query(
    'INSERT INTO session_card_verifications (jti, card_id, expires_at) VALUES ($1, $2, $3)',
    [jti, cardId, expiresAt]
  );
};

exports.isCardVerified = async (jti, cardId, db = pool) =>
  (await db.query(
    'SELECT 1 FROM session_card_verifications WHERE jti = $1 AND card_id = $2 AND expires_at > now()',
    [jti, cardId]
  )).rows.length > 0;

exports.clear = async (jti, db = pool) => {
  await db.query('DELETE FROM session_card_verifications WHERE jti = $1', [jti]);
};
