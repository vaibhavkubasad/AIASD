const { AppError, InvalidRequestError, NotFoundError } = require('../errors');
const audit = require('../repositories/audit.repo');
const logger = require('../utils/logger');

// Express 4 does not catch async rejections: wrap every async handler/middleware
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// unlisted route -> denied by default
function notFound(req, res, next) {
  next(new NotFoundError('Route not found'));
}

// maps typed errors to HTTP codes. Never leaks stack, secret, token or hash.
async function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  if (res.headersSent) return next(err);

  // body-parser failures
  if (err && err.type === 'entity.parse.failed') err = new InvalidRequestError('Malformed JSON');
  else if (err && err.type === 'entity.too.large') err = new InvalidRequestError('Request body too large');

  if (err instanceof AppError) {
    if (err.status === 403) {
      await audit.safeLog('FORBIDDEN', req.auth && req.auth.sub, { path: req.path, code: err.code });
    }
    const body = { error: { code: err.code, message: err.message } };
    if (err.status === 202) body.status = 'PENDING'; // outcome unknown, retry same key
    return res.status(err.status).json(body);
  }

  logger.error('unhandled error', { message: err && err.message, path: req.path });
  return res.status(500).json({ error: { code: 'InternalError', message: 'Internal server error' } });
}

module.exports = { asyncHandler, notFound, errorHandler };
