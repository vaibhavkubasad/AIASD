const { pool } = require('../config/db');
const { newUuid } = require('../utils/uuid');

exports.find = async (sourceId, destId, db = pool) =>
  (await db.query(
    'SELECT fare_id, source_stop_id, dest_stop_id, amount_paise FROM fares WHERE source_stop_id = $1 AND dest_stop_id = $2',
    [sourceId, destId]
  )).rows[0] || null;

exports.insert = async ({ source_id, dest_id, amount_paise }, db = pool) => {
  await db.query(
    'INSERT INTO fares (fare_id, source_stop_id, dest_stop_id, amount_paise) VALUES ($1, $2, $3, $4)',
    [newUuid(), source_id, dest_id, amount_paise]
  );
};

exports.upsert = async (fare, db = pool) => {
  const existing = await exports.find(fare.source_id, fare.dest_id, db);
  if (existing) {
    await db.query('UPDATE fares SET amount_paise = $2 WHERE fare_id = $1', [existing.fare_id, fare.amount_paise]);
  } else {
    await exports.insert(fare, db);
  }
};

exports.deletePair = async (sourceId, destId, db = pool) => {
  await db.query('DELETE FROM fares WHERE source_stop_id = $1 AND dest_stop_id = $2', [sourceId, destId]);
};

exports.deleteForStop = async (stopId, db = pool) => {
  await db.query('DELETE FROM fares WHERE source_stop_id = $1 OR dest_stop_id = $1', [stopId]);
};

exports.deleteByRoute = async (routeId, db = pool) => {
  await db.query(
    `DELETE FROM fares
      WHERE source_stop_id IN (SELECT stop_id FROM stops WHERE route_id = $1)
         OR dest_stop_id   IN (SELECT stop_id FROM stops WHERE route_id = $1)`,
    [routeId]
  );
};
