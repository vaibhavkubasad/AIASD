CREATE TABLE cards (
  card_id          TEXT PRIMARY KEY,
  user_id          TEXT NOT NULL UNIQUE REFERENCES users (user_id),  -- user owns exactly one card (ER 1:1)
  card_last4       TEXT NOT NULL,                                    -- only last 4 digits stored
  card_status      TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (card_status IN ('ACTIVE', 'BLOCKED', 'EXPIRED')),
  pin_hash         TEXT NOT NULL,
  balance_paise    INTEGER NOT NULL DEFAULT 0 CHECK (balance_paise >= 0),
  pin_failures     INTEGER NOT NULL DEFAULT 0,
  pin_locked_until TIMESTAMPTZ
);

CREATE TABLE card_recharges (
  transaction_id  TEXT PRIMARY KEY,      -- Idempotency-Key: replay cannot credit twice
  card_id         TEXT NOT NULL REFERENCES cards (card_id),
  amount_paise    INTEGER NOT NULL CHECK (amount_paise > 0),
  recharge_status TEXT NOT NULL CHECK (recharge_status IN ('PENDING', 'UNCERTAIN', 'SUCCESS', 'FAILED')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
