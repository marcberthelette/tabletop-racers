// Open tracks and tracks with spots on the server, and the move to database format 11 (spec 30-06):
// published tracks with the old items are unpublished and kept.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { cleanup, DAY } from "../../server/cleanup.js";
import { DB_VERSION, openDatabase } from "../../server/db.js";
import { writeCode } from "../../src/game/code.js";
import { readTrackId, surfacesOf, trackId, writeLayers } from "../../src/game/layers.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { newId, start } from "./helpers.js";

const NOW = Date.UTC(2026, 11, 25);
const PLAIN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const CODE = String(writeCode(PLAIN, "laps"));
/** An old game's honey, and a boost pad, on the first piece after the start. */
const HONEY = `${CODE}.S1B`;
const BOOST = `${CODE}.S1I`;

test("publish: an open track with 40 spots has its own board and the list sends it", async (t) => {
  const s = await start(t, { judge: undefined });
  const me = await s.claim("Goofy Taco");
  const spots = Array.from({ length: 40 }, (_, i) => ({
    type: SPOT_TYPES[0].type,
    x: (i % 10) + 0.5,
    y: Math.floor(i / 10) + 0.5,
  }));
  const open = { ...PLAIN, open: true, boosts: true, spots };
  const surfaces = surfacesOf(String(writeLayers(open, "laps")));
  const fp = fingerprintOfCode(String(trackId(open, "laps")));
  s.wait(6000);
  const put = await s.call("PUT", `/tracks/${fp}`, {
    body: { id: me.id, code: CODE, surfaces },
    token: me.token,
  });
  assert.equal(put.status, 201);
  s.wait(15_000);
  assert.equal((await s.call("GET", `/boards/${fp}/1`)).status, 200);
  s.wait(15_000);
  const list = await s.call("GET", "/tracks?surfaces=1", { id: me.id, token: me.token });
  assert.deepEqual(
    list.body.tracks.map((row) => row.surfaces),
    [surfaces],
  );
});

test("refuse: an older game publishing honey is told the layers are bad", async (t) => {
  const s = await start(t, { judge: undefined });
  const me = await s.claim("Goofy Taco");
  s.wait(6000);
  const put = await s.call("PUT", `/tracks/${fingerprintOfCode(HONEY)}`, {
    body: { id: me.id, code: CODE, surfaces: "S1B" },
    token: me.token,
  });
  assert.equal(put.status, 400);
  assert.equal(put.body.error, "bad layers");
});

/**
 * A database file as format 10 left it: a named honey track with two versions and a result, a
 * named boost track, and their author.
 * @param {import("node:test").TestContext} t
 */
function formatTen(t) {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-f11-${process.pid}-${Date.now()}-${Math.random()}.sqlite`;
  t.after(() => rmSync(file, { force: true }));
  const db = openDatabase(file);
  const id = newId();
  db.prepare(
    "INSERT INTO players (id, name, name_key, created, active) VALUES (?, 'Goofy Taco', 'goofy taco', ?, ?)",
  ).run(id, NOW, NOW);
  const track = db.prepare(
    "INSERT INTO tracks (id, fingerprint, code, mode, published, author, seen) VALUES (?, ?, ?, 'laps', ?, ?, ?)",
  );
  const other = `${String(writeCode(SHORT_LOOP, "laps"))}.S1B`;
  track.run(901, fingerprintOfCode(HONEY), HONEY, NOW, id, NOW);
  track.run(902, fingerprintOfCode(other), other, NOW, id, NOW);
  track.run(903, fingerprintOfCode(BOOST), BOOST, NOW, id, NOW);
  const name = db.prepare(
    "INSERT INTO names (id, name, name_key, author, current) VALUES (?, ?, ?, ?, ?)",
  );
  name.run(91, "Sticky Toast", "sticky toast", id, 902);
  name.run(92, "Crunchy Spoon", "crunchy spoon", id, 903);
  db.exec("UPDATE tracks SET named = 91 WHERE id IN (901, 902)");
  db.exec("UPDATE tracks SET named = 92 WHERE id = 903");
  db.prepare("UPDATE meta SET value = '10' WHERE key = 'version'").run();
  db.close();
  return { file, id };
}

/** @param {import("node:sqlite").DatabaseSync} db */
const rows = (db) =>
  db.prepare("SELECT id, code, published, named FROM tracks WHERE id > 900 ORDER BY id").all();

test("move: the honey tracks are unpublished and unnamed, the boost one is unchanged", (t) => {
  const { file } = formatTen(t);
  assert.equal(readTrackId(HONEY).ok, false);
  assert.equal(readTrackId(BOOST).ok, true);
  const db = openDatabase(file);
  assert.equal(DB_VERSION, 11);
  const after = rows(db);
  assert.deepEqual(
    after.map((r) => [r.id, r.published, r.named]),
    [
      [901, null, null],
      [902, null, null],
      [903, NOW, 92],
    ],
  );
  assert.equal(after[0].code, HONEY);
  assert.deepEqual(
    db
      .prepare("SELECT id FROM names WHERE id > 90")
      .all()
      .map((r) => r.id),
    [92],
  );
  db.close();
  const again = openDatabase(file);
  assert.deepEqual(rows(again), after);
  again.close();
});

test("kept: the cleanup keeps a retired track with no results, and its author", (t) => {
  const { file, id } = formatTen(t);
  const db = openDatabase(file);
  cleanup(db, NOW + 8 * DAY);
  assert.equal(rows(db).length, 3);
  assert.ok(db.prepare("SELECT 1 FROM players WHERE id = ?").get(id));
  // Inactive for a year, the account goes; the track stays.
  cleanup(db, NOW + 366 * DAY);
  assert.equal(db.prepare("SELECT 1 FROM players WHERE id = ?").get(id), undefined);
  assert.equal(rows(db).length, 3);
  db.close();
});
