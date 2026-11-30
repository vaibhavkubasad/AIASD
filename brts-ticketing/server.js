const app = require('./src/app');
const config = require('./src/config');
const revokedRepo = require('./src/repositories/revoked.repo');
const logger = require('./src/utils/logger');

const server = app.listen(config.PORT, () => {
  logger.info('BRTS ticketing server listening', { port: config.PORT });
});

// purge expired revoked-token rows (they are useless once the JWT itself expired)
const purge = setInterval(() => {
  revokedRepo.purgeExpired().catch((e) => logger.error('purge failed', { message: e.message }));
}, 10 * 60 * 1000);
purge.unref();

process.on('SIGTERM', () => server.close());
