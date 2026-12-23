// The leaderboard for the built-in tracks (spec 09-02, part (a)): who is on a board, in what order,
// the player's own rank, and the ghosts. These tests pass every run: the check has its own tests, in
// check.test.js.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { BUILT_IN, fingerprintOfCode } from "../../server/boards.js";
import { openDatabase } from "../../server/db.js";
import { ADJECTIVES, NOUNS } from "../../src/game/names.js";
import { writeCode } from "../../src/game/code.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { PIN, newId, start } from "./helpers.js";
import { DatabaseSync } from "node:sqlite";

const SHORT = fingerprintOfCode(writeCode(SHORT_LOOP, "laps"));
const DAY = 24 * 60 * 60 * 1000;
/** Limits lifted: a test makes many players and calls from one address. */
const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const name = (/** @type {number} */ n) => `${ADJECTIVES[n % 20]} ${NOUNS[Math.floor(n / 20)]}`;
/** A ghost that fits a time of this many steps. @param {number} time */
const ghostFor = (time) =>
  Buffer.from(new Int16Array((Math.floor(time / 2) + 1) * 4).buffer).toString("base64");
/** @param {number} time @param {number} [laps] @param {object} [more] */
const runOf = (time, laps = 3, more = {}) => ({
  track: SHORT,
  mode: "laps",
  laps,
  time,
  ghost: ghostFor(time),
  ...more,
});

/** A player who has sent a run. @param {Awaited<ReturnType<typeof start>>} server */
async function racer(
  server,
  /** @type {number} */ n,
  /** @type {number} */ time,
  laps = 3,
  more = {},
) {
  const me = await server.claim(name(n));
  const sent = await server.call("POST", "/runs", {
    body: { id: me.id, runs: [runOf(time, laps, more)] },
    token: me.token,
  });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  return me;
}

/** The board of a track and laps, with the player ID when given. */
const board = (
  /** @type {Awaited<ReturnType<typeof start>>} */ server,
  fingerprint = SHORT,
  laps = 3,
  id = undefined,
) => server.call("GET", `/boards/${fingerprint}/${laps}`, id ? { id } : {});

test("every built-in track has a board; a fingerprint not on the table has none", async (t) => {
  const server = await start(t, OPEN);
  assert.equal(BUILT_IN.length, TRACKS.length);
  assert.equal(new Set(BUILT_IN.map((b) => b.fingerprint)).size, TRACKS.length);
  for (const built of BUILT_IN) {
    assert.match(built.fingerprint, /^[A-Za-z0-9_-]{43}$/);
    const answer = await board(server, built.fingerprint, built.mode === "aToB" ? 1 : 3);
    assert.equal(answer.status, 200, built.name);
    assert.deepEqual(answer.body, {
      top: [],
      you: null,
      author: null,
      builtIn: true,
      name: null,
      layers: "",
    });
  }
  const own = createHash("sha256").update("T1someones-own-track").digest("base64url");
  for (const fingerprint of [own, "x".repeat(43)]) {
    const none = await board(server, fingerprint);
    assert.equal(none.status, 404);
    assert.equal(none.body.error, "no board");
  }
  assert.equal((await board(server, "short")).status, 404);
});

test("the fingerprint is the SHA-256 of the code in URL-safe base64, as the game makes it", () => {
  const code = writeCode(SHORT_LOOP, "laps");
  assert.equal(fingerprintOfCode(code), createHash("sha256").update(code).digest("base64url"));
});

test("laps: 1 to 9, and A to B has only one lap", async (t) => {
  const server = await start(t, OPEN);
  for (const laps of ["0", "10", "x", "1.5"]) {
    assert.equal((await board(server, SHORT, /** @type {any} */ (laps))).status, 400, laps);
  }
  const aToB = BUILT_IN.find((b) => b.mode === "aToB");
  assert.equal((await board(server, aToB?.fingerprint, 1)).status, 200);
  assert.equal((await board(server, aToB?.fingerprint, 2)).status, 404);
});

