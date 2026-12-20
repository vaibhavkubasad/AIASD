require('dotenv').config();

const int = (v, d) => (v === undefined || v === '' ? d : parseInt(v, 10));

const config = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: int(process.env.PORT, 3000),
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,

  ACCESS_TTL_SEC: 15 * 60,                 // ASSUMPTION: 15 min
  OPEN_TIME: '06:00',                      // NFR3
  CLOSE_TIME: '22:00',
  OPERATING_TZ: process.env.OPERATING_TZ || 'Asia/Kolkata',
  ENFORCE_HOURS: process.env.ENFORCE_HOURS !== 'false',

  BOOKING_TIMEOUT_MS: int(process.env.BOOKING_TIMEOUT_MS, 3000), // NFR1
  MAX_PASSENGERS: 10,                      // ASSUMPTION
  RECHARGE_MIN_PAISE: 20000,               // ASSUMPTION Rs200
  RECHARGE_MAX_PAISE: 100000,              // ASSUMPTION Rs1000
  MAX_PIN_ATTEMPTS: 3,                     // ASSUMPTION
  PIN_LOCK_MINUTES: 15,                    // ASSUMPTION
  PAYMENT_METHODS: ['UPI', 'CARD', 'NETBANKING'], // ASSUMPTION
  GENERIC_LOGIN_ERROR: 'Invalid user ID or password',

  BCRYPT_ROUNDS: int(process.env.BCRYPT_ROUNDS, 10),
  REQUIRE_HTTPS: (process.env.NODE_ENV || '') === 'production',
  TRUST_PROXY: process.env.TRUST_PROXY === 'true',
};

if (!config.JWT_SECRET) {
  throw new Error('JWT_SECRET env var is required');
}

module.exports = config;
