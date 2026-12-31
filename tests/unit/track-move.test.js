// Spec 10-03: saved tracks, best times and ghosts move to keys under the track's code.
import assert from "node:assert/strict";
import test from "node:test";
import { boxOf, writeCode } from "../../src/game/code.js";
import { readGhost, writeGhost } from "../../src/game/ghost.js";
import { writeTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../old-tracks.js";
import { bestKey, createBests, createGhosts, createTracks, ghostKey } from "../../src/storage.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** A stand-in for localStorage. `failAfter` writes succeed, then every write throws. */
const memory = (failAfter = Infinity) => {
  /** @type {Map<string, string>} */
  const items = new Map();
  let writes = 0;
  return {
    items,
    /** @param {number} n */
    failAfter(n) {
      failAfter = n;
      writes = 0;
    },
    get length() {
      return items.size;
    },
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem(/** @type {string} */ key, /** @type {string} */ value) {
      if (writes++ >= failAfter) throw new Error("QuotaExceededError");
      items.set(key, value);
    },
    removeItem: (/** @type {string} */ key) => void items.delete(key),
  };
};
const P = "tabletop-racers:";
let counter = 0;
const tab = (/** @type {ReturnType<typeof memory>} */ store) =>
  createTracks(
    () => store,
    () => `zz${++counter}`,
    { builtIns: TRACKS },
  );

/** The same tiles with their box at x, y on the full grid. @param {Track} track @param {number} x @param {number} y */
const movedTo = (track, x, y) => {
  const box = boxOf(track);
  return {
    cols: 12,
    rows: 8,
    tiles: track.tiles.map((t) => ({ ...t, x: t.x - box.x + x, y: t.y - box.y + y })),
  };
};
/** A loop no built-in track has: Short loop with one corner pushed in. */
const MINE = /** @type {Track} */ ({
  cols: 3,
  rows: 3,
  tiles: [
    { x: 0, y: 0, type: "curve", rotation: 0 },
    { x: 1, y: 0, type: "straight", rotation: 90 },
    { x: 2, y: 0, type: "curve", rotation: 90 },
    { x: 0, y: 1, type: "startFinish", rotation: 0 },
    { x: 2, y: 1, type: "straight", rotation: 0 },
    { x: 0, y: 2, type: "curve", rotation: 270 },
    { x: 1, y: 2, type: "straight", rotation: 90 },
    { x: 2, y: 2, type: "curve", rotation: 180 },
  ],
});
const MINE_CODE = /** @type {string} */ (writeCode(MINE, "laps"));
const SHORT_CODE = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));

/** An entry as the current game (format 1) saves it. @param {string} name @param {Track} track @param {string} [mode] */
const oldEntry = (name, track, mode = "laps") =>
  JSON.stringify({ ...JSON.parse(writeTrack(track)), name, mode });
/** A ghost of `n` samples with a time of (n - 1) * 2 steps. @param {number} n @param {number} [raced] */
const ghostText = (n, raced = 1) =>
  writeGhost(
    {
      time: (n - 1) * 2,
      samples: Int16Array.from({ length: n * 4 }, (_, i) => (i * 37) % 1000),
    },
    raced,
  );
/** Ids start with the time they were made in base 36, so `a…` was saved before `b…`. */
const FIRST = "lq0aaaaa1234";
const SECOND = "lq0bbbbb1234";

