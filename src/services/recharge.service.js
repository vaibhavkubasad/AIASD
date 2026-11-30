const config = require('../config');
const gateway = require('../config/gateway');
const { withTransaction } = require('../config/db');
const cardRepo = require('../repositories/card.repo');
const audit = require('../repositories/audit.repo');
const {
  InvalidRequestError, InvalidRechargeAmountError, RechargeFailedError, RechargeStatusVerificationError,
} = require('../errors');

const KEY_RE = /^[A-Za-z0-9_-]{8,128}$/;

// balance changes ONLY here, once per transaction_id, inside a DB transaction
async function creditOnce(transactionId, cardId, amountPaise) {
  return withTransaction(async (db) => {
    const rec = await cardRepo.getRechargeForUpdate(transactionId, db);
    if (rec.recharge_status === 'SUCCESS') {
      const card = await cardRepo.get(cardId, db);
      return { transaction_id: transactionId, card_id: cardId, amount_paise: amountPaise, balance_paise: card.balance_paise, recharge_status: 'SUCCESS' };
    }
    await cardRepo.updateRecharge(transactionId, 'SUCCESS', db);
    const balance = await cardRepo.addBalance(cardId, amountPaise, db); // atomic balance = balance + amt
    await audit.log('RECHARGE_SUCCESS', null, { transaction_id: transactionId, card_id: cardId, amount_paise: amountPaise }, db);
    return { transaction_id: transactionId, card_id: cardId, amount_paise: amountPaise, balance_paise: balance, recharge_status: 'SUCCESS' };
  });
}

async function verifyRecharge(rec) {
  let status;
  try {
    status = await gateway.query(rec.transaction_id);
  } catch (_) {
    throw new RechargeStatusVerificationError();
  }
  if (status === 'SUCCESS') return creditOnce(rec.transaction_id, rec.card_id, rec.amount_paise);
  if (status === 'FAILED') {
    await cardRepo.updateRecharge(rec.transaction_id, 'FAILED');
    throw new RechargeFailedError();
  }
  throw new RechargeStatusVerificationError();
}

async function handleExisting(existing, cardId) {
  if (existing.card_id !== cardId) throw new InvalidRequestError('Idempotency-Key already used');
  if (existing.recharge_status === 'SUCCESS') {
    const card = await cardRepo.get(cardId);
    return { transaction_id: existing.transaction_id, card_id: cardId, amount_paise: existing.amount_paise, balance_paise: card.balance_paise, recharge_status: 'SUCCESS' }; // no 2nd credit
  }
  if (existing.recharge_status === 'PENDING' || existing.recharge_status === 'UNCERTAIN') return verifyRecharge(existing);
  throw new RechargeFailedError(); // FAILED: use a new key to retry
}

// US7 / AC9 (caller already: hours ok, logged in, owns card, PIN verified this session)
async function rechargeCard({ claims, card_id, amount_paise, idempotencyKey }) {
  if (typeof idempotencyKey !== 'string' || !KEY_RE.test(idempotencyKey)) {
    throw new InvalidRequestError('Valid Idempotency-Key header required');
  }
  const existing = await cardRepo.findRecharge(idempotencyKey);
  if (existing) return handleExisting(existing, card_id);

  if (!Number.isInteger(amount_paise) || amount_paise < config.RECHARGE_MIN_PAISE || amount_paise > config.RECHARGE_MAX_PAISE) {
    throw new InvalidRechargeAmountError();
  }

  try {
    await cardRepo.insertRecharge({
      transaction_id: idempotencyKey, card_id, amount_paise, recharge_status: 'PENDING',
    });
  } catch (e) {
    if (e.code === '23505') { // UNIQUE(transaction_id): concurrent replay
      const again = await cardRepo.findRecharge(idempotencyKey);
      if (again) return handleExisting(again, card_id);
    }
    throw e;
  }

  let result;
  try {
    result = await gateway.charge(idempotencyKey, amount_paise, { timeoutMs: config.BOOKING_TIMEOUT_MS });
  } catch (_) {
    await cardRepo.updateRecharge(idempotencyKey, 'UNCERTAIN');
    throw new RechargeStatusVerificationError(); // balance untouched
  }
  if (result.status !== 'SUCCESS') {
    await cardRepo.updateRecharge(idempotencyKey, 'FAILED');
    await audit.safeLog('RECHARGE_FAILED', claims.sub, { transaction_id: idempotencyKey, card_id });
    throw new RechargeFailedError();
  }
  return creditOnce(idempotencyKey, card_id, amount_paise);
}

module.exports = { rechargeCard };
