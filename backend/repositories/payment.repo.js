const { pool } = require('../config/db');

exports.findByRequestId = async (requestId, db = pool) =>
  (await db.query('SELECT * FROM payments WHERE request_id = $1', [requestId])).rows[0] || null;

exports.get = async (paymentId, db = pool) =>
  (await db.query('SELECT * FROM payments WHERE payment_id = $1', [paymentId])).rows[0] || null;

exports.insertJourney = async (j, db = pool) => {
  await db.query(
    'INSERT INTO journeys (journey_id, user_id, source_stop_id, dest_stop_id, passenger_count) VALUES ($1, $2, $3, $4, $5)',
    [j.journey_id, j.user_id, j.source_stop_id, j.dest_stop_id, j.passenger_count]
  );
};

exports.insert = async (p, db = pool) =>
  (await db.query(
    `INSERT INTO payments (payment_id, request_id, user_id, journey_id, fare_paise, payment_method, payment_status)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [p.payment_id, p.request_id, p.user_id, p.journey_id, p.fare_paise, p.payment_method, p.payment_status]
  )).rows[0];

exports.updateStatus = async (paymentId, status, db = pool) => {
  await db.query('UPDATE payments SET payment_status = $2, updated_at = now() WHERE payment_id = $1', [paymentId, status]);
};

// journey + stop names, used to snapshot into the ticket
exports.getJourneySnapshot = async (journeyId, db = pool) =>
  (await db.query(
    `SELECT j.journey_id, j.source_stop_id, j.dest_stop_id, j.passenger_count,
            s1.stopname AS source_stopname, s2.stopname AS dest_stopname
       FROM journeys j
       JOIN stops s1 ON s1.stop_id = j.source_stop_id
       JOIN stops s2 ON s2.stop_id = j.dest_stop_id
      WHERE j.journey_id = $1`, [journeyId]
  )).rows[0] || null;

// any journey (hence payment) that touches a stop of this route?
exports.refsRoute = async (routeId, db = pool) =>
  (await db.query(
    `SELECT 1 FROM journeys
      WHERE source_stop_id IN (SELECT stop_id FROM stops WHERE route_id = $1)
         OR dest_stop_id   IN (SELECT stop_id FROM stops WHERE route_id = $1)
      LIMIT 1`, [routeId]
  )).rows.length > 0;
