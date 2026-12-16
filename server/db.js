// The server's database: players, their token hashes and their runs, in SQLite built into Node.
// One writer, WAL mode. A backup must use SQLite's backup or `VACUUM INTO`, not a plain copy.
import { DatabaseSync } from "node:sqlite";

/** The format version of the database. A newer one is refused, never written over. */
export const DB_VERSION = 1;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  active INTEGER NOT NULL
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
  PRIMARY KEY (player, track, mode, laps)
) STRICT;
`;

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
  db.exec(SCHEMA);
  if (version === null) {
    db.prepare("INSERT INTO meta (key, value) VALUES ('version', ?)").run(String(DB_VERSION));
  }
  return db;
}
