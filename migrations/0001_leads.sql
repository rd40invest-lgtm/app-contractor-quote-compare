CREATE TABLE IF NOT EXISTS leads (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  purge_after TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  org_type TEXT NOT NULL,
  job_type TEXT NOT NULL,
  city_area TEXT NOT NULL,
  bid_count INTEGER NOT NULL,
  flag_count INTEGER NOT NULL,
  flag_high INTEGER NOT NULL,
  flag_medium INTEGER NOT NULL,
  flag_note INTEGER NOT NULL,
  is_sample INTEGER NOT NULL,
  consent_version TEXT NOT NULL,
  consent_at TEXT NOT NULL,
  app_version TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key_hash TEXT NOT NULL,
  window_start TEXT NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (key_hash, window_start)
);
