// JSON logger. Never prints password / PIN / token / hash / full card number.
const SENSITIVE = /password|pin|token|authorization|secret|hash|card_number/i;

function redact(v) {
  if (Array.isArray(v)) return v.map(redact);
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) o[k] = SENSITIVE.test(k) ? '[REDACTED]' : redact(x);
    return o;
  }
  return v;
}

function log(level, msg, meta) {
  if (process.env.NODE_ENV === 'test') return;
  console[level === 'error' ? 'error' : 'log'](
    JSON.stringify({ time: new Date().toISOString(), level, msg, meta: redact(meta || {}) })
  );
}

module.exports = {
  info: (m, meta) => log('info', m, meta),
  warn: (m, meta) => log('warn', m, meta),
  error: (m, meta) => log('error', m, meta),
};
