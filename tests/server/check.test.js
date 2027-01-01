// The light check of a run on the server (spec 09-07): a run on a built-in or published track is a
// valid time when its ghost passes every tile in order and is as long as its time. A valid one is on
// the board; one that is not is logged, kept off it and never replaces an honest entry; the player
// is told nothing different. Nothing else is tested.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { createJudge } from "../../server/check.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { ADJECTIVES, NOUNS } from "../../src/game/names.js";
import { EVERY, FIELDS, shiftSamples, writeSamples } from "../../src/game/ghost.js";
import { SHORT_LOOP, TRACKS } from "../old-tracks.js";
import { honest } from "../honest.js";
import { BUILT_IN, CHEAP, PIN, newId } from "./helpers.js";

const SHORT = fingerprintOfCode(writeCode(SHORT_LOOP, "laps"));
const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const built = TRACKS[0];
const FIRST = `${ADJECTIVES[0]} ${NOUNS[0]}`;
const SECOND = `${ADJECTIVES[1]} ${NOUNS[1]}`;

/** @param {ReturnType<typeof honest>} run @param {Partial<Record<string, unknown>>} [more] */
const sent = (run, more = {}) => ({
  track: SHORT,
  mode: "laps",
  laps: run.laps,
  time: run.time,
  ghost: writeSamples(run.samples),
  ...more,
});

/**
 * A server with the real check, and the flag log it writes to.
 * @param {import("node:test").TestContext} t
 */
async function real(t) {
  const { createApp } = await import("../../server/app.js");
  const { openDatabase } = await import("../../server/db.js");
  const db = openDatabase(":memory:");
  let time = Date.UTC(2026, 11, 15);
  /** @type {string[]} */
  const logged = [];
  /** @type {string[]} */
  const forgotten = [];
  const flagLog = {
    add: (/** @type {string} */ line) => void logged.push(line),
    forget: (/** @type {string} */ id) => void forgotten.push(id),
    prune: () => {},
  };
  const app = createApp({
    db,
    now: () => time,
    pepper: Buffer.alloc(32, 7),
    cost: CHEAP,
    flagLog,
    tracks: TRACKS,
    ...OPEN,
  });
  await new Promise((done) => app.listen(0, "127.0.0.1", () => done(undefined)));
  t.after(() => new Promise((done) => app.close(() => done(undefined))));
  const { port } = /** @type {import("node:net").AddressInfo} */ (app.address());
  const base = `http://127.0.0.1:${port}/api/v1`;
  /** @param {string} method @param {string} path @param {{ body?: unknown, token?: string }} [o] */
  const call = async (method, path, { body, token } = {}) => {
    const response = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  };
  let n = 0;
  const claim = async (
    /** @type {string} */ name = `${ADJECTIVES[n % 20]} ${NOUNS[Math.floor(n++ / 20)]}`,
  ) => {
    const id = newId();
    const { body } = await call("PUT", `/players/${id}`, { body: { name, pin: PIN } });
    return {
      id,
      token: /** @type {string} */ (body.token),
      name: /** @type {string} */ (body.name),
    };
  };
  return {
    db,
    logged,
    forgotten,
    call,
    claim,
    wait: (/** @type {number} */ ms) => void (time += ms),
    now: () => time,
    send: (/** @type {{ id: string, token: string }} */ who, /** @type {unknown[]} */ runs) =>
      call("POST", "/runs", { body: { id: who.id, runs }, token: who.token }),
    board: async (laps = 1) => (await call("GET", `/boards/${SHORT}/${laps}`)).body,
  };
}

test("an honest run is checked, counted and on the board", async (t) => {
  const s = await real(t);
  const a = await s.claim("Wacky Narwhal");
  const run = honest(built, 1, 1);
  const answer = await s.send(a, [sent(run)]);
  assert.deepEqual([answer.status, answer.body], [200, { saved: 1 }]);
  const board = await s.board();
  assert.deepEqual(
    board.top.map((/** @type {{ name: string, time: number }} */ r) => [r.name, r.time]),
    [["Wacky Narwhal", run.time]],
  );
  assert.equal(s.logged.length, 0);
});

