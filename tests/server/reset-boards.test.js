// The owner's reset of the leaderboard (spec 40-03): `make reset-boards CONFIRM=yes` deletes every
// time, ghost and try and the old built-in tracks; accounts and published tracks stay.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { DAY, cleanup } from "../../server/cleanup.js";
import { nameUnnamed, openDatabase } from "../../server/db.js";
import { resetBoards } from "../../server/reset.js";
import { mulberry32 } from "../../src/game/rng.js";
import { RETIRED_CODES } from "../../src/game/tracks.js";
import { newId } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 18);
const SCRIPT = new URL("../../server/reset-boards.js", import.meta.url).pathname;
const [OLD_PLAIN, OLD_SHARED] = RETIRED_CODES;

/**
 * Two old built-in rows, a player's track published and named on an old built-in's road, one never
 * published, and a player with a time and tries, another with tries only, a third who never raced.
 * @param {import("node:sqlite").DatabaseSync} db
 */
function populate(db) {
  const [racer, tried, idle] = [newId(), newId(), newId()];
  const player = db.prepare(
    "INSERT INTO players (id, name, name_key, created, active, pin) VALUES (?, ?, ?, ?, ?, 'pinhash')",
  );
  player.run(racer, "Goofy Taco", "goofy taco", NOW, NOW);
  player.run(tried, "Silly Walrus", "silly walrus", NOW, NOW);
  player.run(idle, "Sleepy Muffin", "sleepy muffin", NOW, NOW);
  const track = db.prepare(
    "INSERT INTO tracks (fingerprint, code, mode, published, author, seen) VALUES (?, ?, 'laps', ?, ?, 1)",
  );
  const add = (/** @type {string | null} */ code, /** @type {string} */ key, author = null) =>
    Number(track.run(key, code, code === null ? null : NOW, author).lastInsertRowid);
  const old = add(OLD_PLAIN, fingerprintOfCode(OLD_PLAIN));
  const mine = add(OLD_SHARED, fingerprintOfCode(OLD_SHARED), /** @type {any} */ (racer));
  const unpublished = add(null, "u".repeat(43));
  const named = db
    .prepare("INSERT INTO names (name, name_key, author, current) VALUES (?, ?, ?, ?)")
    .run("Kitchen", "kitchen", racer, mine).lastInsertRowid;
  db.prepare("UPDATE tracks SET named = ? WHERE id = ?").run(named, mine);
  const result = db.prepare(
    `INSERT INTO results (player, track, layer, laps, time, saved, entry, tries)
      VALUES (?, ?, 0, 3, ?, 1, ?, ?)`,
  );
  const ghost = db.prepare("INSERT INTO ghosts VALUES (?, ?, 0, 3, 'G')");
  for (const [i, id] of [old, mine, unpublished].entries()) {
    result.run(racer, id, 600 + i, `${i}`.repeat(32), 5);
    ghost.run(racer, id);
  }
  result.run(tried, old, null, null, 2);
  return { racer, tried, idle };
}

const count = (/** @type {import("node:sqlite").DatabaseSync} */ db, /** @type {string} */ table) =>
  Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n);
const codes = (/** @type {import("node:sqlite").DatabaseSync} */ db) =>
  db
    .prepare("SELECT code FROM tracks WHERE code IS NOT NULL ORDER BY id")
    .all()
    .map((r) => r.code);

test("reset: boards are empty, the player's track stays listed and the old built-ins are gone", () => {
  const db = openDatabase(":memory:");
  populate(db);
  assert.deepEqual(resetBoards(db, true), { times: 3, tracks: 1 });
  for (const table of ["results", "ghosts"]) assert.equal(count(db, table), 0, table);
  assert.deepEqual(codes(db), [OLD_SHARED]);
  assert.equal(count(db, "names"), 1);
  assert.equal(count(db, "players"), 3);
});

test("accounts: a player whose only times were deleted is kept by the 7-day cleanup", () => {
  const db = openDatabase(":memory:");
  const { tried } = populate(db);
  resetBoards(db, true);
  assert.deepEqual(cleanup(db, NOW + 8 * DAY), { quiet: 0, unused: 1 });
  const left = db.prepare("SELECT id, pin FROM players ORDER BY name").all();
  assert.deepEqual(
    left.map((r) => r.pin),
    ["pinhash", "pinhash"],
  );
  assert.ok(left.some((r) => r.id === tried));
  // The 12-month cleanup is as before.
  assert.equal(cleanup(db, NOW + 366 * DAY).quiet, 2);
});

test("unconfirmed: it says what it would delete and changes nothing", () => {
  const db = openDatabase(":memory:");
  populate(db);
  assert.deepEqual(resetBoards(db, false), { times: 3, tracks: 1 });
  assert.equal(count(db, "results"), 4);
  assert.equal(codes(db).length, 2);
});

test("twice: the second run deletes nothing", () => {
  const db = openDatabase(":memory:");
  populate(db);
  resetBoards(db, true);
  assert.deepEqual(resetBoards(db, true), { times: 0, tracks: 0 });
});

test("a server start never gives a name to an old built-in row", () => {
  const db = openDatabase(":memory:");
  db.prepare(
    "INSERT INTO tracks (fingerprint, code, mode, published, seen) VALUES (?, ?, 'laps', 1, 1)",
  ).run(fingerprintOfCode(OLD_PLAIN), OLD_PLAIN);
  assert.equal(nameUnnamed(db, mulberry32(1)), 0);
  assert.equal(count(db, "names"), 0);
});

test("the command: without CONFIRM=yes it fails and keeps everything; with it, it deletes", (t) => {
  const data = join(process.env.TMPDIR ?? "/tmp", `reset-boards-${process.pid}`);
  t.after(() => rmSync(data, { recursive: true, force: true }));
  mkdirSync(join(data, "db"), { recursive: true });
  const file = join(data, "db", "players.sqlite");
  const db = openDatabase(file);
  populate(db);
  db.close();
  const run = (/** @type {string[]} */ ...args) =>
    spawnSync(process.execPath, [SCRIPT, ...args], {
      env: { ...process.env, TABLETOP_RACERS_DATA: data },
      encoding: "utf8",
    });
  const refused = run();
  assert.equal(refused.status, 1);
  assert.match(refused.stderr, /would delete 3 times and 1 old track/);
  const done = run("--confirm");
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /Deleted 3 times and 1 old track/);
});

test("never run by CI: no workflow names it", () => {
  const folder = new URL("../../.github/workflows/", import.meta.url);
  for (const name of readdirSync(folder)) {
    assert.ok(!readFileSync(new URL(name, folder), "utf8").includes("reset-boards"), name);
  }
});
