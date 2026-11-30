CREATE TABLE routes (
  route_id       TEXT PRIMARY KEY,
  route_name     TEXT NOT NULL,
  service_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (service_status IN ('ACTIVE', 'INACTIVE'))
);

CREATE TABLE stops (
  stop_id  TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes (route_id),
  stopname TEXT NOT NULL
);

-- fare per (source, destination) pair, integer paise only
CREATE TABLE fares (
  fare_id        TEXT PRIMARY KEY,
  source_stop_id TEXT NOT NULL REFERENCES stops (stop_id),
  dest_stop_id   TEXT NOT NULL REFERENCES stops (stop_id),
  amount_paise   INTEGER NOT NULL CHECK (amount_paise >= 0),
  UNIQUE (source_stop_id, dest_stop_id)
);
