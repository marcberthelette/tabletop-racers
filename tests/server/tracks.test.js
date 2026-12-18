// Spec 09-06, part (a): the database of format 6 keeps tracks, each player's results on them and
// their ghosts apart, and a run or a try on a track the server has not seen makes an unpublished
// track with its fingerprint alone.
import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { RULES_VERSION } from "../../src/game/rules.js";
import { BUILT_IN } from "../../server/boards.js";
import { cleanup, DAY } from "../../server/cleanup.js";
import { openDatabase } from "../../server/db.js";
import { fingerprintOf, newId, run, start } from "./helpers.js";

const SEND = "11111111-1111-4111-8111-111111111111";
const OWN = fingerprintOf("my own track");
const own = (/** @type {object} */ change = {}) => run({ track: OWN, ...change });
const ghost = Buffer.from(new Int16Array(12).buffer).toString("base64");

/** @param {Awaited<ReturnType<typeof start>>} s */
const tracksOf = (s) =>
  s.db.prepare("SELECT fingerprint, code, mode, published, author FROM tracks").all();

test("a database of format 5 moves to format 6 and loses no time, ghost, try or flag", (t) => {
  const file = `${process.env.TMPDIR ?? "/tmp"}/racers-tracks-${process.pid}-${Date.now()}.sqlite`;
  t.after(() => rmSync(file, { force: true }));
  const old = new DatabaseSync(file);
  const id = newId();
  const other = fingerprintOf("other");
  old.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    INSERT INTO meta VALUES ('version', '5');
    CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, active INTEGER NOT NULL, pin TEXT) STRICT;
    INSERT INTO players VALUES ('${id}', 'Crunchy Toaster', 'crunchy toaster', 1, 1, NULL);
    CREATE TABLE runs (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
      laps INTEGER NOT NULL, time INTEGER NOT NULL, ghost TEXT, saved INTEGER NOT NULL,
      entry TEXT, place TEXT, checked INTEGER, PRIMARY KEY (player, track, mode, laps)) STRICT;
    INSERT INTO runs VALUES ('${id}', '${OWN}', 'laps', 3, 100, '${ghost}', 5, 'aaaa', '[1,2]', 2);
    INSERT INTO runs VALUES ('${id}', '${OWN}', 'laps', 2, 90, NULL, 6, 'bbbb', NULL, NULL);
    CREATE TABLE tries (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
      laps INTEGER NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (player, track, mode, laps)) STRICT;
    INSERT INTO tries VALUES ('${id}', '${OWN}', 'laps', 3, 7);
    INSERT INTO tries VALUES ('${id}', '${other}', 'laps', 1, 2);
    CREATE TABLE flags (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
      laps INTEGER NOT NULL, time INTEGER NOT NULL, ghost TEXT, place TEXT, reason TEXT NOT NULL,
      version INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (player, track, mode, laps)) STRICT;
    INSERT INTO flags VALUES ('${id}', '${OWN}', 'laps', 1, 50, NULL, NULL, 'speed', 1, 9);
  `);
  old.close();
  const db = openDatabase(file);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "6");
  const results = db
    .prepare(
      `SELECT t.fingerprint, r.laps, r.layer, r.time, r.saved, r.entry, r.place, r.checked, r.tries
        FROM results r JOIN tracks t ON t.id = r.track WHERE r.player = ? ORDER BY t.fingerprint, r.laps`,
    )
    .all(id);
  assert.deepEqual(
    results.map((r) => ({ ...r })),
    [
      {
        fingerprint: other,
        laps: 1,
        layer: 0,
        time: null,
        saved: null,
        entry: null,
        place: null,
        checked: null,
        tries: 2,
      },
      {
        fingerprint: OWN,
        laps: 2,
        layer: 0,
        time: 90,
        saved: 6,
        entry: "bbbb",
        place: null,
        checked: null,
        tries: null,
      },
      {
        fingerprint: OWN,
        laps: 3,
        layer: 0,
        time: 100,
        saved: 5,
        entry: "aaaa",
        place: "[1,2]",
        checked: 2,
        tries: 7,
      },
    ],
  );
  assert.equal(db.prepare("SELECT count(*) AS n FROM ghosts").get()?.n, 1);
  assert.equal(db.prepare("SELECT ghost FROM ghosts").get()?.ghost, ghost);
  // Every track is unpublished, with no code and no author.
  const tracks = db.prepare("SELECT fingerprint, code, mode, published, author FROM tracks").all();
  assert.deepEqual(tracks.map((r) => r.fingerprint).sort(), [other, OWN].sort());
  for (const row of tracks)
    assert.deepEqual([row.code, row.published, row.author], [null, null, null]);
  assert.equal(db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 1);
  assert.equal(
    db.prepare("SELECT name FROM sqlite_master WHERE name IN ('runs', 'tries')").get(),
    undefined,
  );
  db.close();
  // Opened again it is left as it is.
  const again = openDatabase(file);
  assert.equal(again.prepare("SELECT count(*) AS n FROM results").get()?.n, 3);
  again.close();
});

test("the built-in tracks are rows of their own: published, with their code and no author", async (t) => {
  const s = await start(t);
  const rows = tracksOf(s);
  assert.equal(rows.length, BUILT_IN.length);
  for (const b of BUILT_IN) {
    const row = rows.find((r) => r.fingerprint === b.fingerprint);
    assert.ok(row, b.name);
    assert.equal(typeof row.code, "string");
    assert.equal(row.mode, b.mode);
    assert.ok(Number(row.published) > 0);
    assert.equal(row.author, null);
  }
});

test("a run on a track the server has not seen makes an unpublished track: fingerprint only", async (t) => {
  const s = await start(t);
  const me = await s.claim("Crunchy Toaster");
  const answer = await s.call("POST", "/runs", {
    body: { id: me.id, runs: [own()] },
    token: me.token,
  });
  assert.equal(answer.status, 200);
  const row = tracksOf(s).find((r) => r.fingerprint === OWN);
  assert.ok(row);
  assert.deepEqual([row.code, row.published, row.author, row.mode], [null, null, null, "laps"]);
  // It is stored but never shown: no board for it.
  assert.equal((await s.call("GET", `/boards/${OWN}/3`)).status, 404);
  // A second run on it reuses the row.
  await s.call("POST", "/runs", { body: { id: me.id, runs: [own({ laps: 2 })] }, token: me.token });
  assert.equal(tracksOf(s).filter((r) => r.fingerprint === OWN).length, 1);
});

test("a run on a known track with another mode is refused, and stores nothing", async (t) => {
  const s = await start(t);
  const me = await s.claim("Crunchy Toaster");
  await s.call("POST", "/runs", { body: { id: me.id, runs: [own()] }, token: me.token });
  const answer = await s.call("POST", "/runs", {
    body: { id: me.id, runs: [own({ mode: "aToB", laps: 1 })] },
    token: me.token,
  });
  assert.equal(answer.status, 400);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM results").get()?.n, 1);
});

test("tries are counted on any track, and a track with only tries has no time on a board", async (t) => {
  const s = await start(t);
  const me = await s.claim("Crunchy Toaster");
  s.wait(60_000);
  const answer = await s.call("POST", "/runs", {
    body: {
      id: me.id,
      rules: RULES_VERSION,
      send: SEND,
      runs: [],
      tries: [{ track: OWN, mode: "laps", laps: 3, count: 2 }],
    },
    token: me.token,
  });
  assert.equal(answer.status, 200);
  const row = s.db
    .prepare(
      "SELECT r.tries, r.time FROM results r JOIN tracks t ON t.id = r.track WHERE t.fingerprint = ?",
    )
    .get(OWN);
  assert.deepEqual({ ...row }, { tries: 2, time: null });
  assert.equal(tracksOf(s).find((r) => r.fingerprint === OWN)?.published, null);
});

test("Delete my times removes results and ghosts; an unpublished track left empty is cleaned up", async (t) => {
  const s = await start(t);
  const me = await s.claim("Crunchy Toaster");
  await s.call("POST", "/runs", { body: { id: me.id, runs: [own()] }, token: me.token });
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM ghosts").get()?.n, 1);
  const gone = await s.call("DELETE", `/players/${me.id}/runs`, { token: me.token });
  assert.equal(gone.status, 204);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM results").get()?.n, 0);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM ghosts").get()?.n, 0);
  assert.ok(
    tracksOf(s).some((r) => r.fingerprint === OWN),
    "the track row waits for the cleanup",
  );
  cleanup(s.db, s.now() + DAY);
  assert.ok(!tracksOf(s).some((r) => r.fingerprint === OWN), "the cleanup deletes it");
  assert.equal(tracksOf(s).length, BUILT_IN.length, "built-in tracks stay");
});

test("a name with only tries still counts as unused after 7 days", async (t) => {
  const s = await start(t);
  const me = await s.claim("Crunchy Toaster");
  s.wait(60_000);
  await s.call("POST", "/runs", {
    body: {
      id: me.id,
      rules: RULES_VERSION,
      send: SEND,
      runs: [],
      tries: [{ track: OWN, mode: "laps", laps: 3, count: 1 }],
    },
    token: me.token,
  });
  cleanup(s.db, s.now() + 8 * DAY);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM players").get()?.n, 0);
});
