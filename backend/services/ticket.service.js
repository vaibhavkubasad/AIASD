const { withTransaction } = require('../config/db');
const paymentRepo = require('../repositories/payment.repo');
const ticketRepo = require('../repositories/ticket.repo');
const audit = require('../repositories/audit.repo');
const { verifyPaymentStatus } = require('./payment.service');
const { generateUniqueTicketId } = require('../utils/ticketId');
const { localDate, localTime } = require('../utils/time');
const {
  AppError, NotFoundError, PaymentFailedError, TicketGenerationError, TicketIDGenerationError,
} = require('../errors');

// FR2 / AC6
function toView(t) {
  return {
    ticket_id: t.ticket_id,
    payment_id: t.payment_id,
    source_stop: { stop_id: t.source_stop_id, stopname: t.source_stopname },
    destination_stop: { stop_id: t.destination_stop_id, stopname: t.destination_stopname },
    date: t.ticket_date,
    time: t.ticket_time,
    passenger_count: t.passenger_count,
    fare_paise: t.fare_paise,
    status: t.ticket_status,
  };
}

async function generateTicket({ claims, payment_id }) {
  let payment = await paymentRepo.get(payment_id);
  // other user's payment looks exactly like a missing one
  if (!payment || payment.user_id !== claims.sub) throw new NotFoundError('Payment not found');

  const existing = await ticketRepo.findByPaymentId(payment_id); // UNIQUE(payment_id)
  if (existing) return toView(existing);

  if (payment.payment_status === 'PENDING' || payment.payment_status === 'UNCERTAIN') {
    payment = await verifyPaymentStatus(payment);
  }
  if (payment.payment_status !== 'SUCCESS') throw new PaymentFailedError();

  const snap = await paymentRepo.getJourneySnapshot(payment.journey_id);
  if (!snap) throw new TicketGenerationError();

  try {
    const ticket = await withTransaction(async (db) => {
      const ticket_id = await generateUniqueTicketId(db); // retry 3x on collision
      if (!ticket_id) throw new TicketIDGenerationError();
      const now = new Date();
      const row = await ticketRepo.insert({
        ticket_id,
        payment_id,
        journey_id: payment.journey_id,
        source_stop_id: snap.source_stop_id,       // snapshots: later edits cannot alter this ticket
        source_stopname: snap.source_stopname,
        destination_stop_id: snap.dest_stop_id,
        destination_stopname: snap.dest_stopname,
        ticket_date: localDate(now),
        ticket_time: localTime(now),
        passenger_count: snap.passenger_count,
        fare_paise: payment.fare_paise,
        ticket_status: 'ACTIVE',
      }, db);
      await audit.log('TICKET_ISSUED', claims.sub, { ticket_id, payment_id }, db);
      return row;
    });
    return toView(ticket);
  } catch (e) {
    if (e.code === '23505') { // concurrent request already issued it
      const again = await ticketRepo.findByPaymentId(payment_id);
      if (again) return toView(again);
    }
    if (e instanceof AppError) throw e;
    throw new TicketGenerationError(); // payment stays SUCCESS, retry same payment_id
  }
};

module.exports = { generateTicket };
