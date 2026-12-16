-- Event feed review queue. Nothing here is public until the desk approves it.
CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  origin      TEXT NOT NULL DEFAULT 'feed',      -- feed | flyer | desk
  source_id   TEXT NOT NULL,                     -- sources.js id, or 'flyer'
  uid         TEXT NOT NULL DEFAULT '',          -- the source's own id for the event
  match_key   TEXT NOT NULL,                     -- date|town|title words, catches the same event from two places
  title       TEXT NOT NULL,
  date        TEXT,                              -- YYYY-MM-DD (null = a lead with no date yet)
  end_date    TEXT NOT NULL DEFAULT '',
  start       TEXT NOT NULL DEFAULT '',          -- HH:MM, '' = no time given
  end         TEXT NOT NULL DEFAULT '',
  town        TEXT NOT NULL DEFAULT '',
  county      TEXT NOT NULL DEFAULT '',
  loc         TEXT NOT NULL DEFAULT '',
  descr       TEXT NOT NULL DEFAULT '',
  url         TEXT NOT NULL DEFAULT '',
  verified_url TEXT NOT NULL DEFAULT '',         -- the organization's own page the desk checked it against
  free        INTEGER,                           -- 1 free, 0 paid, null unknown
  topic       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | rejected | expired
  is_lead     INTEGER NOT NULL DEFAULT 0,        -- 1 = flyer/lead, must be graded against the org's own site before approval
  changed     TEXT NOT NULL DEFAULT '',          -- what the source changed since the desk last saw it
  missing     INTEGER NOT NULL DEFAULT 0,        -- 1 = gone from its source feed (maybe cancelled)
  also_from   TEXT NOT NULL DEFAULT '',          -- other sources that listed the same event
  lead_note   TEXT NOT NULL DEFAULT '',          -- flyer details: where it was seen, who sent it
  review_note TEXT NOT NULL DEFAULT '',
  reviewed_by TEXT NOT NULL DEFAULT '',
  reviewed_at TEXT NOT NULL DEFAULT '',
  first_seen  TEXT NOT NULL,
  last_seen   TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS events_src_uid ON events(source_id, uid) WHERE uid <> '';
CREATE INDEX IF NOT EXISTS events_match ON events(match_key);
CREATE INDEX IF NOT EXISTS events_status_date ON events(status, date);

CREATE TABLE IF NOT EXISTS runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id TEXT NOT NULL,
  at TEXT NOT NULL,
  ok INTEGER NOT NULL,
  found INTEGER NOT NULL DEFAULT 0,
  added INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0,
  dupes INTEGER NOT NULL DEFAULT 0,
  error TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS runs_src ON runs(source_id, at);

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
