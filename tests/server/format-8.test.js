// The move to database format 8 (spec 09-07): the table of flagged runs and the check version on a
// result are gone, every entry stored before is still on its board, a second start does nothing,
// and a move that fails leaves the database as it was.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import test from "node:test";
import { createBoards } from "../../server/boards.js";
import { openDatabase } from "../../server/db.js";
import { BUILT_IN, newId } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 18);
const SHORT = BUILT_IN[0].fingerprint;

/**
 * A database file as format 7 left it: results with a check version, a table of flags, two
 * players with an entry each on a built-in track (one checked, one not), and a player with tries
 * only.
 * @param {import("node:test").TestContext} t
 */
function formatSeven(t) {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-f8-${process.pid}-${Date.now()}-${Math.random()}.sqlite`;
  t.after(() => rmSync(file, { force: true }));
  const db = openDatabase(file);
  createBoards(db, () => NOW, BUILT_IN);
  const track = Number(db.prepare("SELECT id FROM tracks WHERE fingerprint = ?").get(SHORT)?.id);
  const ids = [newId(), newId(), newId()];
  ["Goofy Taco", "Silly Walrus", "Wacky Narwhal"].forEach((name, i) => {
    db.prepare(
      "INSERT INTO players (id, name, name_key, created, active, pin) VALUES (?, ?, ?, ?, ?, NULL)",
    ).run(ids[i], name, name.toLowerCase(), NOW, NOW);
  });
  const put = db.prepare(
    `INSERT INTO results (player, track, layer, laps, time, saved, entry, place, tries)
      VALUES (?, ?, 0, 3, ?, ?, ?, NULL, ?)`,
  );
  put.run(ids[0], track, 600, 1, "a".repeat(32), 4);
  put.run(ids[1], track, 700, 2, "b".repeat(32), null);
  put.run(ids[2], track, null, null, null, 2);
  const ghost = db.prepare("INSERT INTO ghosts VALUES (?, ?, 0, 3, ?)");
  ghost.run(ids[0], track, "G1");
  ghost.run(ids[1], track, "G2");
  // As format 7 had them.
  db.exec("ALTER TABLE results ADD COLUMN checked INTEGER");
  db.prepare("UPDATE results SET checked = 1 WHERE player = ?").run(ids[0]);
  db.exec(`CREATE TABLE flags (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
    laps INTEGER NOT NULL, time INTEGER NOT NULL, ghost TEXT, place TEXT, reason TEXT NOT NULL,
    version INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, track, mode, laps)) STRICT`);
  db.prepare("INSERT INTO flags VALUES (?, ?, 'laps', 1, 50, NULL, NULL, 'speed', 1, 9)").run(
    ids[1],
    SHORT,
  );
  db.prepare("UPDATE meta SET value = '7' WHERE key = 'version'").run();
  db.close();
  return { file, ids };
}

/** @param {import("node:sqlite").DatabaseSync} db */
const board = (db) =>
  createBoards(db, () => NOW, BUILT_IN)
    .read(SHORT, 3)
    ?.top.map((r) => [r.name, r.time]);

test("format 7 moves up to 8: the entries stay on their board, the flags and the check version go", (t) => {
  const { file } = formatSeven(t);
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "11");
  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name = 'flags'").get(), undefined);
  assert.equal(
    db
      .prepare("PRAGMA table_info(results)")
      .all()
      .some((c) => c.name === "checked"),
    false,
  );
  // Every entry is on its board as before, the unchecked one too: no entry is checked again.
  assert.deepEqual(board(db), [
    ["Goofy Taco", 600],
    ["Silly Walrus", 700],
  ]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM results").get()?.n, 3);
  assert.equal(db.prepare("SELECT count(*) AS n FROM ghosts").get()?.n, 2);
  assert.equal(
    db.prepare("SELECT tries FROM results WHERE tries = 4 OR tries = 2").all().length,
    2,
    "the tries stay",
  );
  db.close();
});

test("a second start does nothing", (t) => {
  const { file } = formatSeven(t);
  openDatabase(file).close();
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "11");
  assert.equal(db.prepare("SELECT count(*) AS n FROM results").get()?.n, 3);
  assert.deepEqual(board(db), [
    ["Goofy Taco", 600],
    ["Silly Walrus", 700],
  ]);
  db.close();
});

test("a move that fails leaves format 7 as it was: the flags, the check version, the entries", (t) => {
  const { file } = formatSeven(t);
  // A column in an index cannot be dropped, so the move fails after it dropped the flags.
  const broken = openDatabaseRaw(file);
  broken.exec("CREATE INDEX blocks_the_move ON results(checked)");
  broken.close();
  assert.throws(() => openDatabase(file));
  const after = openDatabaseRaw(file);
  assert.equal(after.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "7");
  assert.equal(after.prepare("SELECT count(*) AS n FROM flags").get()?.n, 1);
  assert.equal(after.prepare("SELECT count(*) AS n FROM results WHERE checked = 1").get()?.n, 1);
  assert.equal(after.prepare("SELECT count(*) AS n FROM results").get()?.n, 3);
  after.close();
});

/** The file as it is, with no moves. @param {string} file */
function openDatabaseRaw(file) {
  const { DatabaseSync } = /** @type {typeof import("node:sqlite")} */ (
    globalThis.process.getBuiltinModule("node:sqlite")
  );
  return new DatabaseSync(file);
}
