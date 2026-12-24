// Published surfaced tracks (spec 27-07): their own board, name and check, listed only to a game
// that asks with `surfaces=1`.
import assert from "node:assert/strict";
import test from "node:test";
import { fingerprintOfCode } from "../../server/boards.js";
import { boxOf, writeCode } from "../../src/game/code.js";
import { writeSamples } from "../../src/game/ghost.js";
import { surfacesOf, trackId, writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { honest } from "../honest.js";
import { start } from "./helpers.js";

const OPEN = { limits: { ipCalls: 100_000, ipNew: 1000, newPerDay: 1000 } };
/** Short loop raced the other way round: a track no built-in track has. */
const PLAIN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const checked = checkTrack(PLAIN, "laps");
assert.ok(checked.ok);
/** PLAIN with `item` on the tile at this place of the race order. */
const spilt = (/** @type {"honey" | "milk"} */ item, place = 3) => ({
  ...PLAIN,
  tiles: PLAIN.tiles.map((t) => (t === checked.path[place] ? { ...t, item } : t)),
});
const HONEY = spilt("honey");
const CODE = String(writeCode(PLAIN, "laps"));
const SURFACES = surfacesOf(String(writeLayers(HONEY, "laps")));
const FP = fingerprintOfCode(CODE);
const HONEY_FP = fingerprintOfCode(String(trackId(HONEY, "laps")));
const home = boxOf(PLAIN);

/** @typedef {Awaited<ReturnType<typeof start>>} Server */
/** @typedef {{ id: string, token: string }} Who */

/** @param {import("node:test").TestContext} t */
const two = async (t) => {
  const s = await start(t, { judge: undefined, ...OPEN });
  return { s, me: await s.claim("Goofy Taco"), other: await s.claim("Silly Walrus") };
};
/** @param {Server} s @param {Who} who @param {string} fp @param {Record<string, unknown>} [extra] */
const publish = (s, who, fp, extra = {}) => {
  s.wait(6000);
  return s.call("PUT", `/tracks/${fp}`, {
    body: { id: who.id, code: CODE, ...extra },
    token: who.token,
  });
};
/** Send an honest one-lap run on a track. @param {Server} s @param {Who} who */
const send = (s, who, track = PLAIN, fp = FP, seed = 1) => {
  const r = honest({ track, mode: "laps" }, 1, seed, 0);
  s.wait(6000);
  const sent = {
    track: fp,
    mode: "laps",
    laps: 1,
    time: r.time,
    ghost: writeSamples(r.samples),
    at: [home.x, home.y],
    table: [PLAIN.cols, PLAIN.rows],
  };
  return s.call("POST", "/runs", { body: { id: who.id, runs: [sent] }, token: who.token });
};
const top = async (/** @type {Server} */ s, /** @type {string} */ fp) => {
  s.wait(15_000);
  return (await s.call("GET", `/boards/${fp}/1`)).body.top;
};
const list = async (/** @type {Server} */ s, /** @type {Who} */ who, path = "/tracks") => {
  s.wait(15_000);
  return s.call("GET", path, { id: who.id, token: who.token });
};

test("two boards: a layout and its honey version each hold only their own times", async (t) => {
  const { s, me, other } = await two(t);
  assert.equal((await publish(s, me, FP)).status, 201);
  const honey = await publish(s, other, HONEY_FP, { surfaces: SURFACES });
  assert.equal(honey.status, 201);
  assert.equal(honey.body.yours, true);
  await send(s, me, PLAIN, FP);
  await send(s, other, HONEY, HONEY_FP);
  assert.deepEqual(
    (await top(s, FP)).map((r) => r.name),
    ["Goofy Taco"],
  );
  assert.deepEqual(
    (await top(s, HONEY_FP)).map((r) => r.name),
    ["Silly Walrus"],
  );
});

test("an older game never gets a surfaced track; one that asks gets code and surfaces", async (t) => {
  const { s, me } = await two(t);
  await publish(s, me, FP);
  await publish(s, me, HONEY_FP, { surfaces: SURFACES });
  await send(s, me, HONEY, HONEY_FP);

  const old = (await list(s, me)).body.tracks;
  assert.equal(old.length, 1);
  assert.equal(old[0].code, CODE);
  assert.equal("surfaces" in old[0], false);
  const now = (await list(s, me, "/tracks?surfaces=1")).body.tracks;
  assert.deepEqual(
    now.map((r) => [r.code, r.surfaces]),
    [
      [CODE, undefined],
      [CODE, SURFACES],
    ].sort((a, b) => Number(a[1] !== undefined) - Number(b[1] !== undefined)),
  );

  const mine = async (/** @type {string} */ path) =>
    (await list(s, me, `/players/${me.id}/${path}`)).body.tracks;
  assert.deepEqual(
    (await mine("tracks")).map((r) => [r.code, r.surfaces]),
    [[CODE, undefined]],
  );
  assert.deepEqual((await mine("surfaced-tracks")).map((r) => r.surfaces).filter(Boolean), [
    SURFACES,
  ]);
  assert.equal((await mine("surfaced-tracks")).length, 2);

  for (const path of ["/tracks?surfaces=2", "/tracks/authors?surfaces="]) {
    assert.equal((await list(s, me, path)).status, 400, path);
  }
});

test("authors of surfaced tracks only are listed only when asked for", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, FP);
  await publish(s, other, HONEY_FP, { surfaces: SURFACES });
  assert.deepEqual((await list(s, me, "/tracks/authors")).body.authors, ["Goofy Taco"]);
  assert.deepEqual((await list(s, me, "/tracks/authors?surfaces=1")).body.authors, [
    "Goofy Taco",
    "Silly Walrus",
  ]);
});

