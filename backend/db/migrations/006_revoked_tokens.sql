-- logout adds jti here; expired rows can be purged
CREATE TABLE revoked_tokens (
  jti        TEXT PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);

-- PIN-verified flag, tied to ONE session (jti); dies on logout / expiry
CREATE TABLE session_card_verifications (
  jti        TEXT NOT NULL,
  card_id    TEXT NOT NULL REFERENCES cards (card_id),
  expires_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (jti, card_id)
);
