// Spec 09-06, part (c): the board of a published track. It reads like a built-in track's board,
// names the author, and shows every synced player's stored times once the track is published.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { RULES_VERSION } from "../../src/game/rules.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { start } from "./helpers.js";

/** Short loop raced the other way round: a track no built-in track has. */
const OWN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const CODE = String(writeCode(OWN, "laps"));
const FP = fingerprintOfCode(CODE);
const SHORT_FP = fingerprintOfCode(String(writeCode(SHORT_LOOP, "laps")));
const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
const home = boxOf(OWN);

/** @param {import("node:test").TestContext} t */
const real = (t) => start(t, { judge: undefined, ...OPEN });
/** @typedef {Awaited<ReturnType<typeof start>>} Server */

/** @param {Server} s @param {{ id: string, token: string }} who */
const publish = (s, who) =>
  s.call("PUT", `/tracks/${FP}`, { body: { id: who.id, code: CODE }, token: who.token });
/** @param {Server} s @param {string} [id] @param {string} [fp] @param {number} [laps] */
const board = (s, id, fp = FP, laps = 1) =>
  s.call("GET", `/boards/${fp}/${laps}`, id ? { id } : {});

/** An honest run on the track, as the phone sends it. @param {number} seed */
const run = (seed) => {
  const r = honest({ track: OWN, mode: "laps" }, 1, seed);
  return {
    track: FP,
    mode: "laps",
    laps: 1,
    time: r.time,
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
    table: [OWN.cols, OWN.rows],
  };
};
/** @param {Server} s @param {{ id: string, token: string }} who @param {number} seed @param {number} [tries] */
const send = (s, who, seed, tries = 0) => {
  // Tries are counted only for the races there was time for.
  if (tries) s.wait(60_000);
  return s.call("POST", "/runs", {
    body: {
      id: who.id,
      rules: RULES_VERSION,
      send: `00000000-0000-4000-8000-${String(seed).padStart(12, "0")}`,
      runs: [run(seed)],
      ...(tries ? { tries: [{ track: FP, mode: "laps", laps: 1, count: tries }] } : {}),
    },
    token: who.token,
  });
};

test("an unpublished track has no board, whatever times are stored on it", async (t) => {
  const s = await real(t);
  const me = await s.claim("Crunchy Toaster");
  await send(s, me, 1);
  assert.equal((await board(s)).status, 404);
  assert.equal((await board(s, me.id)).status, 404);
});

test("a published track's board lists the times stored before, with its author", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  const b = await s.claim("Sticky Waffle");
  // B's time was sent while the track was unpublished; A publishes: it shows (owner answer #15).
  await send(s, b, 2);
  await publish(s, a);
  const answer = await board(s);
  assert.equal(answer.status, 200);
  assert.equal(answer.body?.author, "Crunchy Toaster");
  assert.equal(answer.body?.builtIn, false);
  assert.deepEqual(
    answer.body?.top.map((r) => r.name),
    ["Sticky Waffle"],
  );
  // A time sent after the publish is on it at once.
  await send(s, a, 3);
  assert.equal((await board(s)).body?.top.length, 1, "cached for 10 seconds");
  s.wait(11_000);
  assert.deepEqual((await board(s)).body?.top.map((r) => r.name).sort(), [
    "Crunchy Toaster",
    "Sticky Waffle",
  ]);
});

test("a built-in track's board has no author and says it is the game's", async (t) => {
  const s = await real(t);
  const answer = await board(s, undefined, SHORT_FP, 3);
  assert.equal(answer.status, 200);
  assert.equal(answer.body?.author, null);
  assert.equal(answer.body?.builtIn, true);
});

test("the player's own row, rank and tries are on a published track's board", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  await publish(s, a);
  await send(s, a, 4, 3);
  const answer = await board(s, a.id);
  assert.equal(answer.body?.you?.name, "Crunchy Toaster");
  assert.equal(answer.body?.you?.rank, 1);
  assert.equal(answer.body?.you?.tries, 3);
  assert.equal(answer.headers.get("cache-control"), "private, no-store");
});

test("its ghosts can be raced once published, and only then", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  await send(s, a, 5);
  const entry = String(
    s.db.prepare("SELECT entry FROM results WHERE time IS NOT NULL").get()?.entry,
  );
  assert.equal((await s.call("GET", `/ghosts/${entry}`)).status, 404);
  await publish(s, a);
  const ghost = await s.call("GET", `/ghosts/${entry}`);
  assert.equal(ghost.status, 200);
  assert.deepEqual(ghost.body?.at, [home.x, home.y]);
});

test("Delete my times takes the author's times off the board and keeps the by-line; Opt out empties it", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  const b = await s.claim("Sticky Waffle");
  await send(s, a, 6);
  await send(s, b, 7);
  await publish(s, a);
  assert.equal((await board(s)).body?.top.length, 2);
  await s.call("DELETE", `/players/${a.id}/runs`, { token: a.token });
  const kept = await board(s);
  assert.deepEqual(
    kept.body?.top.map((r) => r.name),
    ["Sticky Waffle"],
  );
  assert.equal(kept.body?.author, "Crunchy Toaster");
  await s.call("DELETE", `/players/${a.id}`, { token: a.token });
  const gone = await board(s);
  assert.equal(gone.status, 200, "the track stays published");
  assert.equal(gone.body?.author, null);
  assert.equal(gone.body?.builtIn, false);
});

test("a run that breaks the rules is flagged and not on the board", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  const b = await s.claim("Sticky Waffle");
  await publish(s, a);
  const fake = run(8);
  const raw = Buffer.from(fake.ghost, "base64");
  const samples = new Int16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2).slice();
  for (let i = 40; i < samples.length / 4; i++) samples[i * 4] += 120;
  fake.ghost = writeSamples(samples);
  await s.call("POST", "/runs", { body: { id: b.id, runs: [fake] }, token: b.token });
  await send(s, a, 9);
  assert.deepEqual(
    (await board(s)).body?.top.map((r) => r.name),
    ["Crunchy Toaster"],
  );
});

test("laps outside 1 to the most are a bad request, as for the built-in tracks", async (t) => {
  const s = await real(t);
  const a = await s.claim("Crunchy Toaster");
  await publish(s, a);
  assert.equal((await board(s, undefined, FP, 3)).status, 200);
  assert.equal((await board(s, undefined, FP, 0)).status, 400);
});