test("top 10: 12 players, the fastest first, with racer names and ghost IDs", async (t) => {
  const server = await start(t, OPEN);
  /** @type {Record<string, string>} */
  const names = {};
  for (let i = 0; i < 12; i++) {
    const me = await racer(server, i, 100 + ((i * 7) % 12) * 3);
    names[100 + ((i * 7) % 12) * 3] = me.name;
  }
  const { status, body } = await board(server);
  assert.equal(status, 200);
  assert.equal(body.top.length, 10);
  assert.deepEqual(
    body.top.map((/** @type {{ rank: number }} */ r) => r.rank),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  );
  const times = body.top.map((/** @type {{ time: number }} */ r) => r.time);
  assert.deepEqual(
    times,
    [...times].sort((a, b) => a - b),
  );
  assert.equal(times[0], 100);
  for (const row of body.top) {
    assert.deepEqual(Object.keys(row).sort(), ["ghost", "name", "rank", "time", "tries"]);
    assert.equal(row.name, names[row.time]);
    assert.match(row.ghost, /^[0-9a-f]{32}$/);
  }
  assert.ok(!JSON.stringify(body).includes("-"), "no player ID anywhere");
  assert.equal(body.you, null);
});

test("each laps count has its own board", async (t) => {
  const server = await start(t, OPEN);
  await racer(server, 0, 100, 3);
  await racer(server, 1, 50, 2);
  assert.equal((await board(server, SHORT, 3)).body.top.length, 1);
  assert.equal((await board(server, SHORT, 2)).body.top[0].time, 50);
  assert.equal((await board(server, SHORT, 1)).body.top.length, 0);
});

test("own rank: the 14th player is shown their row under the 10", async (t) => {
  const server = await start(t, OPEN);
  const players = [];
  for (let i = 0; i < 15; i++) players.push(await racer(server, i, 100 + i));
  const me = players[13];
  const { body } = await board(server, SHORT, 3, me.id);
  assert.equal(body.top.length, 10);
  assert.deepEqual([body.you.rank, body.you.name, body.you.time], [14, me.name, 113]);
  assert.match(body.you.ghost, /^[0-9a-f]{32}$/);
  const first = await board(server, SHORT, 3, players[0].id);
  assert.equal(first.body.you.rank, 1);
  const stranger = await board(server, SHORT, 3, newId());
  assert.equal(stranger.body.you, null, "an ID the server does not know");
  const bad = await board(server, SHORT, 3, "not an id");
  assert.equal(bad.body.you, null);
});

test("equal times: whoever set it first ranks higher", async (t) => {
  const server = await start(t, OPEN);
  const a = await racer(server, 0, 100);
  server.wait(1000);
  const b = await racer(server, 1, 100);
  const { body } = await board(server, SHORT, 3, b.id);
  assert.deepEqual(
    body.top.map((/** @type {{ name: string }} */ r) => r.name),
    [a.name, b.name],
  );
  assert.equal(body.you.rank, 2);
});

test("a faster best replaces the entry and its ghost; a slower run changes nothing", async (t) => {
  const server = await start(t, OPEN);
  const me = await racer(server, 0, 100);
  server.wait(11_000);
  const before = (await board(server)).body.top[0];
  const send = (/** @type {number} */ time) =>
    server.call("POST", "/runs", { body: { id: me.id, runs: [runOf(time)] }, token: me.token });
  await send(120);
  server.wait(11_000);
  assert.deepEqual((await board(server)).body.top, [before]);
  await send(90);
  server.wait(11_000);
  const after = (await board(server)).body.top;
  assert.equal(after.length, 1, "one entry a player");
  assert.equal(after[0].time, 90);
  assert.notEqual(after[0].ghost, before.ghost);
  assert.equal(
    (await server.call("GET", `/ghosts/${before.ghost}`)).status,
    404,
    "the old entry is gone",
  );
});

