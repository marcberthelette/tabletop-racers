// Spec 20-03: a saved track follows its published name, keeps its link (`pub`) to the published
// layout, and two saved tracks never share a name.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, remove } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { mulberry32 } from "../../src/game/rng.js";
import { createOwners, createPublished, createTracks } from "../../src/storage.js";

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
/** @param {ReturnType<typeof memory>} store */
const tab = (store) => {
  const published = createPublished(() => store);
  return createTracks(
    () => store,
    () => `t${String(++counter).padStart(6, "0")}`,
    { isPublished: published.published, random: mulberry32(5) },
  );
};
const [A, B, C] = [1, 2, 3].map((seed) => generateLap(seed, emptyTrack(), { road: "skinny" }));
const code = (/** @type {ReturnType<typeof generateLap>} */ t) => String(writeCode(t, "laps"));
const half = remove(A, A.tiles[0].x, A.tiles[0].y);
/** @param {ReturnType<typeof tab>} tracks @param {string} name @param {typeof A} track */
const add = (tracks, name, track) => {
  const result = tracks.save({ name, mode: "laps", track });
  assert.ok(result.ok, JSON.stringify(result));
  return result.id;
};
/** @param {ReturnType<typeof tab>} tracks @param {string} id */
const one = (tracks, id) => {
  const found = tracks.list().tracks.find((t) => t.id === id);
  assert.ok(found);
  return found;
};

test("the track with those tiles takes the published name and is linked to it", () => {
  const tracks = tab(memory());
  const id = add(tracks, "Soggy Waffle", A);
  assert.deepEqual(tracks.adopt(code(A), "Sticky Toast"), { changed: true, renamed: null });
  assert.deepEqual([one(tracks, id).name, one(tracks, id).pub], ["Sticky Toast", code(A)]);
  assert.deepEqual(tracks.adopt(code(A), "Sticky Toast"), { changed: false, renamed: null });
});

test("a name the game does not read, or a track not saved, changes nothing", () => {
  const tracks = tab(memory());
  const id = add(tracks, "Soggy Waffle", A);
  assert.deepEqual(tracks.adopt(code(A), "Nope"), { changed: false, renamed: null });
  assert.deepEqual(tracks.adopt(code(B), "Hot Jam"), { changed: false, renamed: null });
  assert.deepEqual(tracks.adopt(code(A), "Hot Jam", "gone"), { changed: false, renamed: null });
  assert.equal(one(tracks, id).name, "Soggy Waffle");
  assert.equal(one(tracks, id).pub, undefined);
});

test("changed tiles keep the link, so a draft follows the name; dropPub and unlink cut it", () => {
  const store = memory();
  const tracks = tab(store);
  const id = add(tracks, "Soggy Waffle", A);
  tracks.adopt(code(A), "Sticky Toast");
  assert.ok(tracks.save({ id, name: "Sticky Toast", mode: "laps", track: half }).ok);
  assert.equal(one(tracks, id).pub, code(A));
  assert.equal(tracks.adopt(code(A), "Hot Jam").changed, true);
  assert.equal(one(tracks, id).name, "Hot Jam");
  createPublished(() => store).markPublished(code(B));
  assert.ok(tracks.save({ id, name: "Hot Jam", mode: "laps", track: B, dropPub: true }).ok);
  assert.equal(one(tracks, id).pub, undefined, "the old mark does not give it back");
  tracks.unlink(id);
  assert.equal(one(tracks, id).pub, undefined);
});

test("a track the phone had marked as published counts as linked, also once changed", () => {
  const store = memory();
  const tracks = tab(store);
  const id = add(tracks, "Soggy Waffle", A);
  createPublished(() => store).markPublished(code(A));
  assert.equal(one(tracks, id).pub, code(A));
  assert.ok(tracks.save({ id, name: "Soggy Waffle", mode: "laps", track: B }).ok);
  assert.equal(one(tracks, id).pub, code(A));
});

test("another saved track holding the name gets a random free one", () => {
  const tracks = tab(memory());
  const holder = add(tracks, "Sticky Toast", B);
  const id = add(tracks, "Soggy Waffle", A);
  const result = tracks.adopt(code(A), "Sticky Toast");
  assert.equal(result.changed, true);
  assert.equal(result.renamed?.old, "Sticky Toast");
  assert.equal(one(tracks, holder).name, result.renamed?.name);
  assert.equal(one(tracks, id).name, "Sticky Toast");
});

test("a published copy that holds the name keeps it, and the other keeps its own", () => {
  const tracks = tab(memory());
  const first = add(tracks, "Soggy Waffle", A);
  tracks.adopt(code(A), "Sticky Toast");
  const second = add(tracks, "Hot Jam", B);
  assert.deepEqual(tracks.adopt(code(B), "Sticky Toast"), { changed: true, renamed: null });
  assert.equal(one(tracks, first).name, "Sticky Toast");
  assert.deepEqual([one(tracks, second).name, one(tracks, second).pub], ["Hot Jam", code(B)]);
});

test("a sighting never moves a link; only the id form does", () => {
  const tracks = tab(memory());
  const id = add(tracks, "Soggy Waffle", A);
  tracks.adopt(code(A), "Sticky Toast");
  assert.ok(tracks.save({ id, name: "Sticky Toast", mode: "laps", track: B }).ok);
  assert.deepEqual(tracks.adopt(code(B), "Hot Jam"), { changed: false, renamed: null });
  assert.equal(one(tracks, id).pub, code(A));
  assert.equal(tracks.adopt(code(B), "Hot Jam", id).changed, true);
  assert.deepEqual([one(tracks, id).name, one(tracks, id).pub], ["Hot Jam", code(B)]);
});

test("a copy saved as new is not linked, and the load rename leaves linked names alone", () => {
  const store = memory();
  const tracks = tab(store);
  const id = add(tracks, "Soggy Waffle", A);
  tracks.adopt(code(A), "Sticky Toast");
  const copy = add(tracks, "Hot Jam", B);
  assert.equal(one(tracks, copy).pub, undefined);
  const lists = { prefixes: ["Hot"], nouns: ["Jam", "Mug"], postfixes: [] };
  assert.deepEqual(tracks.renameOld(mulberry32(1), lists), []);
  assert.equal(one(tracks, id).name, "Sticky Toast");
  assert.ok(tracks.save({ id, name: "Sticky Toast", mode: "laps", track: C }).ok);
});

test("a track from the server is saved with its name and link, and moves to a newer code", () => {
  const tracks = tab(memory());
  add(tracks, "Sticky Toast", B);
  const got = tracks.download(code(A), "Sticky Toast");
  assert.ok(got.ok);
  assert.equal(got.renamed?.old, "Sticky Toast");
  assert.deepEqual(
    [one(tracks, got.id).name, one(tracks, got.id).pub, one(tracks, got.id).code],
    ["Sticky Toast", code(A), code(A)],
  );
  const again = tracks.download(code(A), "Sticky Toast");
  assert.equal(again.ok && again.id, got.id, "never twice");
  assert.equal(tracks.update(got.id, code(C)).ok, true);
  assert.deepEqual([one(tracks, got.id).code, one(tracks, got.id).pub], [code(C), code(C)]);
});

test("owners are kept per published code and player", () => {
  const store = memory();
  const owners = createOwners(() => store);
  assert.equal(owners.get(code(A), "p1"), null);
  owners.set(code(A), "p1", { yours: true });
  owners.set(code(A), "p2", { yours: false });
  assert.deepEqual(owners.get(code(A), "p1"), { yours: true });
  assert.deepEqual(owners.get(code(A), "p2"), { yours: false });
});
