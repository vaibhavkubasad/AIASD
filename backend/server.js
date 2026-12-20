const app = require('./app');
const config = require('./config');
const revokedRepo = require('./repositories/revoked.repo');
const logger = require('./utils/logger');

const server = app.listen(config.PORT, () => {
  logger.info('BRTS ticketing server listening', { port: config.PORT });
});

// purge expired revoked-token rows (they are useless once the JWT itself expired)
const purge = setInterval(() => {
  revokedRepo.purgeExpired().catch((e) => logger.error('purge failed', { message: e.message }));
}, 10 * 60 * 1000);
purge.unref();

process.on('SIGTERM', () => server.close());
