import { BREAKFAST_NAMES } from "../../src/game/track-names.js";
import assert from "node:assert/strict";
import test from "node:test";
import { readGhost } from "../../src/game/ghost.js";
import { emptyTrack, remove } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import {
  GHOST_LIMIT,
  MAX_TRACKS,
  bestKey,
  createBests,
  createGhosts,
  createTracks,
  ghostKey,
} from "../../src/storage.js";

/** A stand-in for localStorage; `quota` is how many characters it holds before it throws. */
const memory = (quota = Infinity) => {
  /** @type {Map<string, string>} */
  const items = new Map();
  const used = () => [...items].reduce((n, [k, v]) => n + k.length + v.length, 0);
  return {
    items,
    get length() {
      return items.size;
    },
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem(/** @type {string} */ key, /** @type {string} */ value) {
      const was = items.get(key);
      items.set(key, value);
      if (used() > quota) {
        if (was === undefined) items.delete(key);
        else items.set(key, was);
        throw new Error("QuotaExceededError");
      }
    },
    removeItem: (/** @type {string} */ key) => void items.delete(key),
  };
};
/** A run of `n` samples, each different so the text is not tiny. @param {number} n @param {number} [seed] */
const run = (n, seed = 1) => ({
  time: (n - 1) * 2,
  samples: Int16Array.from({ length: n * 4 }, (_, i) => (i * 37 + seed * 1009) % 1000),
});
const KEY = ghostKey("short-loop", "laps", 3);
/** Where the track's box sat: its top-left cell. */
const AT = { x: 0, y: 0 };
const ghosts = (/** @type {ReturnType<typeof memory>} */ store) => createGhosts(() => store);
const total = (/** @type {ReturnType<typeof memory>} */ store) =>
  [...store.items].filter(([k]) => k.includes(":ghost:")).reduce((n, [, v]) => n + v.length, 0);

test("keys: next to the best time's, one for each track, mode and laps", () => {
  assert.equal(KEY, "tabletop-racers:ghost:short-loop:laps:3");
  const keys = [
    KEY,
    ghostKey("long-loop", "laps", 3),
    ghostKey("short-loop", "laps", 1),
    ghostKey("a-to-b", "aToB", 1),
  ];
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(bestKey("short-loop", "laps", 3).replace("best", "ghost"), KEY);
});

test("no ghost the first time, then the first run becomes the ghost", () => {
  const store = memory();
  const g = ghosts(store);
  assert.equal(g.start(KEY, AT), null);
  assert.equal(g.finish(KEY, run(50).time, run(50).samples, AT), true);
  const again = g.start(KEY, AT);
  assert.ok(again);
  assert.equal(again.time, run(50).time);
  assert.deepEqual([...again.samples], [...run(50).samples]);
});

test("only faster replaces it: 40.00 s stays against 42.00 s, 39.00 s takes over", () => {
  const store = memory();
  const g = ghosts(store);
  const [forty, fortyTwo, thirtyNine] = [run(61, 1), run(63, 2), run(59, 3)];
  assert.equal(g.finish(KEY, forty.time, forty.samples, AT), true);
  assert.equal(g.finish(KEY, fortyTwo.time, fortyTwo.samples, AT), false);
  assert.equal(g.start(KEY, AT)?.time, forty.time);
  assert.equal(g.finish(KEY, thirtyNine.time, thirtyNine.samples, AT), true);
  assert.equal(g.start(KEY, AT)?.time, thirtyNine.time);
});

test("laps and modes kept apart: a 3-lap ghost is no ghost at 1 lap", () => {
  const store = memory();
  const g = ghosts(store);
  g.finish(KEY, run(50).time, run(50).samples, AT);
  assert.equal(g.start(ghostKey("short-loop", "laps", 1), AT), null);
  assert.equal(g.start(ghostKey("short-loop", "aToB", 3), AT), null);
});

test("saved twice: the same finish again changes nothing", () => {
  const store = memory();
  const g = ghosts(store);
  const r = run(50);
  g.finish(KEY, r.time, r.samples, AT);
  const before = store.items.get(KEY);
  assert.equal(g.finish(KEY, r.time, r.samples, AT), false);
  assert.equal(store.items.get(KEY), before);
});

test("unreadable ghost: no ghost, and the entry is never written over", () => {
  for (const text of ["garbage", JSON.stringify({ v: 2, owner: "me" }), '{"v":1,"time":2}']) {
    const store = memory();
    store.items.set(KEY, text);
    const g = ghosts(store);
    assert.equal(g.start(KEY, AT), null, text);
    assert.equal(g.finish(KEY, 10, run(6).samples, AT), false, text);
    assert.equal(store.items.get(KEY), text, text);
  }
});

