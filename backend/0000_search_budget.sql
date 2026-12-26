CREATE TABLE search_runs (
  run_id TEXT NOT NULL PRIMARY KEY,
  fingerprint TEXT NOT NULL,
  local_day TEXT NOT NULL,
  requested INTEGER NOT NULL,
  visitor TEXT,
  response TEXT,
  cursor_id TEXT,
  next_token TEXT
);
--> statement-breakpoint
CREATE INDEX by_search ON search_runs(fingerprint,requested);
--> statement-breakpoint
CREATE INDEX by_day ON search_runs(local_day);
--> statement-breakpoint
CREATE UNIQUE INDEX by_cursor ON search_runs(cursor_id);
