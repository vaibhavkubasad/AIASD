const { pool } = require('../config/db');

const COLS = 'route_id, route_name, service_status';

exports.get = async (id, db = pool) =>
  (await db.query(`SELECT ${COLS} FROM routes WHERE route_id = $1`, [id])).rows[0] || null;

exports.getForUpdate = async (id, db = pool) =>
  (await db.query(`SELECT ${COLS} FROM routes WHERE route_id = $1 FOR UPDATE`, [id])).rows[0] || null;

exports.exists = async (id, db = pool) => (await exports.get(id, db)) !== null;

exports.insert = async (id, name, db = pool) => {
  await db.query('INSERT INTO routes (route_id, route_name) VALUES ($1, $2)', [id, name]);
};

exports.update = async (id, { route_name = null, service_status = null }, db = pool) => {
  await db.query(
    'UPDATE routes SET route_name = COALESCE($2, route_name), service_status = COALESCE($3, service_status) WHERE route_id = $1',
    [id, route_name, service_status]
  );
};

exports.setStatus = async (id, status, db = pool) => {
  await db.query('UPDATE routes SET service_status = $2 WHERE route_id = $1', [id, status]);
};

exports.delete = async (id, db = pool) => {
  await db.query('DELETE FROM routes WHERE route_id = $1', [id]);
};

exports.listAll = async (db = pool) => {
  const routes = (await db.query(`SELECT ${COLS} FROM routes ORDER BY route_id`)).rows;
  const stops = (await db.query('SELECT stop_id, route_id, stopname FROM stops ORDER BY stop_id')).rows;
  const fares = (await db.query(
    `SELECT f.source_stop_id AS source_id, f.dest_stop_id AS dest_id, f.amount_paise, s.route_id
     FROM fares f JOIN stops s ON s.stop_id = f.source_stop_id
     ORDER BY f.source_stop_id, f.dest_stop_id`
  )).rows;
  return routes.map((r) => ({
    ...r,
    stops: stops.filter((s) => s.route_id === r.route_id),
    fares: fares.filter((f) => f.route_id === r.route_id),
  }));
};
