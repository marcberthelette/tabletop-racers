// A track's waypoints on the phone (spec 21-05): saved with it, shared by link, and its best times
// kept true to them.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { writeLayers } from "../../src/game/layers.js";
import { makeLink, readLink } from "../../src/game/link.js";
import { checkTrack } from "../../src/game/track.js";
import {
  bestKey,
  createBests,
  createGhosts,
  createPublished,
  createTracks,
  ghostKey,
} from "../../src/storage.js";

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
/** KITCHEN with these places of the race order removed. */
const without = (/** @type {number[]} */ places) => {
  const gone = new Set(places.map((i) => checked.path[i]));
  return { ...KITCHEN, tiles: KITCHEN.tiles.map((t) => (gone.has(t) ? { ...t, skip: true } : t)) };
};
const CUT = without([2]);
const LAYERS = String(writeLayers(CUT, "laps"));
const entry = (track = KITCHEN) => ({
  name: "Sticky Toast",
  mode: /** @type {const} */ ("laps"),
  track,
});
const skipped = (/** @type {import("../../src/game/track.js").Track} */ track) =>
  track.tiles.filter((t) => t.skip).length;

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
  const ghosts = createGhosts(() => store);
  /** A best time and ghost under the code, and the mark that the server has it. */
  const timed = () => {
    bests.finish(bestKey(CODE, "laps", 3), 500);
    ghosts.finish(ghostKey(CODE, "laps", 3), 500, new Int16Array(1004));
    store.setItem(`tabletop-racers:synced:${CODE}:laps:3`, "500");
  };
  const runs = () => [...store.items.keys()].filter((k) => /:(best|ghost|synced):/.test(k)).length;
  return { store, published, tracks, bests, ghosts, timed, runs };
};
const only = (/** @type {ReturnType<ReturnType<typeof phone>["tracks"]["list"]>} */ list) =>
  list.tracks[0];

test("kept: a saved track's removed waypoints are there after a reload", () => {
  const { store, tracks } = phone();
  assert.ok(tracks.save(entry(CUT)).ok);
  assert.equal(skipped(only(tracks.list()).track), 1);
  assert.match(
    String(store.getItem("tabletop-racers:track:t1")),
    new RegExp(`"layers":"${LAYERS}"`),
  );
  // A rename and a link keep them.
  tracks.adopt(CODE, "Gooey Toast", "t1");
  tracks.unlink("t1");
  assert.equal(skipped(only(tracks.list()).track), 1);
});

test("kept: an unfinished track keeps skip on its tiles; bad or newer layers read so", () => {
  const { store, tracks } = phone();
  const half = { ...CUT, tiles: CUT.tiles.slice(1) };
  assert.ok(tracks.save(entry(half)).ok);
  assert.equal(skipped(only(tracks.list()).track), skipped(half));
  assert.ok(tracks.save({ ...entry(CUT), id: "t1" }).ok);
  const key = "tabletop-racers:track:t1";
  const text = String(store.getItem(key));
  store.setItem(key, text.replace(LAYERS, "W1A"));
  assert.equal(skipped(only(tracks.list()).track), 0);
  store.setItem(key, text.replace(LAYERS, "O1AB"));
  assert.equal(tracks.list().newer, 1);
});

test("cleared: a waypoint removed or added back clears the times and ghost", () => {
  const { tracks, timed, runs } = phone();
  tracks.save(entry());
  timed();
  assert.equal(tracks.timesLayers(CODE), "");
  const removed = tracks.save({ ...entry(CUT), id: "t1" });
  assert.ok(removed.ok && removed.cleared);
  assert.equal(runs(), 0);
  assert.equal(tracks.timesLayers(CODE), null);
  assert.deepEqual(tracks.waypoints(CODE), { layers: LAYERS, server: false, cleared: true });
  timed();
  assert.equal(tracks.timesLayers(CODE), LAYERS);
  const back = tracks.save({ ...entry(), id: "t1" });
  assert.ok(back.ok && back.cleared);
  assert.equal(runs(), 0);
});