test("saved tracks move: by code, unfinished by tiles, and every time and ghost under the new keys", () => {
  const store = memory();
  const half = { ...MINE, tiles: MINE.tiles.slice(1) };
  store.items.set(`${P}track:${FIRST}`, oldEntry("Mine", movedTo(MINE, 4, 3)));
  store.items.set(`${P}track:${SECOND}`, oldEntry("Half", half));
  store.items.set(`${P}best:saved-${FIRST}:laps:3`, "2400");
  store.items.set(`${P}ghost:saved-${FIRST}:laps:3`, ghostText(1201, 5));
  store.items.set(`${P}best:short-loop:laps:3`, "1800");
  store.items.set(`${P}ghost:short-loop:laps:3`, ghostText(901, 7));
  store.items.set(`${P}best:a-to-b:aToB:1`, "900");

  assert.deepEqual(tab(store).move(), []);

  const saved = JSON.parse(store.items.get(`${P}track:${FIRST}`) ?? "");
  assert.deepEqual(saved, {
    version: 2,
    name: "Mine",
    mode: "laps",
    code: MINE_CODE,
    cols: 12,
    rows: 8,
    x: 4,
    y: 3,
  });
  const unfinished = JSON.parse(store.items.get(`${P}track:${SECOND}`) ?? "");
  assert.equal(unfinished.version, 2);
  assert.equal(unfinished.tiles.length, half.tiles.length);
  assert.equal(unfinished.code, undefined);

  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2400");
  assert.equal(store.items.get(bestKey(SHORT_CODE, "laps", 3)), "1800");
  const aToB = /** @type {string} */ (writeCode(TRACKS[8].track, "aToB"));
  assert.equal(store.items.get(bestKey(aToB, "aToB", 1)), "900");
  const ghost = readGhost(store.items.get(ghostKey(MINE_CODE, "laps", 3)) ?? "");
  assert.ok(ghost.kind === "ghost");
  assert.deepEqual([ghost.time, ghost.raced, ghost.at], [2400, 5, [4, 3]]);
  const builtIn = readGhost(store.items.get(ghostKey(SHORT_CODE, "laps", 3)) ?? "");
  assert.ok(builtIn.kind === "ghost");
  assert.deepEqual([builtIn.raced, builtIn.at], [7, [0, 0]]);
  // Old keys are gone, and the list reads the same tracks.
  assert.deepEqual(
    [...store.items.keys()].filter((k) => /:(saved-|short-loop|a-to-b)/.test(k)),
    [],
  );
  const { tracks } = tab(store).list();
  assert.deepEqual(
    tracks.map((t) => [t.name, t.code]),
    [
      ["Half", null],
      ["Mine", MINE_CODE],
    ],
  );
  assert.deepEqual(boxOf(tracks[1].track), { x: 4, y: 3, cols: 3, rows: 3 });
});

test("a failed move loses nothing: storage that fails partway, then a load that works", () => {
  const store = memory();
  store.items.set(`${P}track:${FIRST}`, oldEntry("Mine", MINE));
  store.items.set(`${P}best:saved-${FIRST}:laps:3`, "2400");
  store.items.set(`${P}ghost:saved-${FIRST}:laps:3`, ghostText(1201));
  store.items.set(`${P}best:short-loop:laps:3`, "1800");
  store.items.set(`${P}best:short-loop:laps:1`, "600");
  const found = () => ({
    mine:
      store.items.get(bestKey(MINE_CODE, "laps", 3)) ??
      store.items.get(`${P}best:saved-${FIRST}:laps:3`),
    ghost:
      store.items.get(ghostKey(MINE_CODE, "laps", 3)) ??
      store.items.get(`${P}ghost:saved-${FIRST}:laps:3`),
    short3:
      store.items.get(bestKey(SHORT_CODE, "laps", 3)) ??
      store.items.get(`${P}best:short-loop:laps:3`),
    short1:
      store.items.get(bestKey(SHORT_CODE, "laps", 1)) ??
      store.items.get(`${P}best:short-loop:laps:1`),
    tracks: tab(store)
      .list()
      .tracks.map((t) => t.name),
  });
  for (let n = 0; n < 6; n++) {
    store.failAfter(n);
    tab(store).move();
    const now = found();
    assert.equal(now.mine, "2400", `after ${n} writes`);
    assert.equal(now.short3, "1800");
    assert.equal(now.short1, "600");
    assert.ok(now.ghost);
    assert.deepEqual(now.tracks, ["Mine"]);
  }
  store.failAfter(Infinity);
  tab(store).move();
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2400");
  assert.equal(store.items.get(bestKey(SHORT_CODE, "laps", 1)), "600");
  assert.ok(store.items.has(ghostKey(MINE_CODE, "laps", 3)));
  assert.equal(JSON.parse(store.items.get(`${P}track:${FIRST}`) ?? "").version, 2);
  assert.deepEqual(
    [...store.items.keys()].filter((k) => /:(saved-|short-loop)/.test(k)),
    [],
  );
});

