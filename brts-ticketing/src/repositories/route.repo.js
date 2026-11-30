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