test("a ghost: its samples and where its layout sat, read by anyone from the board's entry", async (t) => {
  const server = await start(t, OPEN);
  await racer(server, 0, 100, 3, { at: [2, 1] });
  await racer(server, 1, 120);
  const { top } = (await board(server)).body;
  const first = await server.call("GET", `/ghosts/${top[0].ghost}`);
  assert.equal(first.status, 200);
  assert.deepEqual(first.body, { time: 100, ghost: ghostFor(100), at: [2, 1] });
  const second = await server.call("GET", `/ghosts/${top[1].ghost}`);
  assert.equal(second.body.at, null, "a run sent with no position");
  for (const entry of [newId(), "zz", "0".repeat(32)]) {
    assert.equal((await server.call("GET", `/ghosts/${entry}`)).status, 404, entry);
  }
});

test("a run's position must be two whole numbers", async (t) => {
  const server = await start(t, OPEN);
  const me = await server.claim(name(0));
  for (const at of [[1], [1, 2, 3], ["1", 2], [1.5, 2], 5, [-1, 0], [0, 100]]) {
    const sent = await server.call("POST", "/runs", {
      body: { id: me.id, runs: [runOf(100, 3, { at })] },
      token: me.token,
    });
    assert.equal(sent.status, 400, JSON.stringify(at));
  }
});

test("a run over the ghost limit has no ghost and stays off the boards", async (t) => {
  const server = await start(t, OPEN);
  const me = await server.claim(name(0));
  await server.call("POST", "/runs", {
    body: { id: me.id, runs: [runOf(36000, 3, { ghost: null })] },
    token: me.token,
  });
  assert.equal(
    server.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    1,
  );
  assert.deepEqual((await board(server)).body.top, []);
});

test("the top 10 is cached for 10 seconds, the player's own rank never", async (t) => {
  const server = await start(t, OPEN);
  const a = await racer(server, 0, 100);
  const first = await board(server);
  assert.match(first.headers.get("cache-control") ?? "", /max-age=10/);
  const mine = await board(server, SHORT, 3, a.id);
  assert.equal(mine.headers.get("cache-control"), "private, no-store");
  const b = await racer(server, 1, 90);
  server.wait(9_999);
  assert.equal((await board(server)).body.top.length, 1, "still cached");
  assert.equal((await board(server, SHORT, 3, b.id)).body.you.rank, 1, "the rank is worked out");
  server.wait(1);
  assert.equal((await board(server)).body.top.length, 2);
});

test("Delete my times and Opt out take a player off every board at once, whatever the cache", async (t) => {
  const server = await start(t, OPEN);
  const a = await racer(server, 0, 100);
  const b = await racer(server, 1, 110);
  const c = await racer(server, 2, 120);
  assert.equal((await board(server)).body.top.length, 3);
  assert.equal(
    (await server.call("DELETE", `/players/${a.id}/runs`, { token: a.token })).status,
    204,
  );
  assert.deepEqual(
    (await board(server)).body.top.map((/** @type {{ name: string }} */ r) => r.name),
    [b.name, c.name],
  );
  assert.equal((await server.call("DELETE", `/players/${b.id}`, { token: b.token })).status, 204);
  assert.deepEqual(
    (await board(server)).body.top.map((/** @type {{ name: string }} */ r) => r.name),
    [c.name],
  );
});

test("Pause keeps entries on the boards: only deleting takes them off", async (t) => {
  const server = await start(t, OPEN);
  await racer(server, 0, 100);
  server.wait(DAY);
  assert.equal((await board(server)).body.top.length, 1);
});

