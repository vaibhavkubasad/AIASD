const bcrypt = require('bcryptjs');
const config = require('../config');
const cardRepo = require('../repositories/card.repo');
const userRepo = require('../repositories/user.repo');
const sessionRepo = require('../repositories/session.repo');
const audit = require('../repositories/audit.repo');
const {
  AppError, CardAuthenticationError, InvalidRequestError, UnauthorizedCardAccessError, CardRestrictedError,
} = require('../errors');

// card must belong to caller and be usable
async function loadOwnedCard(claims, cardId) {
  const card = await cardRepo.get(cardId);
  if (!card || card.user_id !== claims.sub) throw new UnauthorizedCardAccessError();
  if (card.card_status === 'BLOCKED' || card.card_status === 'EXPIRED') throw new CardRestrictedError();
  return card;
}

// US5 / AC8
async function verifyCardPin({ claims, card_id, pin }) {
  const card = await loadOwnedCard(claims, card_id);
  if (card.pin_locked_until && new Date(card.pin_locked_until) > new Date()) {
    throw new CardAuthenticationError('PIN locked');
  }
  if (typeof pin !== 'string' || !(await bcrypt.compare(pin, card.pin_hash))) {
    const failures = await cardRepo.incrementPinFailures(card_id);
    await audit.safeLog('PIN_FAIL', claims.sub, { card_id });
    if (failures >= config.MAX_PIN_ATTEMPTS) {
      await cardRepo.lockPin(card_id, new Date(Date.now() + config.PIN_LOCK_MINUTES * 60 * 1000));
      await audit.safeLog('PIN_LOCKED', claims.sub, { card_id });
    }
    throw new CardAuthenticationError('Invalid PIN');
  }
  await cardRepo.resetPinFailures(card_id);
  // verified for THIS session only
  await sessionRepo.markCardVerified(claims.jti, card_id, new Date(claims.exp * 1000));
  return { verified: true };
}

async function verifyCardPassword({ claims, card_id, password }) {
  const card = await loadOwnedCard(claims, card_id);
  const user = await userRepo.find(claims.sub);
  if (!user || typeof password !== 'string' || !(await bcrypt.compare(password, user.password_hash))) {
    await audit.safeLog('CARD_AUTH_FAIL', claims.sub, { card_id });
    throw new CardAuthenticationError('Invalid password');
  }
  await sessionRepo.markCardVerified(claims.jti, card_id, new Date(claims.exp * 1000));
  return { verified: true };
}

async function requireCardVerified(claims, cardId) {
  if (!(await sessionRepo.isCardVerified(claims.jti, cardId))) {
    throw new CardAuthenticationError('Verify PIN first');
  }
}

// US6
function viewBalance(card) {
  return { card_id: card.card_id, card_last4: card.card_last4, balance_paise: card.balance_paise };
}

// Register a new 10-digit Chigari card for the logged-in user (default PIN: 1234)
async function addCard({ claims, card_id }) {
  const existing = await cardRepo.get(card_id);
  if (existing) throw new InvalidRequestError('Card number already registered');
  const pin_hash = await bcrypt.hash('1234', config.BCRYPT_ROUNDS);
  try {
    await cardRepo.insertCard({
      card_id,
      user_id: claims.sub,
      card_last4: card_id.slice(-4),
      pin_hash,
      balance_paise: 0,
    });
  } catch (e) {
    if (e.code === '23505') throw new InvalidRequestError('A card is already linked to your account');
    if (e instanceof AppError) throw e;
    throw e;
  }
  return { card_id, card_last4: card_id.slice(-4), balance_paise: 0 };
}

module.exports = { addCard, loadOwnedCard, verifyCardPin, verifyCardPassword, requireCardVerified, viewBalance };
