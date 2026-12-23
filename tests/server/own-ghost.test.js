// Spec 18-01: a player gets back the ghost of their own best time, on any track.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOf, start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const SAMPLES = "AAAAAAAA";

/**
 * A server with one logged-in player ("me") and a way to put a time straight into its database.
 * @param {import("node:test").TestContext} t @param {Record<string, unknown>} [options]
 */
async function setup(t, options = OPEN) {
  const s = await start(t, options);
  const me = await s.claim("Goofy Taco");
  let seed = 0;
  /** A track with one player's time; unpublished, and with a ghost, by default. */
  function stored({ who = me, laps = 3, time = 600, ghost = true, published = false } = {}) {
    const fingerprint = fingerprintOf(`track ${++seed}`);
    const { lastInsertRowid } = s.db
      .prepare("INSERT INTO tracks (fingerprint, mode, published, seen) VALUES (?, 'laps', ?, 0)")
      .run(fingerprint, published ? 1 : null);
    const track = Number(lastInsertRowid);
    s.db
      .prepare(
        `INSERT INTO results (player, track, layer, laps, time, saved, entry, place)
          VALUES (?, ?, 0, ?, ?, 1, lower(hex(randomblob(16))), '[2,3]')`,
      )
      .run(who.id, track, laps, time);
    if (ghost) {
      s.db
        .prepare("INSERT INTO ghosts (player, track, layer, laps, ghost) VALUES (?, ?, 0, ?, ?)")
        .run(who.id, track, laps, SAMPLES);
    }
    return fingerprint;
  }
  /** @param {string} fingerprint @param {{ laps?: string | number, query?: string, who?: { id: string, token: string }, token?: string | null, method?: string }} [how] */
  const get = (fingerprint, { laps = 3, query = "", who = me, token, method = "GET" } = {}) =>
    s.call(method, `/players/${who.id}/ghosts/${fingerprint}/${laps}${query}`, {
      token: token === null ? undefined : (token ?? who.token),
    });
  return { ...s, me, stored, get };
}

test("own ghost on an unpublished track: the time, the samples and the place, never stored", async (t) => {
  const s = await setup(t);
  const answer = await s.get(s.stored());
  assert.equal(answer.status, 200);
  assert.deepEqual(answer.body, { time: 600, ghost: SAMPLES, at: [2, 3] });
  assert.equal(answer.headers.get("cache-control"), "private, no-store");
});

test("a published track answers the same", async (t) => {
  const s = await setup(t);
  const answer = await s.get(s.stored({ published: true }));
  assert.deepEqual(answer.body, { time: 600, ghost: SAMPLES, at: [2, 3] });
});

test("only your own: another's ID or token is 401, another's time is 404", async (t) => {
  const s = await setup(t);
  const other = await s.claim("Silly Walrus");
  const theirs = s.stored({ who: other });
  for (const how of [{ who: other, token: s.me.token }, { token: null }, { token: other.token }]) {
    const answer = await s.get(theirs, how);
    assert.deepEqual([answer.status, answer.body], [401, { error: "unauthorised" }]);
  }
  const mine = await s.get(theirs);
  assert.deepEqual([mine.status, mine.body], [404, { error: "no ghost" }]);
  const unknown = await s.get(theirs, { who: { id: crypto.randomUUID(), token: s.me.token } });
  assert.deepEqual([unknown.status, unknown.body], [404, { error: "no player" }]);
});

test("up to date: 204 unless the server's time is faster than the one held", async (t) => {
  const s = await setup(t);
  const track = s.stored();
  for (const have of [600, 590]) {
    const answer = await s.get(track, { query: `?have=${have}` });
    assert.deepEqual([answer.status, answer.body], [204, null]);
    assert.equal(answer.headers.get("cache-control"), "private, no-store");
  }
  assert.equal((await s.get(track, { query: "?have=610" })).body.time, 600);
  assert.equal((await s.get(track, { query: "?have=999999999&other=1" })).status, 200);
});

test("no ghost: a time without one, no time, another lap count, not a fingerprint", async (t) => {
  const s = await setup(t);
  const bare = s.stored({ ghost: false });
  const track = s.stored();
  for (const [name, how] of /** @type {const} */ ([
    [bare, {}],
    [fingerprintOf("never seen"), {}],
    [track, { laps: 2 }],
    ["nonsense", {}],
  ])) {
    const answer = await s.get(name, how);
    assert.deepEqual([answer.status, answer.body], [404, { error: "no ghost" }], name);
  }
});

test("bad calls: laps, have, a POST", async (t) => {
  const s = await setup(t);
  const track = s.stored();
  assert.equal((await s.get(track, { laps: 0 })).status, 400);
  assert.equal((await s.get(track, { laps: "x" })).status, 400);
  assert.equal((await s.get(track, { query: "?have=0" })).status, 400);
  assert.equal((await s.get(track, { query: "?have=1.5" })).status, 400);
  assert.equal((await s.get(track, { method: "POST" })).status, 405);
});

test("its own limit: thirty a minute, and the other calls keep their ten", async (t) => {
  const s = await setup(t);
  const track = s.stored();
  for (let i = 0; i < 30; i++) assert.equal((await s.get(track)).status, 200);
  assert.equal((await s.get(track)).status, 429);
  // The other limit is untouched: a run still gets through.
  const run = await s.call("POST", "/runs", {
    token: s.me.token,
    body: { id: s.me.id, rules: 2, send: crypto.randomUUID(), runs: [], tries: [] },
  });
  assert.notEqual(run.status, 429);
});

test("a full database still answers", async (t) => {
  let full = false;
  const s = await setup(t, { ...OPEN, size: () => (full ? Number.MAX_SAFE_INTEGER : 0) });
  const track = s.stored();
  full = true;
  assert.equal((await s.get(track)).status, 200);
});

test("the log names neither the player nor the track", async (t) => {
  /** @type {string[]} */
  const lines = [];
  const s = await setup(t, { ...OPEN, log: (/** @type {any} */ line) => lines.push(line.route) });
  const track = s.stored();
  await s.get(track);
  assert.equal(lines.at(-1), "GET /api/v1/players/:id/ghosts/:track/3");
});
