// The server's database: players with their PIN hashes, their token hashes, the tracks it has
// seen, the unique names of the published ones, each player's results on them (with the random ID of the ghost) and the ghosts apart, and
// the login locks, in SQLite built into Node.
// One writer, WAL mode. A backup must use SQLite's backup or `VACUUM INTO`, not a plain copy.
import { DatabaseSync } from "node:sqlite";
import { readTrackId } from "../src/game/layers.js";
import { freeName } from "../src/game/track-names.js";
import { RETIRED_CODES } from "../src/game/tracks.js";
import { BUILT_IN, fingerprintOfCode } from "./boards.js";

/** The format version of the database. A newer one is refused, never written over. */
export const DB_VERSION = 12;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  created INTEGER NOT NULL,
  active INTEGER NOT NULL,
  pin TEXT,
  look TEXT,
  kept INTEGER
) STRICT;
CREATE TABLE IF NOT EXISTS tokens (
  hash TEXT PRIMARY KEY,
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX IF NOT EXISTS tokens_player ON tokens(player);
-- Every track the server has seen (spec 09-06). The fingerprint is what a run names; the code is
-- known only for a built-in or a published track. Published and seen are times; the author is the
-- player's ID, emptied when they Opt out.
CREATE TABLE IF NOT EXISTS tracks (
  id INTEGER PRIMARY KEY,
  fingerprint TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE,
  mode TEXT NOT NULL,
  published INTEGER,
  author TEXT REFERENCES players(id) ON DELETE SET NULL,
  seen INTEGER NOT NULL,
  named INTEGER REFERENCES names(id),
  layers TEXT NOT NULL DEFAULT ''
) STRICT;
-- The unique name of a published track (spec 20-01): every layout with its ID in tracks.named is a
-- version of it, and current is the newest. The author is emptied when they leave; the name stays.
CREATE TABLE IF NOT EXISTS names (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  author TEXT REFERENCES players(id) ON DELETE SET NULL,
  current INTEGER NOT NULL UNIQUE REFERENCES tracks(id)
) STRICT;
CREATE INDEX IF NOT EXISTS names_author ON names(author);
-- A player's best time and tries on a track, per laps and layer (0: no layer). A result with only
-- tries has no time. Tries are empty for a time with no count on record.
CREATE TABLE IF NOT EXISTS results (
  player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  track INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
  layer INTEGER NOT NULL DEFAULT 0,
  laps INTEGER NOT NULL,
  time INTEGER,
  saved INTEGER,
  entry TEXT,
  place TEXT,
  tries INTEGER,
  PRIMARY KEY (player, track, layer, laps)
) STRICT;
CREATE UNIQUE INDEX IF NOT EXISTS results_entry ON results(entry);
CREATE INDEX IF NOT EXISTS results_board ON results(track, layer, laps, time, saved);
-- The ghost of a result with a time, apart so a board reads times without reading ghosts.
CREATE TABLE IF NOT EXISTS ghosts (
  player TEXT NOT NULL,
  track INTEGER NOT NULL,
  layer INTEGER NOT NULL,
  laps INTEGER NOT NULL,
  ghost TEXT NOT NULL,
  PRIMARY KEY (player, track, layer, laps),
  FOREIGN KEY (player, track, layer, laps) REFERENCES results(player, track, layer, laps)
    ON DELETE CASCADE
) STRICT;
-- The send IDs seen for 30 days, so a resend is not counted twice. They go with the player.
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
  // The version of the check an entry passed, or null: not checked (yet). Format 8 takes it away.
  3: "ALTER TABLE runs ADD COLUMN checked INTEGER;",
  // The tries table (the sends table is made by the schema above); format 6 moves it away again.
  4: `CREATE TABLE IF NOT EXISTS tries (
    player TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    track TEXT NOT NULL,
    mode TEXT NOT NULL,
    laps INTEGER NOT NULL,
    count INTEGER NOT NULL,
    PRIMARY KEY (player, track, mode, laps)
  ) STRICT;`,
  // The runs and tries tables become tracks, results and ghosts (spec 09-06, part a). The new
  // tables are made by the schema above, before this runs. A track is known by its fingerprint
  // alone: no code, unpublished.
  5: `INSERT INTO tracks (fingerprint, mode, seen)
      SELECT track, min(mode), min(saved) FROM runs GROUP BY track;
    INSERT OR IGNORE INTO tracks (fingerprint, mode, seen)
      SELECT track, min(mode), 0 FROM tries GROUP BY track;
    INSERT INTO results (player, track, layer, laps, time, saved, entry, place, tries)
      SELECT r.player, t.id, 0, r.laps, r.time, r.saved, r.entry, r.place, x.count
      FROM runs r JOIN tracks t ON t.fingerprint = r.track
      LEFT JOIN tries x ON x.player = r.player AND x.track = r.track AND x.mode = r.mode
        AND x.laps = r.laps;
    INSERT INTO ghosts (player, track, layer, laps, ghost)
      SELECT r.player, t.id, 0, r.laps, r.ghost
      FROM runs r JOIN tracks t ON t.fingerprint = r.track WHERE r.ghost IS NOT NULL;
    INSERT INTO results (player, track, layer, laps, tries)
      SELECT x.player, t.id, 0, x.laps, x.count
      FROM tries x JOIN tracks t ON t.fingerprint = x.track
      WHERE NOT EXISTS (SELECT 1 FROM runs r WHERE r.player = x.player AND r.track = x.track
        AND r.mode = x.mode AND r.laps = x.laps);
    DROP TABLE runs;
    DROP TABLE tries;`,
  // The player's look (spec 13-02): the three words as one short JSON text, null for none.
  6: "ALTER TABLE players ADD COLUMN look TEXT;",
  // The light check (spec 09-07): no table of flagged runs and no check version on a result. A
  // database that never had them (one moved up from before format 5 through the schema above)
  // has nothing to drop.
  7: (/** @type {DatabaseSync} */ db) => {
    db.exec("DROP TABLE IF EXISTS flags");
    const columns = db.prepare("PRAGMA table_info(results)").all();
    if (columns.some((c) => c.name === "checked")) {
      db.exec("ALTER TABLE results DROP COLUMN checked");
    }
  },
  // Which named track a layout is a version of (spec 20-01). The names table is made by the schema
  // above, and so is the column in a database that had no tracks table yet.
  8: (/** @type {DatabaseSync} */ db) => {
    const columns = db.prepare("PRAGMA table_info(tracks)").all();
    if (!columns.some((c) => c.name === "named")) {
      db.exec("ALTER TABLE tracks ADD COLUMN named INTEGER REFERENCES names(id)");
    }
  },
  // The waypoints of a published track (spec 21-03), "" for every tile.
  9: (/** @type {DatabaseSync} */ db) => {
    const columns = db.prepare("PRAGMA table_info(tracks)").all();
    if (!columns.some((c) => c.name === "layers")) {
      db.exec("ALTER TABLE tracks ADD COLUMN layers TEXT NOT NULL DEFAULT ''");
    }
  },
  // Tracks with the old spills and objects are unpublished and their names freed (spec 30-06); the
  // rows, results and ghosts stay, on no board or list.
  10: (/** @type {DatabaseSync} */ db) => {
    const retired = db
      .prepare("SELECT id, code, named FROM tracks WHERE code IS NOT NULL")
      .all()
      .filter((r) => {
        const read = readTrackId(String(r.code));
        return !read.ok && read.reason === "retired";
      });
    const hide = db.prepare("UPDATE tracks SET published = NULL, named = NULL WHERE id = ?");
    for (const row of retired) hide.run(row.id);
    // Every version of a name has the same surfaces, so none still points to one removed here.
    const free = db.prepare("DELETE FROM names WHERE id = ?");
    for (const named of new Set(retired.map((r) => r.named))) {
      if (named !== null) free.run(named);
    }
  },
  // Who had a time or tries when the boards were reset (spec 40-03): 1, or empty.
  11: (/** @type {DatabaseSync} */ db) => {
    const columns = db.prepare("PRAGMA table_info(players)").all();
    if (!columns.some((c) => c.name === "kept")) {
      db.exec("ALTER TABLE players ADD COLUMN kept INTEGER");
    }
  },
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
    // The schema first: a move up to format 6 copies into its new tables.
    db.exec(SCHEMA);
    for (let v = version ?? DB_VERSION; v < DB_VERSION; v++) {
      const move = MOVES[/** @type {keyof typeof MOVES} */ (v)];
      if (typeof move === "function") move(db);
      else db.exec(move);
    }
    // After the moves: an older database has the column only now.
    db.exec("CREATE INDEX IF NOT EXISTS tracks_named ON tracks(named)");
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

/**
 * Give every published track that has none a unique name of its own, drawn at random (spec 20-01).
 * Built-ins, the old ones included (spec 40-03), never have one. Run at every server start: run twice, it changes nothing.
 * @param {DatabaseSync} db @param {() => number} random numbers in [0, 1)
 * @param {typeof BUILT_IN} [builtIns]
 * @returns {number} how many it named
 */
export function nameUnnamed(db, random, builtIns = BUILT_IN) {
  const prints = new Set([
    ...builtIns.map((b) => b.fingerprint),
    ...RETIRED_CODES.map(fingerprintOfCode),
  ]);
  db.exec("BEGIN IMMEDIATE");
  try {
    const rows = db
      .prepare(
        `SELECT id, fingerprint, author FROM tracks
          WHERE published IS NOT NULL AND named IS NULL ORDER BY id`,
      )
      .all()
      .filter((r) => !prints.has(String(r.fingerprint)));
    const taken = rows.length
      ? db
          .prepare("SELECT name_key FROM names")
          .all()
          .map((r) => String(r.name_key))
      : [];
    const add = db.prepare(
      "INSERT INTO names (name, name_key, author, current) VALUES (?, ?, ?, ?)",
    );
    const mark = db.prepare("UPDATE tracks SET named = ? WHERE id = ?");
    for (const row of rows) {
      const name = freeName(random, taken);
      taken.push(name.toLowerCase());
      const { lastInsertRowid } = add.run(name, name.toLowerCase(), row.author, row.id);
      mark.run(lastInsertRowid, row.id);
    }
    db.exec("COMMIT");
    return rows.length;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