test("the same waypoints clear nothing", () => {
  const { tracks, timed, runs } = phone();
  tracks.save(entry(CUT));
  timed();
  const again = tracks.save({ ...entry(CUT), id: "t1" });
  assert.ok(again.ok && !again.cleared);
  assert.equal(runs(), 3);
});

test("old layout: saving every waypoint over times set with a removal clears them", () => {
  const { tracks, timed, runs } = phone();
  timed();
  tracks.setTimesLayers(CODE, CUT, "laps");
  timed();
  assert.equal(tracks.timesLayers(CODE), LAYERS);
  const saved = tracks.save(entry());
  assert.ok(saved.ok && saved.cleared);
  assert.equal(runs(), 0);
});

test("deleted and added: the cleared mark stays", () => {
  const { tracks, timed } = phone();
  tracks.save(entry());
  timed();
  tracks.save({ ...entry(CUT), id: "t1" });
  timed();
  tracks.remove("t1");
  assert.deepEqual(tracks.waypoints(CODE), { layers: "", server: false, cleared: true });
  tracks.save(entry(CUT));
  assert.equal(tracks.waypoints(CODE).cleared, true);
});

test("publishing drops the cleared mark, and a published track is never marked", () => {
  const { tracks, published, timed } = phone();
  tracks.save(entry());
  timed();
  tracks.save({ ...entry(CUT), id: "t1" });
  published.markPublished(CODE);
  assert.equal(tracks.waypoints(CODE).cleared, false);
  timed();
  tracks.save({ ...entry(), id: "t1" });
  assert.equal(tracks.waypoints(CODE).cleared, false);
});

test("a finish with other waypoints than the times kept clears them first", () => {
  const { tracks, timed, runs } = phone();
  timed();
  assert.equal(tracks.setTimesLayers(CODE, CUT, "laps"), true);
  assert.equal(runs(), 0);
  assert.equal(tracks.waypoints(CODE).layers, LAYERS);
  timed();
  assert.equal(tracks.setTimesLayers(CODE, CUT, "laps"), false);
  assert.equal(runs(), 3);
});

test("a link holds the waypoints after a dot, and reads back onto the track", () => {
  const link = makeLink("http://x", CODE, LAYERS);
  assert.equal(link, `http://x/#t=${CODE}.${LAYERS}`);
  assert.equal(makeLink("http://x", CODE, ""), `http://x/#t=${CODE}`);
  const read = readLink(`#t=${CODE}.${LAYERS}`);
  assert.ok(read?.ok);
  assert.deepEqual([read.code, read.layers, skipped(read.track)], [CODE, LAYERS, 1]);
  assert.equal(
    readLink(`#t=${CODE}`)?.ok && skipped(/** @type {any} */ (readLink(`#t=${CODE}`)).track),
    0,
  );
  for (const bad of [`#t=${CODE}.`, `#t=${CODE}.W1A`, `#t=${CODE}.W1S.`, `#t=.W1S`]) {
    assert.deepEqual(readLink(bad), { ok: false, reason: "bad" }, bad);
  }
  assert.deepEqual(readLink(`#t=${CODE}.O1AB`), { ok: false, reason: "newer" });
});

test("a new name, a move and an old name keep the waypoints and what is kept beside the times", () => {
  const { store, tracks, timed } = phone();
  tracks.save(entry(CUT));
  timed();
  const mark = tracks.waypoints(CODE);
  tracks.claimName("Sticky Toast", undefined);
  assert.equal(skipped(only(tracks.list()).track), 1);
  const key = "tabletop-racers:track:t1";
  const data = JSON.parse(String(store.getItem(key)));
  store.setItem(key, JSON.stringify({ ...data, name: "My own words" }));
  assert.equal(tracks.renameOld(() => 0).length, 1);
  tracks.move();
  assert.equal(skipped(only(tracks.list()).track), 1);
  assert.deepEqual(tracks.waypoints(CODE), mark);
  assert.equal(tracks.timesLayers(CODE), LAYERS);
});
