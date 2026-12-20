-- payments, recharges, tickets, admin changes, login fails, forbidden access
-- meta is JSON text and never holds password / PIN / token / full card number
CREATE TABLE audit_log (
  id         TEXT PRIMARY KEY,
  event      TEXT NOT NULL,
  actor_id   TEXT,
  meta       TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
