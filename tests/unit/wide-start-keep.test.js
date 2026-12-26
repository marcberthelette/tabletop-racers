// Spec 25-04: a saved wide start track, its pictures, and what the game says on the lobby socket.
import assert from "node:assert/strict";
import test from "node:test";
import { sameTiles } from "../../src/game/builder.js";
import { footprint } from "../../src/game/pieces.js";
import { placeProps } from "../../src/game/props.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { tileSvg, trackSvg } from "../../src/render/tiles.js";
import { createTracks } from "../../src/storage.js";
import { wideStartLoop } from "../wide.js";

const TRACK = { ...wideStartLoop(0), cols: 12, rows: 8 };
const LINE = /<path d="M[\d.]+ [\d.]+L[\d.]+ [\d.]+" stroke="#[0-9a-f]{6}" stroke-width=".06"\/>/;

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
    () => "w1",
  );
const entry = (/** @type {ReturnType<typeof memory>} */ store) =>
  JSON.parse([...store.items.entries()].find(([k]) => k.includes(":track:"))?.[1] ?? "null");

test("a wide start track is saved as version 4 and reads back, finished or not", () => {
  for (const track of [TRACK, { ...TRACK, tiles: TRACK.tiles.filter((t) => t.x !== 3) }]) {
    const store = memory();
    assert.ok(tab(store).save({ name: "Sticky Toast", mode: "laps", track }).ok);
    assert.equal(entry(store).version, 4);
    const { tracks, newer } = tab(store).list();
    assert.equal(newer, 0);
    assert.ok(sameTiles(tracks[0].track, track));
  }
});

test("a version 10 entry is kept, reported as newer and never deleted", () => {
  const store = memory();
  const key = "tabletop-racers:track:n1";
  store.setItem(key, JSON.stringify({ version: 10, name: "Sticky Toast", mode: "laps" }));
  const tracks = tab(store);
  assert.equal(tracks.list().newer, 1);
  assert.equal(tracks.remove("n1"), false);
  tracks.removeBroken();
  assert.ok(store.getItem(key));
});

test("pictures draw the start line across the whole wide road, at every rotation", () => {
  assert.match(tileSvg("wideStartFinish", BREAKFAST), /M0\.25 0\.5L1\.75 0\.5/);
  assert.doesNotMatch(tileSvg("wideStraight", BREAKFAST), LINE);
  for (const run of /** @type {const} */ ([0, 90, 180, 270])) {
    assert.match(trackSvg(wideStartLoop(run), BREAKFAST), LINE, String(run));
  }
});

test("no prop lies on either cell of the wide start", () => {
  const start = TRACK.tiles.find((t) => t.type === "wideStartFinish");
  assert.ok(start);
  const cells = footprint(start);
  for (const prop of placeProps(TRACK, BREAKFAST)) {
    assert.ok(!cells.some((c) => c.x === Math.floor(prop.x) && c.y === Math.floor(prop.y)));
  }
});