test("duplicates merged: the first saved keeps its name and the faster time, copies of a built-in join it", () => {
  const store = memory();
  store.items.set(`${P}track:${SECOND}`, oldEntry("Later", movedTo(MINE, 6, 2)));
  store.items.set(`${P}track:${FIRST}`, oldEntry("Mine", MINE));
  store.items.set(`${P}track:lq0ccccc`, oldEntry("Loop copy", SHORT_LOOP));
  store.items.set(`${P}best:saved-${FIRST}:laps:3`, "2400");
  store.items.set(`${P}ghost:saved-${FIRST}:laps:3`, ghostText(1201));
  store.items.set(`${P}best:saved-${SECOND}:laps:3`, "2280");
  store.items.set(`${P}ghost:saved-${SECOND}:laps:3`, ghostText(1141));
  store.items.set(`${P}best:saved-lq0ccccc:laps:1`, "500");
  store.items.set(`${P}best:short-loop:laps:1`, "600");

  const lines = tab(store).move();
  assert.deepEqual(lines.sort(), [
    "Later is the same as Mine: its times joined it",
    "Loop copy is the same as Short loop: its times joined it",
  ]);
  const { tracks } = tab(store).list();
  assert.deepEqual(
    tracks.map((t) => [t.id, t.name]),
    [[FIRST, "Mine"]],
  );
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2280");
  const ghost = readGhost(store.items.get(ghostKey(MINE_CODE, "laps", 3)) ?? "");
  assert.ok(ghost.kind === "ghost");
  assert.deepEqual(
    [ghost.time, ghost.at],
    [2280, [6, 2]],
    "the ghost of the faster run, where it was raced",
  );
  assert.equal(store.items.get(bestKey(SHORT_CODE, "laps", 1)), "500");
  // Told once: the next load names nothing.
  assert.deepEqual(tab(store).move(), []);
});

test("an older tab's keys written after the move are moved at the next load", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = tracks.save({ name: "Soggy Spoon", mode: "laps", track: MINE });
  assert.ok(saved.ok);
  store.items.set(`${P}best:saved-${saved.id}:laps:3`, "2000");
  store.items.set(`${P}best:saved-gone:laps:3`, "1000");
  store.items.set(`${P}best:short-loop:laps:3`, "1500");
  store.items.set(bestKey(SHORT_CODE, "laps", 3), "1400");
  tracks.move();
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2000");
  assert.equal(store.items.get(bestKey(SHORT_CODE, "laps", 3)), "1400", "the faster stays");
  assert.ok(![...store.items.keys()].some((k) => /saved-|short-loop/.test(k)));
});

test("same track refused: a built-in or another saved track's tiles say which, and nothing is saved", () => {
  const store = memory();
  const tracks = tab(store);
  const mine = tracks.save({ name: "Soggy Spoon", mode: "laps", track: MINE });
  assert.ok(mine.ok);
  const before = new Map(store.items);
  assert.deepEqual(tracks.existing(undefined, "laps", movedTo(SHORT_LOOP, 2, 2)), {
    name: "Short loop",
    code: SHORT_CODE,
  });
  assert.deepEqual(tracks.existing(undefined, "laps", movedTo(MINE, 5, 5)), {
    name: "Soggy Spoon",
    code: MINE_CODE,
  });
  assert.equal(tracks.existing(mine.id, "laps", MINE), null, "saving as itself is no duplicate");
  assert.equal(tracks.existing(undefined, "laps", { ...MINE, tiles: MINE.tiles.slice(1) }), null);
  assert.deepEqual(
    tracks.save({ name: "Wobbly Jar", mode: "laps", track: movedTo(SHORT_LOOP, 2, 2) }),
    {
      ok: false,
      reason: "exists",
      name: "Short loop",
    },
  );
  // A taken name too: "already exists" comes first.
  assert.deepEqual(tracks.save({ name: "Soggy Spoon", mode: "laps", track: movedTo(MINE, 1, 1) }), {
    ok: false,
    reason: "exists",
    name: "Soggy Spoon",
  });
  assert.deepEqual(store.items, before);
});

