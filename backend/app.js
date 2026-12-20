const path = require('path');
const express = require('express');
const config = require('./config');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { InvalidRequestError } = require('./errors');

const app = express();
app.disable('x-powered-by');
if (config.TRUST_PROXY) app.set('trust proxy', 1); // behind a TLS-terminating proxy

// security headers; responses carrying card / payment data must never be cached
app.use((req, res, next) => {
  res.set({
    'Cache-Control': 'no-store',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  });
  next();
});

// HTTPS only in production
app.use((req, res, next) => {
  if (config.REQUIRE_HTTPS && !req.secure) return next(new InvalidRequestError('HTTPS required'));
  next();
});

app.use(express.json({ limit: '10kb' }));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/auth', require('./routes/auth.routes'));
app.use('/journey', require('./routes/journey.routes'));
app.use('/ticket', require('./routes/ticket.routes'));
app.use('/card', require('./routes/card.routes'));
app.use('/admin', require('./routes/admin.routes'));

app.use(express.static(path.join(__dirname, '..', 'frontend', 'dist')));

app.use(notFound);        // unlisted route: denied by default
app.use(errorHandler);    // always last

module.exports = app;
