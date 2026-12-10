-- The Pulse news channel (Dec 9). Headlines from tied-in feeds; no desk step (Dan's ruling).
CREATE TABLE IF NOT EXISTS news (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id  TEXT NOT NULL,
  county     TEXT NOT NULL,
  uid        TEXT NOT NULL,
  title      TEXT NOT NULL,
  title_key  TEXT NOT NULL DEFAULT '',   -- same story from two stations
  url        TEXT NOT NULL,
  section    TEXT NOT NULL DEFAULT 'top', -- top | sports | schools | county
  level      TEXT NOT NULL DEFAULT '',    -- hs | college | ''
  athlete    INTEGER NOT NULL DEFAULT 0,  -- "athlete of the week" story
  hidden     INTEGER NOT NULL DEFAULT 0,  -- desk pulled it
  published  TEXT NOT NULL,
  first_seen TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS news_src_uid ON news(source_id, uid);
CREATE INDEX IF NOT EXISTS news_county_pub ON news(county, published);
-- Current edition per county, and the latest weather alerts. Last good copy stays if a pull fails.
CREATE TABLE IF NOT EXISTS pulse_state (key TEXT PRIMARY KEY, value TEXT NOT NULL, at TEXT NOT NULL);
-- Classifieds (Dec 9): one store for the Pulse classifieds, Volunteering requests and Jobs.
CREATE TABLE IF NOT EXISTS classifieds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  county TEXT NOT NULL, type TEXT NOT NULL,      -- job | vol | hand | free | pet | sale | thanks
  title TEXT NOT NULL, town TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'up',             -- up | down
  posted TEXT NOT NULL, expires TEXT NOT NULL, posted_by TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS classifieds_live ON classifieds(county, status, expires);
