// Spec 27-05: a surfaced track is kept, timed and shared by its id.
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { trackId, writeLayers } from "../../src/game/layers.js";
import { makeLink, readLink } from "../../src/game/link.js";
import { publishActions } from "../../src/game/publishing.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import {
  SURFACE_FORMAT,
  bestKey,
  createBests,
  createTracks,
  isTrackCode,
} from "../../src/storage.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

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
let counter = 0;
const tab = (/** @type {ReturnType<typeof memory>} */ store) =>
  createTracks(
    () => store,
    () => `s${++counter}`,
  );

const path = () => {
  const check = checkTrack(SHORT_LOOP, "laps");
  assert.ok(check.ok);
  return check.path;
};
const honey = (/** @type {Track} */ track = SHORT_LOOP) => {
  const at = path()[2];
  return {
    ...track,
    tiles: track.tiles.map((t) =>
      t.x === at.x && t.y === at.y ? { ...t, item: /** @type {const} */ ("honey") } : t,
    ),
  };
};
const PLAIN = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
const HONEY = /** @type {string} */ (trackId(honey(), "laps"));
const save = (/** @type {ReturnType<typeof memory>} */ store, name = "Sticky Toast") =>
  tab(store).save({ name, mode: "laps", track: honey() });

test("own times: the honey version of a built-in saves, and starts with no best", () => {
  const store = memory();
  createBests(() => store).finish(bestKey(PLAIN, "laps", 3), 900);
  const result = save(store);
  assert.ok(result.ok && result.code === HONEY);
  assert.equal(createBests(() => store).get(bestKey(HONEY, "laps", 3)), null);
  assert.equal(createBests(() => store).get(bestKey(PLAIN, "laps", 3)), 900);
});

test("the entry holds the plain code and W1.S1, as version 5, and reads back as the id", () => {
  const store = memory();
  const result = save(store);
  assert.ok(result.ok);
  const entry = JSON.parse(store.items.get(`tabletop-racers:track:${result.id}`) ?? "");
  assert.deepEqual(
    [entry.version, entry.code, entry.layers],
    [SURFACE_FORMAT, PLAIN, writeLayers(honey(), "laps")],
  );
  assert.equal(SURFACE_FORMAT, 5);
  const [kept] = tab(store).list().tracks;
  assert.equal(kept.code, HONEY);
  assert.equal(trackId(kept.track, "laps"), HONEY);
});

test("plain and honey copies of one layout are two tracks that survive a reload", () => {
  const store = memory();
  const other = { ...honey(), tiles: honey().tiles.map((t) => ({ ...t, item: undefined })) };
  assert.ok(save(store).ok);
  // The plain layout is a built-in one, so compare a second surfaced copy.
  assert.deepEqual(tab(store).existing(undefined, "laps", honey()), {
    name: "Sticky Toast",
    code: HONEY,
  });
  assert.equal(tab(store).existing(undefined, "laps", other)?.code, PLAIN);
  const again = tab(store);
  again.move();
  assert.equal(again.list().tracks.length, 1);
});

test("a save that changes surfaces drops the link to the published layout", () => {
  const store = memory();
  const result = save(store);
  assert.ok(result.ok);
  const key = `tabletop-racers:track:${result.id}`;
  const entry = JSON.parse(store.items.get(key) ?? "");
  store.setItem(key, JSON.stringify({ ...entry, pub: HONEY }));
  const tracks = tab(store);
  tracks.save({ id: result.id, name: "Sticky Toast", mode: "laps", track: honey() });
  assert.equal(tracks.list().tracks[0].pub, HONEY);
  const [a] = path().slice(3);
  const milk = {
    ...honey(),
    tiles: honey().tiles.map((t) =>
      t.x === a.x && t.y === a.y ? { ...t, item: /** @type {const} */ ("milk") } : t,
    ),
  };
  tracks.save({ id: result.id, name: "Sticky Toast", mode: "laps", track: milk });
  assert.equal(tracks.list().tracks[0].pub, undefined);
});

test("old game: a version 5 entry is never loaded as the plain track", () => {
  const store = memory();
  const result = save(store);
  assert.ok(result.ok);
  const key = `tabletop-racers:track:${result.id}`;
  const entry = JSON.parse(store.items.get(key) ?? "");
  const load = (/** @type {string} */ layers) => {
    store.setItem(key, JSON.stringify({ ...entry, layers }));
    return tab(store).list();
  };
  assert.deepEqual(load("S1BA").tracks, []);
  assert.equal(load("S1BA").broken.length, 1);
  assert.equal(load("S2AB").newer, 1);
  assert.equal(load("").tracks.length, 0);
  // Bad waypoints alone keep the items.
  const [kept] = load("W1-.S1AB").tracks;
  assert.equal(kept.code, HONEY);
});

test("waypoint records hold W1 alone, and a server's set keeps the items", () => {
  const store = memory();
  const at = path()[4];
  const cut = {
    ...honey(),
    tiles: honey().tiles.map((t) => (t.x === at.x && t.y === at.y ? { ...t, skip: true } : t)),
  };
  const tracks = tab(store);
  const result = tracks.save({ name: "Sticky Toast", mode: "laps", track: cut });
  assert.ok(result.ok);
  assert.ok(!tracks.waypoints(HONEY).layers.includes("S1"));
  const server = tracks.waypoints(HONEY).layers;
  assert.equal(server, "W1E");
  tracks.published(HONEY, server);
  assert.equal(tracks.list().tracks[0].code, HONEY);
  assert.equal(tracks.layersOf(HONEY), writeLayers(cut, "laps"));
  // A code nobody saved and never timed keeps nothing, as for a plain one.
  const other = tab(memory());
  other.published(HONEY, "W1E");
  assert.equal(other.layersOf(HONEY), null);
});

test("link: the plain code and the layers; opened, it has its items", () => {
  const link = makeLink("https://x", PLAIN, writeLayers(honey(), "laps") ?? "");
  const read = readLink(new URL(link).hash);
  assert.ok(read?.ok);
  assert.equal(trackId(read.track, read.mode), HONEY);
});

test("ids are track codes to the account, and are published as their own track", () => {
  assert.ok(isTrackCode(PLAIN) && isTrackCode(HONEY));
  assert.ok(!isTrackCode(`${PLAIN}.W1AB`) && !isTrackCode(`${PLAIN}.`));
  const shared = {
    pub: null,
    code: HONEY,
    yours: null,
    raceable: true,
    best: true,
    fromLink: false,
    published: false,
  };
  const first = { publish: "first", publishAs: false, rename: false };
  assert.deepEqual(publishActions(shared), first);
  // Other surfaces than the published ones are another track, never a version of it (spec 27-09).
  assert.deepEqual(publishActions({ ...shared, pub: PLAIN, yours: true }), first);
});
