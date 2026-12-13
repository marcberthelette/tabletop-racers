import assert from "node:assert/strict";
import test from "node:test";
import { bestKey, createBests } from "../../src/storage.js";

/** A stand-in for the browser's localStorage. */
const memory = () => {
  /** @type {Map<string, string>} */
  const items = new Map();
  return {
    items,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => void items.set(key, value),
  };
};
const KEY = bestKey("short-loop", "laps", 3);

test("storage key: every key starts with tabletop-racers: and names track, mode and laps", () => {
  assert.match(KEY, /^tabletop-racers:/);
  const keys = [
    KEY,
    bestKey("long-loop", "laps", 3),
    bestKey("short-loop", "laps", 1),
    bestKey("a-to-b", "aToB", 1),
  ];
  assert.equal(new Set(keys).size, keys.length);
});

test("first best: with no best saved, a finish is a new best and is saved", () => {
  const store = memory();
  const bests = createBests(() => store);
  assert.equal(bests.get(KEY), null);
  assert.deepEqual(bests.finish(KEY, 2400), { best: 2400, isNew: true });
  assert.equal(bests.get(KEY), 2400);
  assert.deepEqual([...store.items.keys()], [KEY]);
});

test("new best: a faster finish replaces the best; a slower or equal one does not", () => {
  const store = memory();
  const bests = createBests(() => store);
  bests.finish(KEY, 2400);
  assert.deepEqual(bests.finish(KEY, 2500), { best: 2400, isNew: false });
  assert.deepEqual(bests.finish(KEY, 2400), { best: 2400, isNew: false });
  assert.deepEqual(bests.finish(KEY, 2300), { best: 2300, isNew: true });
  assert.equal(bests.get(KEY), 2300);
});

test("broken storage: garbage counts as no best, and storage that throws gives no best and no error", () => {
  for (const garbage of ["", "fast", "-5", "1.5", "0", "{}"]) {
    const store = memory();
    store.items.set(KEY, garbage);
    const bests = createBests(() => store);
    assert.equal(bests.get(KEY), null, garbage);
    assert.deepEqual(bests.finish(KEY, 2400), { best: 2400, isNew: true });
  }
  const fail = () => {
    throw new Error("storage is off");
  };
  const unavailable = createBests(fail);
  assert.equal(unavailable.get(KEY), null);
  assert.deepEqual(unavailable.finish(KEY, 2400), { best: null, isNew: false });
  const full = createBests(() => ({ getItem: () => null, setItem: fail }));
  assert.deepEqual(full.finish(KEY, 2400), { best: null, isNew: false });
});