test("a new version must have the same surfaces", async (t) => {
  const { s, me } = await two(t);
  await publish(s, me, FP);
  const refused = await publish(s, me, HONEY_FP, { surfaces: SURFACES, of: FP });
  assert.equal(refused.status, 400);
  assert.equal(refused.body.error, "bad surfaces");
  assert.equal((await s.call("GET", `/boards/${HONEY_FP}/1`)).status, 404);
});

test("bad surfaces, or surfaces among the waypoints, change nothing", async (t) => {
  const { s, me } = await two(t);
  for (const [fp, extra] of /** @type {const} */ ([
    [HONEY_FP, { surfaces: "S1zz" }],
    [HONEY_FP, { surfaces: "W1BA" }],
    [HONEY_FP, { surfaces: 3 }],
    [FP, { layers: SURFACES }],
  ])) {
    const answer = await publish(s, me, fp, extra);
    assert.equal(answer.status, 400, JSON.stringify(extra));
    assert.equal(answer.body.error, "bad layers", JSON.stringify(extra));
  }
  // The fingerprint is of the id, so the plain layout's does not take surfaces.
  assert.equal((await publish(s, me, FP, { surfaces: SURFACES })).body.error, "bad code");
  assert.equal((await publish(s, me, FP, { surfaces: "" })).status, 201);

  s.wait(6000);
  const late = await s.call("PUT", `/tracks/${FP}/layers`, {
    body: { id: me.id, layers: SURFACES },
    token: me.token,
  });
  assert.equal(late.status, 400);
  assert.equal(late.body.error, "bad layers");
  assert.equal((await list(s, me, "/tracks?surfaces=1")).body.tracks.length, 1);
});

test("check: a valid run on a surfaced track is stored, an invalid one is not", async (t) => {
  const { s, me, other } = await two(t);
  await publish(s, me, HONEY_FP, { surfaces: SURFACES });
  await send(s, me, HONEY, HONEY_FP);
  assert.equal((await top(s, HONEY_FP)).length, 1);
  // A run cutting across the table.
  s.wait(6000);
  await s.call("POST", "/runs", {
    body: {
      id: other.id,
      runs: [
        {
          track: HONEY_FP,
          mode: "laps",
          laps: 1,
          time: 200,
          ghost: writeSamples(honest({ track: HONEY, mode: "laps" }, 1, 2, 0).samples.slice(0, 80)),
          at: [home.x, home.y],
          table: [PLAIN.cols, PLAIN.rows],
        },
      ],
    },
    token: other.token,
  });
  assert.equal((await top(s, HONEY_FP)).length, 1);
});

test("a track with a speed boost is published with its own board (spec 28-01)", async (t) => {
  const { s, me } = await two(t);
  const track = {
    ...PLAIN,
    tiles: HONEY.tiles.map((x) => (x.item ? { ...x, item: /** @type {const} */ ("boost") } : x)),
  };
  const id = String(trackId(track, "laps"));
  const fp = fingerprintOfCode(id);
  assert.equal((await publish(s, me, FP)).status, 201);
  const surfaces = surfacesOf(String(writeLayers(track, "laps")));
  assert.equal((await publish(s, me, fp, { surfaces })).status, 201);
  await send(s, me, track, fp);
  assert.equal((await top(s, fp)).length, 1);
  assert.equal((await top(s, FP)).length, 0);
});