test("results keep no check version and there is no table of flags", async (t) => {
  const s = await real(t);
  const columns = s.db.prepare("PRAGMA table_info(results)").all();
  assert.equal(
    columns.some((c) => c.name === "checked"),
    false,
  );
  assert.equal(
    s.db.prepare("SELECT name FROM sqlite_master WHERE name = 'flags'").get(),
    undefined,
  );
});

/** A ghost that skips a stretch of the track: from the middle on, the car is somewhere else. */
const skipping = (/** @type {Int16Array} */ samples) => {
  const fake = samples.slice();
  for (let i = Math.floor(fake.length / FIELDS / 2); i < fake.length / FIELDS; i++) {
    fake[i * FIELDS] += 150;
  }
  return fake;
};

test("a skipped tile is refused: the answer is the same, nothing is stored, the log has one line", async (t) => {
  const s = await real(t);
  const a = await s.claim("Wacky Narwhal");
  const run = honest(built, 1, 2);
  const answer = await s.send(a, [sent(run, { ghost: writeSamples(skipping(run.samples)) })]);
  assert.deepEqual([answer.status, answer.body], [200, { saved: 1 }]);
  assert.deepEqual((await s.board()).top, []);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    0,
  );
  assert.equal(s.logged.length, 1);
  assert.match(s.logged[0], new RegExp(`^${a.id} ${SHORT.slice(0, 8)} laps 1 ${run.time} tiles$`));
});

test("tiles passed in the wrong order are refused", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 3);
  const n = run.samples.length / FIELDS;
  const backwards = new Int16Array(run.samples.length);
  for (let i = 0; i < n; i++) {
    backwards.set(run.samples.slice((n - 1 - i) * FIELDS, (n - i) * FIELDS), i * FIELDS);
  }
  await s.send(a, [sent(run, { ghost: writeSamples(backwards) })]);
  assert.deepEqual((await s.board()).top, []);
  assert.match(s.logged[0], /tiles$/);
});

test("a ghost of the wrong length is refused, whatever the shape", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 4);
  const twice = new Int16Array(run.samples.length * 2);
  twice.set(run.samples);
  twice.set(run.samples, run.samples.length);
  const empty = writeSamples(new Int16Array(0));
  for (const ghost of [writeSamples(twice), empty, "not a ghost at all"]) {
    const answer = await s.send(a, [sent(run, { ghost })]);
    assert.deepEqual([answer.status, answer.body], [200, { saved: 1 }]);
  }
  assert.deepEqual((await s.board()).top, []);
  assert.equal(s.logged.length, 3);
  for (const line of s.logged) assert.match(line, /length$/);
});

test("speed is not tested: the same tiles at three times the top speed are on the board", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 2, 5, 0);
  const n = run.samples.length / FIELDS;
  const keep = [];
  for (let i = 0; i < n; i += 3) keep.push(i);
  if (keep[keep.length - 1] !== n - 1) keep.push(n - 1);
  const fast = new Int16Array(keep.length * FIELDS);
  keep.forEach((from, to) =>
    fast.set(run.samples.slice(from * FIELDS, (from + 1) * FIELDS), to * FIELDS),
  );
  // The same odd or even steps as the run.
  const time = (keep.length - 1) * EVERY + (run.time % EVERY);
  await s.send(a, [sent(run, { laps: 2, time, ghost: writeSamples(fast) })]);
  assert.equal((await s.board(2)).top.length, 1);
  assert.equal(s.logged.length, 0);
});

