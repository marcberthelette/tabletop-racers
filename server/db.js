// The server's database: players with their PIN hashes, their token hashes, their runs (each with
// the random ID of its ghost) and the login locks, in SQLite built into Node.
// One writer, WAL mode. A backup must use SQLite's backup or `VACUUM INTO`, not a plain copy.
import { DatabaseSync } from "node:sqlite";

/** The format version of the database. A newer one is refused, never written over. */
export const DB_VERSION = 5;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  active INTEGER NOT NULL,
  pin TEXT
) STRICT;
CREATE TABLE IF NOT EXISTS tokens (
  hash TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS tokens_player ON tokens(player);
CREATE TABLE IF NOT EXISTS runs (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  track TEXT NOT NULL,
  mode TEXT NOT NULL,
  laps INTEGER NOT NULL,
  time INTEGER NOT NULL,
  ghost TEXT,
  saved INTEGER NOT NULL,
  entry TEXT,
  place TEXT,
  checked INTEGER,
  PRIMARY KEY (player, track, mode, laps)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS runs_entry ON runs(entry);
CREATE INDEX IF NOT EXISTS runs_board ON runs(track, mode, laps, time, saved);
-- No foreign key: a flag outlives a name unused for 7 days, for its 30 days; Opt out deletes it.
CREATE TABLE IF NOT EXISTS flags (
  player TEXT NOT NULL,
  track TEXT NOT NULL,
  mode TEXT NOT NULL,
  laps INTEGER NOT NULL,
  time INTEGER NOT NULL,
  ghost TEXT,
  place TEXT,
  reason TEXT NOT NULL,
  version INTEGER NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (player, track, mode, laps)
) STRICT;
CREATE INDEX IF NOT EXISTS flags_at ON flags(at);
-- Tries per track and laps (spec 09-02), and the send IDs seen for 30 days, so a resend is not
-- counted twice. Both go with the player.
CREATE TABLE IF NOT EXISTS tries (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  track TEXT NOT NULL,
  mode TEXT NOT NULL,
  laps INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (player, track, mode, laps)
) STRICT;
CREATE TABLE IF NOT EXISTS sends (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  send TEXT NOT NULL,
  at INTEGER NOT NULL,
  PRIMARY KEY (player, send)
) STRICT;
CREATE INDEX IF NOT EXISTS sends_at ON sends(at);
CREATE TABLE IF NOT EXISTS locks (
  name_key TEXT PRIMARY KEY,
  failures INTEGER NOT NULL,
  round INTEGER NOT NULL,
  until INTEGER NOT NULL,
  last INTEGER NOT NULL
) STRICT;
`;

/** What moves a database of each older format up by one. */
const MOVES = {
  1: "ALTER TABLE players ADD COLUMN pin TEXT;",
  // A random ID for each entry's ghost, and where its layout sat on the grid (JSON, or null).
  2: `ALTER TABLE runs ADD COLUMN entry TEXT;
    ALTER TABLE runs ADD COLUMN place TEXT;
    UPDATE runs SET entry = lower(hex(randomblob(16)));`,
  // The version of the check an entry passed, or null: not checked (yet). The flags table is made
  // by the schema above.
  3: "ALTER TABLE runs ADD COLUMN checked INTEGER;",
  // The tries and sends tables are made by the schema above.
  4: "SELECT 1;",
};

/**
 * Open the database, creating it the first time. Throws on a database of a newer format.
 * @param {string} path a file, or ":memory:" for the tests
 */
export function openDatabase(path) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec("CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT");
  const row = db.prepare("SELECT value FROM meta WHERE key = 'version'").get();
  const version = row ? Number(row.value) : null;
  if (version !== null && !(version <= DB_VERSION)) {
    db.close();
    throw new Error(
      `the database is newer (format ${row?.value}) than this server (${DB_VERSION})`,
    );
  }
  db.exec("BEGIN");
  try {
    for (let v = version ?? DB_VERSION; v < DB_VERSION; v++) {
      db.exec(MOVES[/** @type {keyof typeof MOVES} */ (v)]);
    }
    db.exec(SCHEMA);
    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('version', ?)").run(
      String(DB_VERSION),
    );
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }
  return db;
}

/** Whether any player has a PIN: then a missing pepper is lost, not new. @param {import("node:sqlite").DatabaseSync} db */
export const hasPins = (db) =>
  db.prepare("SELECT 1 FROM players WHERE pin IS NOT NULL LIMIT 1").get() !== undefined;