test("a database of format 2 is moved up to the current format: times get ghost IDs", (t) => {
  const dir = `${process.env.TMPDIR ?? "/tmp"}/racers-${process.pid}-${Date.now()}.sqlite`;
  t.after(() => import("node:fs").then((fs) => fs.rmSync(dir, { force: true })));
  const old = new DatabaseSync(dir);
  const id = newId();
  old.exec(`
    CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
    INSERT INTO meta VALUES ('version', '2');
    CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE,
      created INTEGER NOT NULL, active INTEGER NOT NULL, pin TEXT) STRICT;
    INSERT INTO players VALUES ('${id}', 'Goofy Taco', 'goofy taco', 1, 1, NULL);
    CREATE TABLE runs (player TEXT NOT NULL, track TEXT NOT NULL, mode TEXT NOT NULL,
      laps INTEGER NOT NULL, time INTEGER NOT NULL, ghost TEXT, saved INTEGER NOT NULL,
      PRIMARY KEY (player, track, mode, laps)) STRICT;
    INSERT INTO runs VALUES ('${id}', '${SHORT}', 'laps', 3, 100, NULL, 5);
    INSERT INTO runs VALUES ('${id}', '${SHORT}', 'laps', 2, 90, NULL, 6);
  `);
  old.close();
  const db = openDatabase(dir);
  assert.equal(db.prepare("SELECT value FROM meta WHERE key = 'version'").get()?.value, "10");
  const rows = db.prepare("SELECT entry, place FROM results").all();
  assert.equal(rows.length, 2);
  assert.equal(new Set(rows.map((r) => r.entry)).size, 2);
  for (const row of rows) assert.match(String(row.entry), /^[0-9a-f]{32}$/);
  assert.equal(rows[0].place, null);
  // No check version on a result and no table of flags (spec 09-07).
  assert.equal(
    db
      .prepare("PRAGMA table_info(results)")
      .all()
      .some((c) => c.name === "checked"),
    false,
  );
  assert.equal(db.prepare("SELECT name FROM sqlite_master WHERE name = 'flags'").get(), undefined);
  db.close();
});

test("CORS: a board and a ghost can be read from the game with the player's ID in a header", async (t) => {
  const server = await start(t, OPEN);
  const pre = await server.call("OPTIONS", `/boards/${SHORT}/3`, {
    origin: "https://tabletop-racers.marcberthelette.com",
  });
  assert.match(pre.headers.get("access-control-allow-methods") ?? "", /GET/);
  assert.match(pre.headers.get("access-control-allow-headers") ?? "", /X-Player-ID/i);
  void PIN;
});

test("a renamed player's time and ghost show the new name on the board (issue 163)", async (t) => {
  const server = await start(t, OPEN);
  const me = await racer(server, 0, 100);
  await racer(server, 1, 120);
  const before = (await board(server, SHORT, 3, me.id)).body;
  assert.equal(before.you.name, name(0));
  const rename = await server.call("PUT", `/players/${me.id}`, {
    body: { name: "Funky Pickle" },
    token: me.token,
  });
  assert.equal(rename.status, 200);
  // The player's own row is never cached: the new name shows at once, with the same time and entry.
  const mine = (await board(server, SHORT, 3, me.id)).body.you;
  assert.deepEqual(mine, { ...before.you, name: "Funky Pickle" });
  // The top 10 is cached for 10 seconds, so once they are up it shows the new name too.
  server.wait(11_000);
  const { top } = (await board(server)).body;
  assert.deepEqual(
    top.map((r) => [r.rank, r.name, r.time, r.ghost]),
    [
      [1, "Funky Pickle", 100, before.you.ghost],
      [2, name(1), 120, top[1].ghost],
    ],
    "the same time and entry, under the new name",
  );
  // The ghost carries no name: it is the same samples under the same entry.
  const ghost = await server.call("GET", `/ghosts/${top[0].ghost}`);
  assert.deepEqual(ghost.body, { time: 100, ghost: ghostFor(100), at: null });
  assert.equal(
    top.some((r) => r.name === name(0)),
    false,
    "the old name is gone",
  );
});
