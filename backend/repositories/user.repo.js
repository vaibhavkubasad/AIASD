const { pool } = require('../config/db');

exports.exists = async (userId, db = pool) =>
  (await db.query('SELECT 1 FROM users WHERE user_id = $1', [userId])).rows.length > 0;

exports.find = async (userId, db = pool) =>
  (await db.query(
    'SELECT user_id, name, phone, password_hash, role FROM users WHERE user_id = $1', [userId]
  )).rows[0] || null;

exports.insert = async (u, db = pool) => {
  await db.query(
    'INSERT INTO users (user_id, name, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5)',
    [u.user_id, u.name || null, u.phone || null, u.password_hash, u.role || 'USER']
  );
};
