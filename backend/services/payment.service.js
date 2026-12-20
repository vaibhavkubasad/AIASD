const config = require('../config');
const gateway = require('../config/gateway');
const { withTransaction } = require('../config/db');
const paymentRepo = require('../repositories/payment.repo');
const audit = require('../repositories/audit.repo');
const fareService = require('./fare.service');
const { newUuid } = require('../utils/uuid');
const {
  InvalidRequestError, PaymentFailedError, PaymentStatusVerificationError,
} = require('../errors');

const KEY_RE = /^[A-Za-z0-9_-]{8,128}$/;

function toResult(p) {
  return {
    booking_status: p.payment_status === 'SUCCESS' ? 'CONFIRMED' : p.payment_status,
    payment_id: p.payment_id,
    journey_id: p.journey_id,
    fare_paise: p.fare_paise,
    payment_method: p.payment_method,
    payment_status: p.payment_status,
  };
}

// outcome unknown -> ask the gateway, never charge again
async function verifyPaymentStatus(payment) {
  let status;
  try {
    status = await gateway.query(payment.payment_id);
  } catch (_) {
    throw new PaymentStatusVerificationError();
  }
  if (status !== 'SUCCESS' && status !== 'FAILED') throw new PaymentStatusVerificationError();
  await paymentRepo.updateStatus(payment.payment_id, status);
  if (status === 'FAILED') throw new PaymentFailedError();
  return { ...payment, payment_status: status };
}

async function handleExisting(existing, claims) {
  // a key belongs to its creator; never reveal another user's payment
  if (existing.user_id !== claims.sub) throw new InvalidRequestError('Idempotency-Key already used');
  if (existing.payment_status === 'PENDING' || existing.payment_status === 'UNCERTAIN') {
    return toResult(await verifyPaymentStatus(existing));
  }
  if (existing.payment_status === 'FAILED') throw new PaymentFailedError(); // use a new key to retry
  return toResult(existing);
}

// FR1 / AC5
async function processJourney({ claims, idempotencyKey, source_stop_id, dest_stop_id, passenger_count, payment_method }) {
  if (typeof idempotencyKey !== 'string' || !KEY_RE.test(idempotencyKey)) {
    throw new InvalidRequestError('Valid Idempotency-Key header required');
  }

  const existing = await paymentRepo.findByRequestId(idempotencyKey);
  if (existing) return handleExisting(existing, claims);

  if (!config.PAYMENT_METHODS.includes(payment_method)) throw new InvalidRequestError('Unsupported payment_method');
  await fareService.validateJourney(source_stop_id, dest_stop_id, passenger_count);
  const fare_paise = await fareService.calculateFare(source_stop_id, dest_stop_id, passenger_count);

  const payment_id = newUuid();
  const journey_id = newUuid();
  let payment;
  try {
    payment = await withTransaction(async (db) => {
      await paymentRepo.insertJourney(
        { journey_id, user_id: claims.sub, source_stop_id, dest_stop_id, passenger_count }, db
      );
      return paymentRepo.insert({
        payment_id, request_id: idempotencyKey, user_id: claims.sub, journey_id,
        fare_paise, payment_method, payment_status: 'PENDING',
      }, db);
    });
  } catch (e) {
    if (e.code === '23505') { // UNIQUE(request_id): concurrent replay -> re-read
      const again = await paymentRepo.findByRequestId(idempotencyKey);
      if (again) return handleExisting(again, claims);
    }
    throw e;
  }

  let result;
  try {
    result = await gateway.charge(payment_id, fare_paise, {
      method: payment_method, timeoutMs: config.BOOKING_TIMEOUT_MS,
    });
  } catch (_) { // timeout / network: money may or may not have moved
    await paymentRepo.updateStatus(payment_id, 'UNCERTAIN');
    await audit.safeLog('PAYMENT_UNCERTAIN', claims.sub, { payment_id, fare_paise });
    throw new PaymentStatusVerificationError(); // client retries with same key
  }

  if (result.status !== 'SUCCESS') {
    await paymentRepo.updateStatus(payment_id, 'FAILED');
    await audit.safeLog('PAYMENT_FAILED', claims.sub, { payment_id, fare_paise });
    throw new PaymentFailedError();
  }

  await paymentRepo.updateStatus(payment_id, 'SUCCESS');
  await audit.safeLog('PAYMENT_SUCCESS', claims.sub, { payment_id, fare_paise });
  return toResult({ ...payment, payment_status: 'SUCCESS' });
}

module.exports = { processJourney, verifyPaymentStatus };
