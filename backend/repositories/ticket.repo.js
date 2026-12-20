const { pool } = require('../config/db');

exports.findByPaymentId = async (paymentId, db = pool) =>
  (await db.query('SELECT * FROM tickets WHERE payment_id = $1', [paymentId])).rows[0] || null;

exports.exists = async (ticketId, db = pool) =>
  (await db.query('SELECT 1 FROM tickets WHERE ticket_id = $1', [ticketId])).rows.length > 0;

exports.insert = async (t, db = pool) =>
  (await db.query(
    `INSERT INTO tickets
       (ticket_id, payment_id, journey_id, source_stop_id, source_stopname, destination_stop_id,
        destination_stopname, ticket_date, ticket_time, passenger_count, fare_paise, ticket_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING *`,
    [t.ticket_id, t.payment_id, t.journey_id, t.source_stop_id, t.source_stopname, t.destination_stop_id,
     t.destination_stopname, t.ticket_date, t.ticket_time, t.passenger_count, t.fare_paise, t.ticket_status]
  )).rows[0];

exports.refsRoute = async (routeId, db = pool) =>
  (await db.query(
    `SELECT 1 FROM tickets
      WHERE source_stop_id      IN (SELECT stop_id FROM stops WHERE route_id = $1)
         OR destination_stop_id IN (SELECT stop_id FROM stops WHERE route_id = $1)
      LIMIT 1`, [routeId]
  )).rows.length > 0;