test("turning and falls are not tested: a car that spins and shrinks anywhere is on the board", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 6, 0);
  const odd = run.samples.slice();
  for (let i = 20; i < 40; i++) odd[i * FIELDS + 2] = (odd[i * FIELDS + 2] + (i - 19) * 40) % 1000;
  odd[3 * FIELDS + 3] = 60;
  odd[4 * FIELDS + 3] = 30;
  await s.send(a, [sent(run, { ghost: writeSamples(odd) })]);
  assert.equal((await s.board()).top.length, 1);
  assert.equal(s.logged.length, 0);
});

test("a copied ghost from another player is stored: the check does not look for copies", async (t) => {
  const s = await real(t);
  const a = await s.claim(FIRST);
  const b = await s.claim(SECOND);
  const run = honest(built, 1, 7);
  await s.send(a, [sent(run)]);
  await s.send(b, [sent(run)]);
  assert.equal(s.logged.length, 0);
  assert.deepEqual(
    (await s.board()).top.map((/** @type {{ name: string }} */ r) => r.name).sort(),
    [FIRST, SECOND].sort(),
  );
});

test("a refused run never replaces an honest entry, and a player's other runs still count", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const slow = honest(built, 1, 8, 40);
  await s.send(a, [sent(slow)]);
  // A "faster" claim whose ghost skips tiles: refused.
  const fake = honest(built, 1, 9, 0);
  await s.send(a, [sent(fake, { time: fake.time, ghost: writeSamples(skipping(fake.samples)) })]);
  const rows = s.db.prepare("SELECT time FROM results WHERE time IS NOT NULL").all();
  assert.deepEqual(
    rows.map((r) => r.time),
    [slow.time],
  );
  assert.equal(s.logged.length, 1);
});

test("a run from a layout placed elsewhere is checked where the track is", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 10);
  // Recorded with the layout two cells to the right and one down, as a phone sends it.
  const home = boxOf(SHORT_LOOP);
  const moved = shiftSamples(run.samples, 2, 1);
  const answer = await s.send(a, [
    sent(run, { ghost: writeSamples(moved), at: [home.x + 2, home.y + 1] }),
  ]);
  assert.equal(answer.status, 200);
  assert.equal((await s.board()).top.length, 1);
  assert.equal(s.logged.length, 0);
});

test("a run on a track that is not built in is kept and never checked or shown", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 11);
  await s.send(a, [sent(run, { track: "0".repeat(43) })]);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    1,
  );
  assert.equal(s.logged.length, 0);
});

test("Opt out clears a player's lines in the log; Delete my times leaves it", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 12);
  await s.send(a, [sent(run, { ghost: writeSamples(skipping(run.samples)) })]);
  await s.call("DELETE", `/players/${a.id}/runs`, { token: a.token });
  assert.deepEqual(s.forgotten, []);
  await s.call("DELETE", `/players/${a.id}`, { token: a.token });
  assert.deepEqual(s.forgotten, [a.id]);
});

test("a run with no ghost stays off the board and is not logged", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  await s.send(a, [{ track: SHORT, mode: "laps", laps: 1, time: 5000, ghost: null }]);
  assert.equal(s.logged.length, 0);
  assert.deepEqual((await s.board()).top, []);
});

test("every built-in track has a judge, A to B included; a wrong mode is refused", async (t) => {
  const s = await real(t);
  const judge = createJudge(s.db, BUILT_IN);
  for (const b of TRACKS) {
    const run = honest(b, 1, 13);
    const code = writeCode(b.track, b.mode);
    assert.ok(code);
    const sentRun = {
      track: fingerprintOfCode(/** @type {string} */ (code)),
      mode: b.mode,
      laps: 1,
      time: run.time,
      ghost: writeSamples(run.samples),
      at: null,
    };
    assert.deepEqual(judge(sentRun, newId()), { ok: true }, b.id);
    const other = b.mode === "laps" ? "aToB" : "laps";
    assert.deepEqual(judge({ ...sentRun, mode: other }, newId()), { ok: false, reason: "mode" });
  }
  assert.equal(
    judge(
      { track: "0".repeat(43), mode: "laps", laps: 1, time: 9, ghost: null, at: null },
      newId(),
    ),
    null,
  );
});
