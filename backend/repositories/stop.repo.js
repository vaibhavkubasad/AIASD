const { pool } = require('../config/db');

// returns stop + its route's service_status
exports.get = async (id, db = pool) =>
  (await db.query(
    `SELECT s.stop_id, s.route_id, s.stopname, r.service_status
       FROM stops s LEFT JOIN routes r ON r.route_id = s.route_id
      WHERE s.stop_id = $1`, [id]
  )).rows[0] || null;

exports.listAll = async (db = pool) =>
  (await db.query('SELECT stop_id, route_id, stopname FROM stops ORDER BY stop_id')).rows;

exports.exists = async (id, db = pool) => (await exports.get(id, db)) !== null;

exports.insert = async ({ stop_id, route_id, stopname }, db = pool) => {
  await db.query('INSERT INTO stops (stop_id, route_id, stopname) VALUES ($1, $2, $3)', [stop_id, route_id, stopname]);
};

exports.updateName = async (id, stopname, db = pool) => {
  await db.query('UPDATE stops SET stopname = $2 WHERE stop_id = $1', [id, stopname]);
};

exports.assignRoute = async (id, route_id, stopname, db = pool) => {
  await db.query(
    'UPDATE stops SET route_id = $2, stopname = COALESCE($3, stopname) WHERE stop_id = $1',
    [id, route_id, stopname || null]
  );
};

exports.unassignRoute = async (id, db = pool) => {
  await db.query('UPDATE stops SET route_id = NULL WHERE stop_id = $1', [id]);
};

exports.isReferenced = async (id, db = pool) =>
  (await db.query(
    'SELECT 1 FROM journeys WHERE source_stop_id = $1 OR dest_stop_id = $1 LIMIT 1', [id]
  )).rows.length > 0;

exports.delete = async (id, db = pool) => {
  await db.query('DELETE FROM stops WHERE stop_id = $1', [id]);
};

exports.deleteByRoute = async (routeId, db = pool) => {
  await db.query('DELETE FROM stops WHERE route_id = $1', [routeId]);
};
