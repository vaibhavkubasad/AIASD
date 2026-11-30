const rateLimit = require('express-rate-limit');

// limits are ASSUMPTIONS. 429 when exceeded.
function make(windowMs, max, message) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === 'test',
    handler: (req, res) =>
      res.status(429).json({ error: { code: 'TooManyRequests', message } }),
  });
}

module.exports = {
  loginLimiter: make(15 * 60 * 1000, 10, 'Too many login attempts, try later'),
  sensitiveLimiter: make(60 * 1000, 30, 'Too many requests, slow down'),
};
