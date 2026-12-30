// The server's gates on the phone (spec 36-04): taken when they first arrive, then only further
// removals, and the times kept true to them.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { gatesOf, withGates } from "../../src/game/gates.js";
import { writeLayers } from "../../src/game/layers.js";
import { checkTrack } from "../../src/game/track.js";
import { bestKey, createBests, createPublished, createTracks } from "../../src/storage.js";

const memory = () => {
  /** @type {Map<string, string>} */
  const items = new Map();
  return {
    items,
    get length() {
      return items.size;
    },
    key: (/** @type {number} */ i) => [...items.keys()][i] ?? null,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => void items.set(key, value),
    removeItem: (/** @type {string} */ key) => void items.delete(key),
  };
};
const KITCHEN = generateLap(1, emptyTrack(), { road: "skinny" });
const CODE = String(writeCode(KITCHEN, "laps"));
const checked = checkTrack(KITCHEN, "laps");
assert.ok(checked.ok);
const DEFAULTS = /** @type {number[]} */ (gatesOf(KITCHEN, "laps"));
/** KITCHEN with the default gates at these indexes removed. */
const without = (/** @type {number[]} */ gone) =>
  withGates(
    KITCHEN,
    checked,
    DEFAULTS.filter((_, i) => !gone.includes(i)),
  );
const layers = (/** @type {number[]} */ places) => String(writeLayers(without(places), "laps"));
const ONE = layers([2]);
const TWO = layers([2, 3]);
/** How many of the default gates a track no longer has. */
const gone = (/** @type {import("../../src/game/track.js").Track} */ track) =>
  DEFAULTS.length - /** @type {number[]} */ (gatesOf(track, "laps")).length;

const phone = () => {
  const store = memory();
  const published = createPublished(() => store);
  let n = 0;
  const tracks = createTracks(
    () => store,
    () => `t${++n}`,
    { isPublished: published.published },
  );
  const bests = createBests(() => store);
  const time = () => bests.finish(bestKey(CODE, "laps", 3), 500);
  const best = () => bests.get(bestKey(CODE, "laps", 3));
  const skipped = () => gone(tracks.list().tracks[0].track);
  const save = (track = KITCHEN) =>
    tracks.save({ name: "Sticky Toast", mode: "laps", track, id: tracks.list().tracks[0]?.id });
  return { store, tracks, time, best, skipped, save };
};

test("first arrival: the publisher's gates replace the phone's, and are marked", () => {
  const { tracks, save, skipped, time, best } = phone();
  save();
  assert.equal(tracks.published(CODE, ONE), false);
  assert.equal(skipped(), 1);
  assert.deepEqual(tracks.waypoints(CODE), { layers: ONE, server: true, cleared: false });
  time();
  assert.equal(tracks.published(CODE, ONE), false);
  assert.equal(best(), 500);
});

test("taken: one more removed gate is taken and keeps the times", () => {
  const { tracks, save, skipped, time, best } = phone();
  save(without([2]));
  time();
  assert.equal(tracks.published(CODE, TWO), false);
  assert.equal(skipped(), 2);
  assert.equal(best(), 500);
  assert.equal(tracks.timesLayers(CODE), TWO);
});

test("late answer: once taken, one that adds a gate back changes nothing", () => {
  const { tracks, save, skipped, time, best } = phone();
  save();
  tracks.published(CODE, TWO);
  time();
  for (const late of ["", ONE, layers([4])]) assert.equal(tracks.published(CODE, late), false);
  assert.equal(skipped(), 2);
  assert.equal(best(), 500);
  assert.equal(tracks.waypoints(CODE).layers, TWO);
});

test("conflict: a gate the publisher kept comes back, and the times are cleared", () => {
  const { tracks, save, skipped, time, best } = phone();
  save(without([2]));
  time();
  assert.equal(tracks.published(CODE, ""), true);
  assert.equal(skipped(), 0);
  assert.equal(best(), null);
  assert.equal(tracks.published(CODE, ""), false);
});

test("online: a track not saved keeps its set with its times, and an older row changes nothing", () => {
  const { tracks, time, best } = phone();
  // Without times nothing is kept: the list's row is raced.
  assert.equal(tracks.published(CODE, ONE), false);
  assert.equal(tracks.layersOf(CODE), null);
  tracks.setTimesLayers(CODE, without([2]), "laps", true);
  time();
  assert.equal(tracks.published(CODE, ""), false);
  assert.equal(best(), 500);
  assert.equal(tracks.layersOf(CODE), ONE);
  assert.equal(tracks.published(CODE, TWO), false);
  assert.equal(tracks.layersOf(CODE), TWO);
});

test("an answer with no, unreadable or newer gates changes nothing", () => {
  const { tracks, save, skipped } = phone();
  save(without([2]));
  for (const bad of [undefined, 7, "G1A", "O1AB"]) {
    assert.equal(tracks.published(CODE, /** @type {any} */ (bad)), false);
  }
  assert.equal(skipped(), 1);
  assert.equal(tracks.waypoints(CODE).server, false);
});

test("a save that adds a gate back to a marked entry drops the mark and the times", () => {
  const { tracks, save, time, best } = phone();
  save();
  tracks.published(CODE, TWO);
  time();
  save(without([2, 3, 4]));
  assert.equal(tracks.waypoints(CODE).server, true);
  save(KITCHEN);
  assert.equal(tracks.waypoints(CODE).server, false);
  assert.equal(best(), null);
});

test("a downloaded or updated track has the publisher's gates", () => {
  const { tracks, skipped } = phone();
  const got = tracks.download(CODE, "Gooey Toast", ONE);
  assert.ok(got.ok);
  assert.equal(skipped(), 1);
  assert.equal(tracks.waypoints(CODE).server, true);
  assert.ok(tracks.update(got.id, CODE, TWO).ok);
  assert.equal(skipped(), 2);
});

test("the same answer again writes nothing", () => {
  const { store, tracks, save, time } = phone();
  save();
  tracks.published(CODE, ONE);
  time();
  const set = store.setItem;
  /** @type {string[]} */
  const written = [];
  store.setItem = (key, value) => {
    written.push(key);
    set(key, value);
  };
  assert.equal(tracks.published(CODE, ONE), false);
  assert.deepEqual(written, []);
});

test("after a publish the times are sent again", () => {
  const { store, tracks } = phone();
  store.setItem(`tabletop-racers:synced:${CODE}:laps:3`, "500");
  store.setItem(`tabletop-racers:synced:other:laps:3`, "500");
  tracks.forgetSynced(CODE);
  assert.deepEqual([...store.items.keys()], ["tabletop-racers:synced:other:laps:3"]);
});
