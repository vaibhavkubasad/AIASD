const { pool } = require('../config/db');

exports.insertCard = async (c, db = pool) => {
  await db.query(
    `INSERT INTO cards (card_id, user_id, card_last4, card_status, pin_hash, balance_paise)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [c.card_id, c.user_id, c.card_last4, c.card_status || 'ACTIVE', c.pin_hash, c.balance_paise || 0]
  );
};

exports.get = async (cardId, db = pool) =>
  (await db.query('SELECT * FROM cards WHERE card_id = $1', [cardId])).rows[0] || null;

// atomic; returns the new failure count
exports.incrementPinFailures = async (cardId, db = pool) =>
  (await db.query(
    'UPDATE cards SET pin_failures = pin_failures + 1 WHERE card_id = $1 RETURNING pin_failures', [cardId]
  )).rows[0].pin_failures;

// lock and clear the counter so the user gets fresh attempts after the lock ends
exports.lockPin = async (cardId, until, db = pool) => {
  await db.query('UPDATE cards SET pin_locked_until = $2, pin_failures = 0 WHERE card_id = $1', [cardId, until]);
};

exports.resetPinFailures = async (cardId, db = pool) => {
  await db.query('UPDATE cards SET pin_failures = 0, pin_locked_until = NULL WHERE card_id = $1', [cardId]);
};

exports.findRecharge = async (transactionId, db = pool) =>
  (await db.query('SELECT * FROM card_recharges WHERE transaction_id = $1', [transactionId])).rows[0] || null;

exports.getRechargeForUpdate = async (transactionId, db = pool) =>
  (await db.query('SELECT * FROM card_recharges WHERE transaction_id = $1 FOR UPDATE', [transactionId])).rows[0] || null;

exports.insertRecharge = async (r, db = pool) => {
  await db.query(
    'INSERT INTO card_recharges (transaction_id, card_id, amount_paise, recharge_status) VALUES ($1, $2, $3, $4)',
    [r.transaction_id, r.card_id, r.amount_paise, r.recharge_status]
  );
};

exports.updateRecharge = async (transactionId, status, db = pool) => {
  await db.query(
    'UPDATE card_recharges SET recharge_status = $2, updated_at = now() WHERE transaction_id = $1', [transactionId, status]
  );
};

// balance = balance + amount, atomic in SQL; returns new balance
exports.addBalance = async (cardId, amountPaise, db = pool) =>
  (await db.query(
    'UPDATE cards SET balance_paise = balance_paise + $2 WHERE card_id = $1 RETURNING balance_paise', [cardId, amountPaise]
  )).rows[0].balance_paise;
