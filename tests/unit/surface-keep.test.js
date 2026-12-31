// Spec 27-05: a surfaced track is kept, timed and shared by its id.
import { withGates } from "../../src/game/gates.js";
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { trackId, writeLayers } from "../../src/game/layers.js";
import { makeLink, readLink } from "../../src/game/link.js";
import { publishActions } from "../../src/game/publishing.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../old-tracks.js";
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
    { builtIns: TRACKS },
  );

const path = () => {
  const check = checkTrack(SHORT_LOOP, "laps");
  assert.ok(check.ok);
  return check.path;
};
const boost = (/** @type {Track} */ track = SHORT_LOOP) => {
  const at = path()[2];
  return {
    ...track,
    tiles: track.tiles.map((t) =>
      t.x === at.x && t.y === at.y ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
};
const PLAIN = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
const BOOST = /** @type {string} */ (trackId(boost(), "laps"));
const save = (/** @type {ReturnType<typeof memory>} */ store, name = "Sticky Toast") =>
  tab(store).save({ name, mode: "laps", track: boost() });

test("own times: the boost-pad version of a built-in saves, and starts with no best", () => {
  const store = memory();
  createBests(() => store).finish(bestKey(PLAIN, "laps", 3), 900);
  const result = save(store);
  assert.ok(result.ok && result.code === BOOST);
  assert.equal(createBests(() => store).get(bestKey(BOOST, "laps", 3)), null);
  assert.equal(createBests(() => store).get(bestKey(PLAIN, "laps", 3)), 900);
});

test("the entry holds the plain code and W1.S1, as version 5, and reads back as the id", () => {
  const store = memory();
  const result = save(store);
  assert.ok(result.ok);
  const entry = JSON.parse(store.items.get(`tabletop-racers:track:${result.id}`) ?? "");
  assert.deepEqual(
    [entry.version, entry.code, entry.layers],
    [SURFACE_FORMAT, PLAIN, writeLayers(boost(), "laps")],
  );
  assert.equal(SURFACE_FORMAT, 5);
  const [kept] = tab(store).list().tracks;
  assert.equal(kept.code, BOOST);
  assert.equal(trackId(kept.track, "laps"), BOOST);
});

test("plain and boost copies of one layout are two tracks that survive a reload", () => {
  const store = memory();
  const other = { ...boost(), tiles: boost().tiles.map((t) => ({ ...t, item: undefined })) };
  assert.ok(save(store).ok);
  // The plain layout is a built-in one, so compare a second surfaced copy.
  assert.deepEqual(tab(store).existing(undefined, "laps", boost()), {
    name: "Sticky Toast",
    code: BOOST,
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
  store.setItem(key, JSON.stringify({ ...entry, pub: BOOST }));
  const tracks = tab(store);
  tracks.save({ id: result.id, name: "Sticky Toast", mode: "laps", track: boost() });
  assert.equal(tracks.list().tracks[0].pub, BOOST);
  const [a] = path().slice(3);
  const second = {
    ...boost(),
    tiles: boost().tiles.map((t) =>
      t.x === a.x && t.y === a.y ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
  tracks.save({ id: result.id, name: "Sticky Toast", mode: "laps", track: second });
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
  const [kept] = load("W1-.S1AI").tracks;
  assert.equal(kept.code, BOOST);
});

test("gate records hold G1 alone, and a server's set keeps the items", () => {
  const store = memory();
  const check = checkTrack(boost(), "laps");
  assert.ok(check.ok);
  const cut = withGates(boost(), check, [8]);
  const tracks = tab(store);
  const result = tracks.save({ name: "Sticky Toast", mode: "laps", track: cut });
  assert.ok(result.ok);
  assert.ok(!tracks.waypoints(BOOST).layers.includes("S1"));
  const server = tracks.waypoints(BOOST).layers;
  assert.match(server, /^G1[^.]+$/);
  tracks.published(BOOST, server);
  assert.equal(tracks.list().tracks[0].code, BOOST);
  assert.equal(tracks.layersOf(BOOST), writeLayers(cut, "laps"));
  // A code nobody saved and never timed keeps nothing, as for a plain one.
  const other = tab(memory());
  other.published(BOOST, server);
  assert.equal(other.layersOf(BOOST), null);
});

test("link: the plain code and the layers; opened, it has its items", () => {
  const link = makeLink("https://x", PLAIN, writeLayers(boost(), "laps") ?? "");
  const read = readLink(new URL(link).hash);
  assert.ok(read?.ok);
  assert.equal(trackId(read.track, read.mode), BOOST);
});

test("ids are track codes to the account, and are published as their own track", () => {
  assert.ok(isTrackCode(PLAIN) && isTrackCode(BOOST));
  assert.ok(!isTrackCode(`${PLAIN}.W1AB`) && !isTrackCode(`${PLAIN}.`));
  const shared = {
    pub: null,
    code: BOOST,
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
