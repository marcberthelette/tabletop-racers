// Which run goes to the server, and which ghost is kept, when gates have changed (spec 36-04).
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { writeGhost, writeSamples } from "../../src/game/ghost.js";
import { SHORT_LOOP, TRACKS } from "../old-tracks.js";
import { readName } from "../../src/game/names.js";
import { bestKey, createAccount, createGhosts, ghostKey } from "../../src/storage.js";
import { honest } from "../honest.js";

const CODE = String(writeCode(SHORT_LOOP, "laps"));
const KEY = ghostKey(CODE, "laps", 1);
const BEST = bestKey(CODE, "laps", 1);
const RUN = `${CODE}:laps:1`;
/** A run through every gate. */
const passing = honest({ track: SHORT_LOOP, mode: "laps" }, 1, 3, 0);
/** A run that never leaves the start. */
const standing = (/** @type {number} */ time) => new Int16Array((Math.floor(time / 2) + 1) * 4);

const phone = () => {
  /** @type {Map<string, string>} */
  const items = new Map();
  const store = {
    getItem: (/** @type {string} */ k) => items.get(k) ?? null,
    setItem: (/** @type {string} */ k, /** @type {string} */ v) => void items.set(k, v),
    removeItem: (/** @type {string} */ k) => void items.delete(k),
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
  const account = createAccount(() => store, {
    newId: () => "x",
    newName: () => "Goofy Taco",
    isName: (n) => readName(n) !== null,
    builtIns: TRACKS,
  });
  return { items, account, ghosts: createGhosts(() => store) };
};

test("sent: a best whose ghost misses a gate stays; the slower run through every gate goes once", () => {
  const { items, account, ghosts } = phone();
  const best = passing.time - 100;
  items.set(BEST, String(best));
  items.set(KEY, writeGhost({ time: best, samples: standing(best) }, 1));
  assert.deepEqual(account.unsent(), [], "nothing that passes");
  assert.ok(ghosts.finish(KEY, passing.time, passing.samples, undefined, { stale: true }));
  const runs = account.unsent();
  assert.deepEqual(
    runs.map((r) => [r.time, r.ghost]),
    [[passing.time, writeSamples(passing.samples)]],
  );
  account.markSent(runs);
  assert.deepEqual(account.unsent(), []);
  assert.equal(items.get(BEST), String(best), "the best time stays on the phone");
});

test("old ghost: a slower run replaces a stored one only when that misses a gate", () => {
  const { ghosts } = phone();
  ghosts.finish(KEY, 100, standing(100));
  assert.equal(ghosts.finish(KEY, passing.time, passing.samples), false);
  assert.equal(ghosts.finish(KEY, passing.time, passing.samples, undefined, { stale: true }), true);
  assert.equal(ghosts.time(KEY), passing.time);
});

test("a downloaded ghost is never sent up", () => {
  const { items, account, ghosts } = phone();
  items.set(BEST, String(passing.time - 100));
  ghosts.finish(KEY, passing.time, passing.samples, undefined, { downloaded: true });
  assert.equal(items.get(`tabletop-racers:synced:${RUN}`), String(passing.time));
  assert.deepEqual(account.unsent(), []);
});

test("a best with no ghost and no other run is not sent", () => {
  const { items, account } = phone();
  items.set(BEST, "500");
  assert.deepEqual(account.unsent(), []);
});
