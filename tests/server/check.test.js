// The check of a run on the server (spec 09-02, part b): a run on a built-in track is replayed
// against the game's rules before it counts. An honest one is on the board; a fake is flagged,
// kept off it and never replaces an honest entry; the player is told nothing different.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { createJudge, recheck } from "../../server/check.js";
import { CHECK_VERSION } from "../../src/game/check.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { ADJECTIVES, NOUNS } from "../../src/game/names.js";
import { shiftSamples, writeSamples } from "../../src/game/ghost.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { CHEAP, PIN, newId } from "./helpers.js";

const SHORT = fingerprintOfCode(writeCode(SHORT_LOOP, "laps"));
const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const DAY = 24 * 60 * 60 * 1000;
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
  const row = s.db.prepare("SELECT checked FROM results WHERE time IS NOT NULL").get();
  assert.equal(row?.checked, CHECK_VERSION);
  assert.equal(s.logged.length, 0);
});

test("a fake is flagged and kept off the board, and the answer is the same", async (t) => {
  const s = await real(t);
  const a = await s.claim("Wacky Narwhal");
  const run = honest(built, 1, 2);
  // Every sample after the start moved a long way on: a jump.
  const fake = run.samples.slice();
  for (let i = 40; i < fake.length / 4; i++) fake[i * 4] += 120;
  const answer = await s.send(a, [sent(run, { ghost: writeSamples(fake) })]);
  assert.deepEqual([answer.status, answer.body], [200, { saved: 1 }]);
  assert.deepEqual((await s.board()).top, []);
  assert.equal(
    s.db.prepare("SELECT count(*) AS n FROM results WHERE time IS NOT NULL").get()?.n,
    0,
  );
  const flag = s.db.prepare("SELECT reason, version, time FROM flags").get();
  assert.deepEqual({ ...flag }, { reason: "speed", version: CHECK_VERSION, time: run.time });
  assert.equal(s.logged.length, 1);
  assert.match(s.logged[0], new RegExp(`${a.id} .*speed`));
});

test("a flagged run never replaces an honest entry, and a player's other runs still count", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const slow = honest(built, 1, 3, 40);
  await s.send(a, [sent(slow)]);
  // A "faster" claim: the same ghost with a shorter time cannot fit, so drop the last second.
  const fake = honest(built, 1, 4, 0);
  const jumped = fake.samples.slice();
  for (let i = 30; i < jumped.length / 4; i++) jumped[i * 4 + 1] -= 90;
  await s.send(a, [
    sent(fake, { time: Math.min(fake.time, slow.time - 1), ghost: writeSamples(jumped) }),
  ]);
  const rows = s.db.prepare("SELECT time FROM results WHERE time IS NOT NULL").all();
  assert.deepEqual(
    rows.map((r) => r.time),
    [slow.time],
  );
});

test("a copied ghost from another player is flagged; the player's own resend is not", async (t) => {
  const s = await real(t);
  const a = await s.claim(FIRST);
  const b = await s.claim(SECOND);
  const run = honest(built, 1, 5);
  await s.send(a, [sent(run)]);
  // The same ghost again from the same player: nothing is faster, nothing is flagged.
  await s.send(a, [sent(run)]);
  assert.equal(s.logged.length, 0);
  // From another player, even shifted by a rounding step: copied.
  const nudged = run.samples.slice();
  for (let i = 0; i < nudged.length; i += 4) nudged[i] += 1;
  await s.send(b, [sent(run, { ghost: writeSamples(nudged) })]);
  assert.deepEqual(
    (await s.board()).top.map((/** @type {{ name: string }} */ r) => r.name),
    [FIRST],
  );
  assert.equal(s.db.prepare("SELECT reason FROM flags").get()?.reason, "copied");
});

test("a run from a layout placed elsewhere is checked where the track is", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 6);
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
  const run = honest(built, 1, 7);
  await s.send(a, [sent(run, { track: "0".repeat(43) })]);
  const row = s.db.prepare("SELECT checked FROM results WHERE time IS NOT NULL").get();
  assert.equal(row?.checked, null);
  assert.equal(s.logged.length, 0);
});

test("Delete my times keeps the flags; Opt out clears them and their log lines", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 8);
  const fake = run.samples.slice();
  for (let i = 40; i < fake.length / 4; i++) fake[i * 4] += 120;
  await s.send(a, [sent(run, { ghost: writeSamples(fake) })]);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 1);
  await s.call("DELETE", `/players/${a.id}/runs`, { token: a.token });
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 1);
  assert.deepEqual(s.forgotten, []);
  await s.call("DELETE", `/players/${a.id}`, { token: a.token });
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 0);
  assert.deepEqual(s.forgotten, [a.id]);
});

