const { pool } = require('../config/db');
const { newUuid } = require('../utils/uuid');
const logger = require('../utils/logger');

// strict: throws (use inside a transaction so the audit row commits/rolls back with the change)
exports.log = async (event, actorId, meta, db = pool) => {
  await db.query(
    'INSERT INTO audit_log (id, event, actor_id, meta) VALUES ($1, $2, $3, $4)',
    [newUuid(), event, actorId || null, JSON.stringify(meta || {})]
  );
};

// best effort: audit trouble must never break the request
exports.safeLog = async (event, actorId, meta) => {
  try {
    await exports.log(event, actorId, meta);
  } catch (e) {
    logger.error('audit write failed', { event, message: e.message });
  }
};
