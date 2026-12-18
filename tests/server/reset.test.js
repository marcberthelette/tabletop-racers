// The owner's reset of a player (spec 09-07): `make reset-player PLAYER=<racer name>` deletes every
// time, ghost and try of one player, on every track, and leaves the player, their name and PIN.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { openDatabase } from "../../server/db.js";
import { resetPlayer } from "../../server/reset.js";
import { newId, start } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 18);
const SCRIPT = new URL("../../server/reset-player.js", import.meta.url).pathname;

/**
 * A database with two players: Goofy Taco has times, ghosts and tries on three tracks (one result
 * has tries only), Silly Walrus a time on the first.
 * @param {import("node:sqlite").DatabaseSync} db
 */
function populate(db) {
  const goofy = newId();
  const silly = newId();
  const insert = db.prepare(
    "INSERT INTO players (id, name, name_key, created, active, pin) VALUES (?, ?, ?, ?, ?, 'pinhash')",
  );
  insert.run(goofy, "Goofy Taco", "goofy taco", NOW, NOW);
  insert.run(silly, "Silly Walrus", "silly walrus", NOW, NOW);
  const tracks = ["a", "b", "c"].map((k) => {
    db.prepare("INSERT INTO tracks (fingerprint, mode, seen) VALUES (?, 'laps', 1)").run(
      k.repeat(43),
    );
    return Number(db.prepare("SELECT id FROM tracks WHERE fingerprint = ?").get(k.repeat(43))?.id);
  });
  const result = db.prepare(
    `INSERT INTO results (player, track, layer, laps, time, saved, entry, tries)
      VALUES (?, ?, 0, 3, ?, 1, ?, ?)`,
  );
  const ghost = db.prepare("INSERT INTO ghosts VALUES (?, ?, 0, 3, 'G')");
  tracks.slice(0, 2).forEach((track, i) => {
    result.run(goofy, track, 600 + i, `${i}`.repeat(32), 5);
    ghost.run(goofy, track);
  });
  result.run(goofy, tracks[2], null, null, 2);
  result.run(silly, tracks[0], 900, "f".repeat(32), 1);
  ghost.run(silly, tracks[0]);
  return { goofy, silly };
}

/** @param {import("node:sqlite").DatabaseSync} db @param {string} table @param {string} player */
const count = (db, table, player) =>
  Number(db.prepare(`SELECT count(*) AS n FROM ${table} WHERE player = ?`).get(player)?.n);

test("a reset deletes a player's times, ghosts and tries on every track, and counts the times", () => {
  const db = openDatabase(":memory:");
  const { goofy, silly } = populate(db);
  const done = resetPlayer(db, "Goofy Taco");
  assert.deepEqual(done, { id: goofy, name: "Goofy Taco", deleted: 2 });
  assert.equal(count(db, "results", goofy), 0);
  assert.equal(count(db, "ghosts", goofy), 0);
  // Another player's entries are untouched.
  assert.equal(count(db, "results", silly), 1);
  assert.equal(count(db, "ghosts", silly), 1);
});

test("a reset keeps the account: the player, their name and PIN", () => {
  const db = openDatabase(":memory:");
  const { goofy } = populate(db);
  resetPlayer(db, "Goofy Taco");
  const row = db.prepare("SELECT name, pin FROM players WHERE id = ?").get(goofy);
  assert.deepEqual({ ...row }, { name: "Goofy Taco", pin: "pinhash" });
});

test("a name that is not a player changes nothing", () => {
  const db = openDatabase(":memory:");
  populate(db);
  const before = Number(db.prepare("SELECT count(*) AS n FROM results").get()?.n);
  assert.equal(resetPlayer(db, "Nobody Here"), null);
  assert.equal(resetPlayer(db, "goofy taco"), null, "the name as a board shows it");
  assert.equal(Number(db.prepare("SELECT count(*) AS n FROM results").get()?.n), before);
});

test("a reset twice deletes nothing the second time", () => {
  const db = openDatabase(":memory:");
  populate(db);
  assert.equal(resetPlayer(db, "Goofy Taco")?.deleted, 2);
  assert.equal(resetPlayer(db, "Goofy Taco")?.deleted, 0);
});

test("a reset player can race and send again, and is stored as any player", async (t) => {
  const s = await start(t, { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } });
  const me = await s.claim("Goofy Taco");
  const send = () =>
    s.call("POST", "/runs", {
      body: {
        id: me.id,
        runs: [{ track: "a".repeat(43), mode: "laps", laps: 1, time: 100, ghost: null }],
      },
      token: me.token,
    });
  assert.equal((await send()).status, 200);
  assert.equal(count(s.db, "results", me.id), 1);
  resetPlayer(s.db, "Goofy Taco");
  assert.equal(count(s.db, "results", me.id), 0);
  s.wait(60_000);
  assert.equal((await send()).status, 200);
  assert.equal(count(s.db, "results", me.id), 1);
});

/** Run the owner's script on a data folder. @param {string} data @param {string[]} args */
const script = (data, args) =>
  spawnSync(process.execPath, [SCRIPT, ...args], {
    env: { ...process.env, TABLETOP_RACERS_DATA: data },
    encoding: "utf8",
  });

test("the command prints how many times it deleted; an unknown name or none exits with an error", (t) => {
  const data = `${process.env.TMPDIR ?? "/tmp"}/racers-reset-${process.pid}-${Date.now()}`;
  t.after(() => rmSync(data, { recursive: true, force: true }));
  mkdirSync(join(data, "db"), { recursive: true });
  const db = openDatabase(join(data, "db", "players.sqlite"));
  const { goofy, silly } = populate(db);
  db.close();

  const none = script(data, []);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /Usage: make reset-player PLAYER=/);

  const unknown = script(data, ["Nobody Here"]);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /No player named Nobody Here/);

  const done = script(data, ["Goofy", "Taco"]);
  assert.equal(done.status, 0, done.stderr);
  assert.match(done.stdout, /Deleted 2 times of Goofy Taco/);

  const again = script(data, ["Goofy Taco"]);
  assert.equal(again.status, 0);
  assert.match(again.stdout, /Deleted 0 times of Goofy Taco/);

  const after = openDatabase(join(data, "db", "players.sqlite"));
  assert.equal(count(after, "results", goofy), 0);
  assert.equal(count(after, "results", silly), 1);
  after.close();
});