test("flags are kept 30 days", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  const run = honest(built, 1, 9);
  const fake = run.samples.slice();
  for (let i = 40; i < fake.length / 4; i++) fake[i * 4] += 120;
  await s.send(a, [sent(run, { ghost: writeSamples(fake) })]);
  const { cleanup } = await import("../../server/cleanup.js");
  cleanup(s.db, s.now() + 29 * DAY);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 1);
  cleanup(s.db, s.now() + 31 * DAY);
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 0);
});

test("at start, entries stored before the check are checked once, and flagged ones checked again", async (t) => {
  const s = await real(t);
  const a = await s.claim(FIRST);
  const b = await s.claim(SECOND);
  const good = honest(built, 1, 10);
  const bad = honest(built, 1, 11);
  const fake = bad.samples.slice();
  for (let i = 40; i < fake.length / 4; i++) fake[i * 4] += 120;
  // As part (a) stored them: no check.
  const track = Number(s.db.prepare("SELECT id FROM tracks WHERE fingerprint = ?").get(SHORT)?.id);
  const put = s.db.prepare(
    `INSERT INTO results (player, track, layer, laps, time, saved, entry, place)
      VALUES (?, ?, 0, 1, ?, 1, lower(hex(randomblob(16))), NULL)`,
  );
  const gho = s.db.prepare("INSERT INTO ghosts VALUES (?, ?, 0, 1, ?)");
  put.run(a.id, track, good.time);
  gho.run(a.id, track, writeSamples(good.samples));
  put.run(b.id, track, bad.time);
  gho.run(b.id, track, writeSamples(fake));
  assert.deepEqual((await s.board()).top, []);
  const judge = createJudge(s.db);
  const flags = { add: () => {}, forget: () => {}, prune: () => {} };
  const done = recheck(s.db, judge, flags, s.now());
  assert.deepEqual(done, { checked: 2, flagged: 1, cleared: 0 });
  // The board's top 10 is held for ten seconds.
  s.wait(11_000);
  assert.deepEqual(
    (await s.board()).top.map((/** @type {{ name: string }} */ r) => r.name),
    [FIRST],
  );
  assert.equal(s.db.prepare("SELECT reason FROM flags").get()?.reason, "speed");
  // Run again: nothing is checked twice.
  assert.deepEqual(recheck(s.db, judge, flags, s.now()), { checked: 0, flagged: 0, cleared: 0 });
  // A flag from an older check that the check now passes clears itself and the run is back.
  s.db
    .prepare("UPDATE flags SET version = 0, ghost = ?, time = ?")
    .run(writeSamples(bad.samples), bad.time);
  assert.deepEqual(recheck(s.db, judge, flags, s.now()), { checked: 0, flagged: 0, cleared: 1 });
  assert.equal(s.db.prepare("SELECT count(*) AS n FROM flags").get()?.n, 0);
  s.wait(11_000);
  assert.equal((await s.board()).top.length, 2);
});

test("a ghost the check refuses for its shape is flagged too", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  // The right length, but all zeros: not a drive.
  const zeros = new Int16Array((Math.floor(900 / 2) + 1) * 4);
  await s.send(a, [{ track: SHORT, mode: "laps", laps: 1, time: 900, ghost: writeSamples(zeros) }]);
  assert.equal(s.db.prepare("SELECT reason FROM flags").get()?.reason, "start");
  assert.deepEqual((await s.board()).top, []);
});

test("a run with no ghost stays off the board and is not flagged", async (t) => {
  const s = await real(t);
  const a = await s.claim();
  await s.send(a, [{ track: SHORT, mode: "laps", laps: 1, time: 5000, ghost: null }]);
  assert.equal(s.logged.length, 0);
  assert.deepEqual((await s.board()).top, []);
});

test("every built-in track has a judge, A to B included", async (t) => {
  const s = await real(t);
  const judge = createJudge(s.db);
  for (const b of TRACKS) {
    const run = honest(b, b.mode === "laps" ? 1 : 1, 12);
    const code = writeCode(b.track, b.mode);
    assert.ok(code);
    const verdict = judge(
      {
        track: fingerprintOfCode(/** @type {string} */ (code)),
        mode: b.mode,
        laps: 1,
        time: run.time,
        ghost: writeSamples(run.samples),
        at: null,
      },
      newId(),
    );
    assert.deepEqual(verdict, { ok: true }, b.id);
  }
  assert.equal(
    judge(
      { track: "0".repeat(43), mode: "laps", laps: 1, time: 9, ghost: null, at: null },
      newId(),
    ),
    null,
  );
});
