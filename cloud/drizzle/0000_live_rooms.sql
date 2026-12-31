-- The public room link and the private presenter capability are independent.
-- Each browser gets a random, room-specific pseudonym. One vote per poll slot.
CREATE TABLE live_rooms (
  id TEXT PRIMARY KEY NOT NULL,
  host_hash TEXT NOT NULL UNIQUE,
  drill TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  stage INTEGER NOT NULL DEFAULT 0 CHECK (stage BETWEEN 0 AND 20),
  repeats INTEGER NOT NULL DEFAULT 0 CHECK (repeats BETWEEN 0 AND 31),
  joined INTEGER NOT NULL DEFAULT 0 CHECK (joined BETWEEN 0 AND 100),
  ballots TEXT NOT NULL DEFAULT '{}'
);
--> statement-breakpoint
CREATE INDEX live_rooms_by_expiry ON live_rooms(expires_at);