/** MINE raced the other way: one tile turned, another track. */
const BACKWARD = /** @type {Track} */ ({
  ...MINE,
  tiles: MINE.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 180 } : t)),
});

test("editing keeps times: changed tiles get a new code, and the old times come back with the old tiles", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = tracks.save({ name: "Soggy Spoon", mode: "laps", track: MINE });
  assert.ok(saved.ok && saved.code === MINE_CODE);
  createBests(() => store).finish(bestKey(MINE_CODE, "laps", 3), 2400);
  const edited = tracks.save({ id: saved.id, name: "Soggy Spoon", mode: "laps", track: BACKWARD });
  assert.ok(edited.ok && edited.code !== null && edited.code !== MINE_CODE);
  assert.equal(edited.same, false);
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2400", "the old times stay");
  const back = tracks.save({ id: saved.id, name: "Soggy Spoon", mode: "laps", track: MINE });
  assert.ok(back.ok && back.code === MINE_CODE);
  const renamed = tracks.save({ id: saved.id, name: "Big Jam", mode: "laps", track: MINE });
  assert.ok(renamed.ok && renamed.same);
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2400");
  assert.equal(tracks.list().tracks.length, 1, "one entry through every edit");
});

test("deleting keeps other times: only the times under the track's current code go", () => {
  const store = memory();
  const tracks = tab(store);
  const saved = tracks.save({ name: "Soggy Spoon", mode: "laps", track: MINE });
  assert.ok(saved.ok);
  createBests(() => store).finish(bestKey(MINE_CODE, "laps", 3), 2400);
  createGhosts(() => store).finish(ghostKey(MINE_CODE, "laps", 3), 2, new Int16Array(8), {
    x: 0,
    y: 0,
  });
  const other = tracks.save({ id: saved.id, name: "Soggy Spoon", mode: "laps", track: BACKWARD });
  assert.ok(other.ok && other.code);
  createBests(() => store).finish(bestKey(other.code, "laps", 3), 2000);
  assert.equal(tracks.remove(saved.id), true);
  assert.equal(store.items.has(bestKey(other.code, "laps", 3)), false);
  assert.equal(store.items.get(bestKey(MINE_CODE, "laps", 3)), "2400");
  assert.ok(store.items.has(ghostKey(MINE_CODE, "laps", 3)));
  assert.deepEqual(tracks.list().tracks, []);
});

test("a ghost follows its layout: raced at one place, shown shifted where the layout sits now", () => {
  const store = memory();
  const ghosts = createGhosts(() => store);
  const key = ghostKey(MINE_CODE, "laps", 3);
  const samples = Int16Array.from([150, 250, 0, 100, 160, 250, 0, 100]);
  assert.equal(ghosts.finish(key, 2, samples, { x: 1, y: 2 }), true);
  const there = ghosts.start(key, { x: 4, y: 3 });
  assert.ok(there);
  assert.deepEqual([...there.samples], [450, 350, 0, 100, 460, 350, 0, 100]);
  const same = ghosts.start(key, { x: 1, y: 2 });
  assert.deepEqual([...(same?.samples ?? [])], [...samples]);
});

test("a broken version 2 entry is unreadable: a bad code, or a layout that does not fit at its place", () => {
  const store = memory();
  const entry = {
    version: 2,
    name: "Mine",
    mode: "laps",
    code: MINE_CODE,
    cols: 12,
    rows: 8,
    x: 0,
    y: 0,
  };
  store.items.set(`${P}track:a`, JSON.stringify({ ...entry, code: "T1nope" }));
  store.items.set(`${P}track:b`, JSON.stringify({ ...entry, x: 10 }));
  store.items.set(`${P}track:c`, JSON.stringify({ ...entry, mode: "aToB" }));
  store.items.set(`${P}track:d`, JSON.stringify(entry));
  store.items.set(`${P}track:e`, JSON.stringify({ ...entry, version: 11 }));
  const { tracks, broken, newer } = tab(store).list();
  assert.deepEqual(
    tracks.map((t) => t.id),
    ["d"],
  );
  assert.deepEqual(broken.sort(), [`${P}track:a`, `${P}track:b`, `${P}track:c`]);
  assert.equal(newer, 1);
});
