-- stop ids / names / fare are SNAPSHOTS (no FK): later route or fare edits cannot alter an issued ticket
CREATE TABLE tickets (
  ticket_id             TEXT PRIMARY KEY,
  payment_id            TEXT NOT NULL UNIQUE REFERENCES payments (payment_id), -- one ticket per payment
  journey_id            TEXT NOT NULL REFERENCES journeys (journey_id),
  source_stop_id        TEXT NOT NULL,
  source_stopname       TEXT NOT NULL,
  destination_stop_id   TEXT NOT NULL,
  destination_stopname  TEXT NOT NULL,
  ticket_date           TEXT NOT NULL,  -- YYYY-MM-DD (operating timezone)
  ticket_time           TEXT NOT NULL,  -- HH:MM:SS   (operating timezone)
  passenger_count       INTEGER NOT NULL,
  fare_paise            INTEGER NOT NULL,
  ticket_status         TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (ticket_status IN ('ACTIVE', 'USED', 'EXPIRED')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