test("storage full or broken: nothing throws, the run is just not kept", () => {
  const off = createGhosts(() => {
    throw new Error("storage is off");
  });
  assert.equal(off.start(KEY, AT), null);
  assert.equal(off.finish(KEY, 10, run(6).samples, AT), false);
  const tiny = memory(50);
  assert.equal(ghosts(tiny).finish(KEY, 100, run(51).samples, AT), false);
  assert.equal(tiny.items.size, 0);
  const fails = memory();
  fails.setItem = () => {
    throw new Error("full");
  };
  assert.equal(ghosts(fails).finish(KEY, 100, run(51).samples, AT), false);
});

test("a failed write keeps the ghost it was to replace", () => {
  const first = run(100, 1);
  const better = run(98, 2);
  const store = memory();
  ghosts(store).finish(KEY, first.time, first.samples, AT);
  const write = store.setItem;
  store.setItem = (key, value) => {
    if (key === KEY) throw new Error("full");
    write(key, value);
  };
  assert.equal(ghosts(store).finish(KEY, better.time, better.samples, AT), false);
  assert.equal(ghosts(store).start(KEY, AT)?.time, first.time);
});

test("ghosts stay in their space: the ones raced longest ago go, and the total stays under the limit", () => {
  const store = memory();
  const g = ghosts(store);
  const keys = Array.from({ length: 120 }, (_, i) => ghostKey(`t${i}`, "laps", 3));
  keys.forEach((key, i) => g.finish(key, run(3000, i).time, run(3000, i).samples, AT));
  assert.ok(total(store) <= GHOST_LIMIT, String(total(store)));
  assert.ok(total(store) > GHOST_LIMIT * 0.8, "most of the space is used");
  const kept = keys.filter((k) => store.items.has(k));
  assert.ok(kept.length < keys.length, "the oldest were deleted");
  assert.ok(store.items.has(keys.at(-1) ?? ""), "the newest is kept");
  assert.ok(!store.items.has(keys[0]), "the one raced longest ago is gone");
  // Racing a ghost makes it recent: it outlives later ones.
  const old = kept[0];
  g.start(old, AT);
  for (let i = 0; i < 5; i++)
    g.finish(
      ghostKey(`late${i}`, "laps", 3),
      run(3000, 99 + i).time,
      run(3000, 99 + i).samples,
      AT,
    );
  assert.ok(store.items.has(old), "raced again, so kept");
  assert.ok(total(store) <= GHOST_LIMIT);
});

test("one ghost bigger than the whole space is not saved", () => {
  const store = memory();
  assert.equal(ghosts(store).finish(KEY, run(18001).time, run(18001).samples, AT), true);
  const huge = Int16Array.from({ length: 18001 * 4 }, (_, i) => i);
  assert.ok(huge.length > 0);
  const small = createGhosts(() => store, 1000);
  assert.equal(small.finish(ghostKey("x", "laps", 1), run(500).time, run(500).samples, AT), false);
});

test("a ghost is saved even when its best time was not, and each is compared on its own", () => {
  const store = memory();
  store.items.set(bestKey("short-loop", "laps", 3), "100");
  assert.equal(ghosts(store).finish(KEY, 5000, run(2501).samples, AT), true);
});

test("deleted with the track: a delete removes the ghosts under its code, only its own", () => {
  const store = memory();
  let n = 0;
  const tracks = createTracks(
    () => store,
    () => `id${++n}`,
  );
  const loop = generateLap(1, emptyTrack(), { road: "skinny" });
  const saved = tracks.save({ name: "Big Jam", mode: "laps", track: loop });
  assert.ok(saved.ok && saved.code);
  const g = ghosts(store);
  const mine = ghostKey(saved.code, "laps", 3);
  // A longer code that starts with this one must not match: the key's colon keeps them apart.
  const next = ghostKey(`${saved.code}A`, "laps", 3);
  const builtIn = ghostKey(/** @type {string} */ (writeCode(SHORT_LOOP, "laps")), "laps", 3);
  for (const key of [mine, next, builtIn]) g.finish(key, run(50).time, run(50).samples, AT);
  tracks.remove(saved.id);
  assert.ok(!store.items.has(mine));
  assert.ok(store.items.has(next) && store.items.has(builtIn));
});

