// The move to database format 9 (spec 20-01): every published track has a unique name, nothing
// stored before is lost, a second start renames nothing, and an author is not cleaned away.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import test from "node:test";
import { createBoards } from "../../server/boards.js";
import { cleanup, DAY } from "../../server/cleanup.js";
import { nameUnnamed, openDatabase } from "../../server/db.js";
import { readTrackName } from "../../src/game/track-names.js";
import { mulberry32 } from "../../src/game/rng.js";
import { BUILT_IN, fingerprintOf, newId, start } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 23);
const SHORT = BUILT_IN[0].fingerprint;

/** The tracks table as format 8 had it. */
const TRACKS_8 = `CREATE TABLE tracks (id INTEGER PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE,
  code TEXT UNIQUE, mode TEXT NOT NULL, published INTEGER,
  author TEXT REFERENCES players(id) ON DELETE SET NULL, seen INTEGER NOT NULL) STRICT`;

/** @param {string} file */
function raw(file) {
  const { DatabaseSync } = /** @type {typeof import("node:sqlite")} */ (
    globalThis.process.getBuiltinModule("node:sqlite")
  );
  return new DatabaseSync(file);
}

/**
 * A database file as format 8 left it: two published tracks, one built-in, a result and ghost on
 * each published one.
 * @param {import("node:test").TestContext} t
 */
function formatEight(t) {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-f9-${process.pid}-${Date.now()}-${Math.random()}.sqlite`;
  t.after(() => rmSync(file, { force: true }));
  openDatabase(file).close();
  const db = raw(file);
  db.exec("PRAGMA foreign_keys = OFF");
  db.exec(`DROP TABLE names; DROP TABLE tracks; ${TRACKS_8}`);
  const id = newId();
  db.prepare(
    "INSERT INTO players (id, name, name_key, created, active) VALUES (?, 'Goofy Taco', 'goofy taco', ?, ?)",
  ).run(id, NOW, NOW);
  const track = db.prepare(
    "INSERT INTO tracks (id, fingerprint, code, mode, published, author, seen) VALUES (?, ?, ?, 'laps', ?, ?, ?)",
  );
  track.run(1, SHORT, BUILT_IN[0].code, NOW, null, NOW);
  track.run(2, fingerprintOf("one"), "code one", NOW, id, NOW);
  track.run(3, fingerprintOf("two"), "code two", NOW, id, NOW);
  for (const n of [2, 3]) {
    db.prepare(
      "INSERT INTO results (player, track, layer, laps, time, saved, entry) VALUES (?, ?, 0, 1, 500, 1, ?)",
    ).run(id, n, String(n).repeat(32));
    db.prepare("INSERT INTO ghosts VALUES (?, ?, 0, 1, 'G')").run(id, n);
  }
  db.prepare("UPDATE meta SET value = '8' WHERE key = 'version'").run();
  db.close();
  return { file, id };
}

/** @param {import("node:sqlite").DatabaseSync} db */
const names = (db) =>
  db
    .prepare(
      `SELECT t.id, n.name, n.author, n.current FROM tracks t LEFT JOIN names n ON n.id = t.named
        ORDER BY t.id`,
    )
    .all()
    .map((r) => ({ ...r }));

test("the move gives each published track a different name and loses nothing", (t) => {
  const { file, id } = formatEight(t);
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "11");
  assert.equal(nameUnnamed(db, mulberry32(1), BUILT_IN), 2);
  const [builtIn, one, two] = names(db);
  assert.equal(builtIn.name, null);
  for (const row of [one, two]) {
    assert.ok(readTrackName(row.name));
    assert.equal(row.author, id);
    assert.equal(row.current, row.id);
  }
  assert.notEqual(String(one.name).toLowerCase(), String(two.name).toLowerCase());
  assert.equal(db.prepare("SELECT count(*) AS n FROM results").get()?.n, 2);
  assert.equal(db.prepare("SELECT count(*) AS n FROM ghosts").get()?.n, 2);
  db.close();
});

test("run twice, no name changes", (t) => {
  const { file } = formatEight(t);
  const db = openDatabase(file);
  nameUnnamed(db, mulberry32(1), BUILT_IN);
  const before = names(db);
  db.close();
  const again = openDatabase(file);
  assert.equal(nameUnnamed(again, mulberry32(2), BUILT_IN), 0);
  assert.deepEqual(names(again), before);
  again.close();
});

test("a server start names a track left unnamed", async (t) => {
  const { file } = formatEight(t);
  const db = openDatabase(file);
  await start(t, { db });
  assert.ok(names(db)[1].name);
  assert.equal(names(db)[0].name, null);
});

test("an author who opts out leaves the name with no author", async (t) => {
  const s = await start(t);
  const me = await s.claim("Goofy Taco");
  s.db
    .prepare(
      "INSERT INTO tracks (fingerprint, code, mode, published, author, seen) VALUES (?, 'c', 'laps', 1, ?, 1)",
    )
    .run(fingerprintOf("mine"), me.id);
  assert.equal(nameUnnamed(s.db, mulberry32(3), BUILT_IN), 1);
  const { status } = await s.call("DELETE", `/players/${me.id}`, { token: me.token });
  assert.equal(status, 204);
  const row = s.db.prepare("SELECT name, author FROM names").get();
  assert.ok(row?.name);
  assert.equal(row?.author, null);
});

test("the cleanup keeps an author with no times, and only an author", () => {
  const db = openDatabase(":memory:");
  createBoards(db, () => NOW, BUILT_IN);
  const player = db.prepare(
    "INSERT INTO players (id, name, name_key, created, active) VALUES (?, ?, ?, ?, ?)",
  );
  for (const [id, name] of [
    ["named", "Goofy Taco"],
    ["publisher", "Silly Walrus"],
    ["nobody", "Wacky Narwhal"],
  ]) {
    player.run(id, name, name.toLowerCase(), NOW, NOW);
  }
  const track = db.prepare(
    "INSERT INTO tracks (id, fingerprint, code, mode, published, author, seen) VALUES (?, ?, ?, 'laps', 1, ?, 1)",
  );
  track.run(100, fingerprintOf("a"), "a", null);
  track.run(101, fingerprintOf("b"), "b", "publisher");
  db.prepare(
    "INSERT INTO names (name, name_key, author, current) VALUES ('Hot Jam', 'hot jam', 'named', 100)",
  ).run();
  assert.equal(cleanup(db, NOW + 8 * DAY).unused, 1);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM players ORDER BY id")
      .all()
      .map((r) => r.id),
    ["named", "publisher"],
  );
});
