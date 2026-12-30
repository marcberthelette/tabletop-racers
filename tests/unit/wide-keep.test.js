// Spec 22-04: a saved track with wide pieces, its picture and the table's props.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { footprint } from "../../src/game/pieces.js";
import { placeProps } from "../../src/game/props.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { WIDE_LAP } from "../wide.js";
import { loadTestArt } from "../art.js";

await loadTestArt("worlds/breakfast");

const TRACK = { ...WIDE_LAP, cols: 12 };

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
const tab = (/** @type {ReturnType<typeof memory>} */ store) =>
  createTracks(
    () => store,
    () => "t1",
  );
const entry = (/** @type {ReturnType<typeof memory>} */ store) =>
  JSON.parse([...store.items.entries()].find(([k]) => k.includes(":track:"))?.[1] ?? "null");

test("a wide track is saved as version 3, reads back and is not rewritten by a load", () => {
  const store = memory();
  const saved = tab(store).save({ name: "Sticky Toast", mode: "laps", track: TRACK, from: "link" });
  assert.ok(saved.ok, JSON.stringify(saved));
  assert.equal(entry(store).version, 3);
  const before = JSON.stringify(entry(store));
  tab(store).move();
  assert.equal(JSON.stringify(entry(store)), before);
  const { tracks, newer } = tab(store).list();
  assert.equal(newer, 0);
  assert.ok(sameTiles(tracks[0].track, TRACK));
  assert.equal(tracks[0].from, "link");
});

test("an unfinished wide track is version 3 too, and one of old pieces stays version 2", () => {
  const store = memory();
  const half = { ...TRACK, tiles: TRACK.tiles.slice(1) };
  assert.ok(tab(store).save({ name: "Sticky Toast", mode: "laps", track: half }).ok);
  assert.equal(entry(store).version, 3);
  assert.ok(sameTiles(tab(store).list().tracks[0].track, half));
  const old = memory();
  const straight = {
    cols: 12,
    rows: 8,
    tiles: [
      { x: 0, y: 0, type: /** @type {const} */ ("straight"), rotation: /** @type {const} */ (0) },
    ],
  };
  assert.ok(tab(old).save({ name: "Sticky Toast", mode: "laps", track: straight }).ok);
  assert.equal(entry(old).version, 2);
});

test("a version 11 entry is kept, reported as newer and never deleted", () => {
  const store = memory();
  const key = "tabletop-racers:track:n1";
  store.setItem(key, JSON.stringify({ version: 11, name: "Sticky Toast", mode: "laps" }));
  const tracks = tab(store);
  assert.equal(tracks.list().newer, 1);
  assert.equal(tracks.remove("n1"), false);
  tracks.removeBroken();
  assert.ok(store.getItem(key));
});

test("no prop lies on any cell of a wide piece", () => {
  const taken = new Set(TRACK.tiles.flatMap(footprint).map((c) => `${c.x},${c.y}`));
  for (const prop of placeProps(TRACK, BREAKFAST)) {
    assert.ok(!taken.has(`${Math.floor(prop.x)},${Math.floor(prop.y)}`), JSON.stringify(prop));
  }
});

test("pictures: a piece is drawn in a box of its size, a track cropped to all its cells", () => {
  assert.match(tileSvg("wideStraight", BREAKFAST), /viewBox="0 0 2 1"/);
  assert.match(tileSvg("outerTurn", BREAKFAST), /viewBox="0 0 2 2"/);
  assert.notEqual(tileSvg("outerTurn", BREAKFAST, true), tileSvg("outerTurn", BREAKFAST));
  assert.match(trackSvg(TRACK, BREAKFAST), /viewBox="0 0 8 8"/);
});
