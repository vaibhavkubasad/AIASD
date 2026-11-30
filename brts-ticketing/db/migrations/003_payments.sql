CREATE TABLE journeys (
  journey_id      TEXT PRIMARY KEY,
  user_id         TEXT NOT NULL REFERENCES users (user_id),
  source_stop_id  TEXT NOT NULL REFERENCES stops (stop_id),
  dest_stop_id    TEXT NOT NULL REFERENCES stops (stop_id),
  passenger_count INTEGER NOT NULL CHECK (passenger_count >= 1),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE payments (
  payment_id     TEXT PRIMARY KEY,
  request_id     TEXT NOT NULL UNIQUE,   -- Idempotency-Key: replay cannot charge twice
  user_id        TEXT NOT NULL REFERENCES users (user_id),
  journey_id     TEXT NOT NULL REFERENCES journeys (journey_id),
  fare_paise     INTEGER NOT NULL CHECK (fare_paise >= 0),
  payment_method TEXT NOT NULL,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('PENDING', 'UNCERTAIN', 'SUCCESS', 'FAILED')),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