test("tracks still save: with ghosts at their limit, 50 tracks save", () => {
  const store = memory(GHOST_LIMIT + 600_000);
  const g = ghosts(store);
  for (let i = 0; i < 40; i++)
    g.finish(ghostKey(`t${i}`, "laps", 3), run(3000, i).time, run(3000, i).samples, AT);
  let n = 0;
  const tracks = createTracks(
    () => store,
    () => `id${++n}`,
  );
  // Fifty different tracks: generated loops (an unfinished one where a seed repeats a track).
  for (let i = 0; i < MAX_TRACKS; i++) {
    const loop = generateLap(i + 1000, emptyTrack(), { road: "skinny" });
    let result = tracks.save({
      name: `${BREAKFAST_NAMES.prefixes[i]} Bowl`,
      mode: "laps",
      track: loop,
    });
    if (!result.ok && result.reason === "exists") {
      const tile = loop.tiles[0];
      result = tracks.save({
        name: `${BREAKFAST_NAMES.prefixes[i]} Bowl`,
        mode: "laps",
        track: remove(loop, tile.x, tile.y),
      });
    }
    assert.ok(result.ok, `track ${i}: ${JSON.stringify(result)}`);
  }
});

test("what is kept is a valid entry", () => {
  const store = memory();
  ghosts(store).finish(KEY, run(50).time, run(50).samples, AT);
  const read = readGhost(store.items.get(KEY) ?? "");
  assert.equal(read.kind, "ghost");
  assert.ok([...store.items.keys()].every((k) => k.startsWith("tabletop-racers:")));
});

const small = (/** @type {number} */ i) => ghostKey(`s${i}`, "laps", 1);
/** Put three ghosts of one size, oldest first, and answer that size. @param {ReturnType<typeof memory>} store */
const three = (store) => {
  const g = ghosts(store);
  for (let i = 0; i < 3; i++) g.finish(small(i), 100, run(51, i).samples, AT);
  return (store.items.get(small(0)) ?? "").length;
};

test("the room for ghosts is 3 MB", () => {
  assert.equal(GHOST_LIMIT, 3_000_000);
});

test("saved first, then trimmed: a larger ghost takes as many of the oldest as needed", () => {
  const store = memory();
  const size = three(store);
  /** @type {number[]} */
  const seen = [];
  const write = store.setItem;
  store.setItem = (key, value) => {
    write(key, value);
    if (key === small(9)) seen.push(store.items.size);
  };
  const limit = size * 3 + 20;
  assert.equal(createGhosts(() => store, limit).finish(small(9), 100, run(101).samples, AT), true);
  assert.deepEqual(seen, [5], "written while the old ones were still there");
  assert.ok(total(store) <= limit);
  assert.ok(!store.items.has(small(0)) && !store.items.has(small(1)));
  assert.ok(store.items.has(small(2)) && store.items.has(small(9)));
});

test("a ghost not yet sent to the server is the last to go", () => {
  const store = memory();
  const size = three(store);
  // The oldest has a best time the server has not confirmed; the next one's is confirmed.
  store.items.set(bestKey("s0", "laps", 1), "100");
  store.items.set(bestKey("s1", "laps", 1), "100");
  store.items.set("tabletop-racers:synced:s1:laps:1", "100");
  createGhosts(() => store, size * 3 + 20).finish(small(9), 100, run(51, 9).samples, AT);
  assert.ok(store.items.has(small(0)));
  assert.ok(!store.items.has(small(1)));
});

test("a full browser: old ghosts go so a ghost, a best time or a track can be saved", () => {
  for (const what of ["ghost", "best", "track"]) {
    const items = memory();
    three(items);
    const used = [...items.items].reduce((n, [k, v]) => n + k.length + v.length, 0);
    const store = memory(used + 30);
    for (const [k, v] of items.items) store.items.set(k, v);
    if (what === "ghost") {
      assert.equal(ghosts(store).finish(small(9), 100, run(51, 9).samples, AT), true);
      assert.ok(store.items.has(small(9)));
    } else if (what === "best") {
      const key = bestKey(`T1${"x".repeat(40)}`, "laps", 3);
      assert.deepEqual(createBests(() => store).finish(key, 500), { best: 500, isNew: true });
    } else {
      const saved = createTracks(() => store).save({
        name: "Big Jam",
        mode: "laps",
        track: generateLap(1, emptyTrack(), { road: "skinny" }),
      });
      assert.ok(saved.ok, JSON.stringify(saved));
    }
    assert.ok(!store.items.has(small(0)), what);
    assert.ok(store.items.has(small(2)), `${what}: only as many as needed`);
  }
});

test("a full browser with no ghost to delete: not saved, and nothing else is lost", () => {
  const store = memory(10);
  assert.equal(ghosts(store).finish(KEY, 100, run(51).samples, AT), false);
  assert.deepEqual(createBests(() => store).finish(KEY, 5), { best: null, isNew: false });
});

test("the time of the ghost kept, and a downloaded one with no place", () => {
  const store = memory();
  assert.equal(ghosts(store).time(KEY), null);
  ghosts(store).finish(KEY, 100, run(51).samples);
  assert.equal(ghosts(store).time(KEY), 100);
  assert.equal(ghosts(store).start(KEY, AT)?.time, 100);
});
