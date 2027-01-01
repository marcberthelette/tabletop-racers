// Spec 39-06: a cereal box lying flat stops a car, and the cereal spilled from it is pushed.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { readTrackId, surfacesOf, trackId } from "../../src/game/layers.js";
import { createObjects } from "../../src/game/objects.js";
import { spotBar } from "../../src/game/placing.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { TRACKS } from "../old-tracks.js";
import { FLAT_BOXES } from "../objects.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/spots.js").SpotName} SpotName */

/** A 12 by 12 table with nothing on it but a flat box in the middle. */
const alone = (/** @type {SpotName} */ type, x = 6, y = 6) =>
  /** @type {Track} */ ({ cols: 12, rows: 12, tiles: [], spots: [{ type, x, y }] });
const loopsOf = (/** @type {Track} */ track) =>
  createObjects(track, "laps", TOY_CAR)
    .objects()
    .filter((t) => t.kind === "cereal");

test("the four types are appended, so no index moves", () => {
  assert.deepEqual(
    SPOT_TYPES.slice(19).map((t) => [t.type, t.kind, t.box]),
    [
      ["flatbox-up", "flatbox", [1.45, 2]],
      ["flatbox-right", "flatbox", [2, 1.45]],
      ["flatbox-down", "flatbox", [1.45, 2]],
      ["flatbox-left", "flatbox", [2, 1.45]],
    ],
  );
});

test("turned: ten loops lie beyond the open end of each", () => {
  /** How far past the box's open end a loop lies, and how far to its side. */
  const out = {
    "flatbox-up": (/** @type {number} */ x, /** @type {number} */ y) => [5 - y, x - 6],
    "flatbox-right": (/** @type {number} */ x, /** @type {number} */ y) => [x - 7, y - 6],
    "flatbox-down": (/** @type {number} */ x, /** @type {number} */ y) => [y - 7, x - 6],
    "flatbox-left": (/** @type {number} */ x, /** @type {number} */ y) => [5 - x, y - 6],
  };
  for (const type of FLAT_BOXES) {
    const loops = loopsOf(alone(type));
    assert.equal(loops.length, 10, type);
    for (const { x, y } of loops) {
      const [past, aside] = out[type](x, y);
      assert.ok(past > 0 && past < 0.8 && Math.abs(aside) < 0.6, `${type} ${x},${y}`);
    }
  }
});

test("spill: a car through the loops pushes them and slows, and a restart puts them back", () => {
  const objects = createObjects(alone("flatbox-up"), "laps", TOY_CAR);
  const before = objects.objects().map((t) => ({ ...t }));
  // Driven east across the spill, above the box.
  const state = { x: 4.5, y: 4.65, heading: Math.PI / 2, speed: 1, vx: 1, vy: 0, falling: false };
  let slowed = 0;
  const car = {
    state: /** @type {any} */ (state),
    push: (/** @type {any} */ by) => void (slowed += by.dvx < 0 ? 1 : 0),
  };
  for (let i = 0; i < 180; i++) {
    objects.step([car]);
    state.x += 1 / 60;
  }
  assert.ok(slowed > 0);
  assert.notDeepEqual(objects.objects(), before);
  objects.reset();
  assert.deepEqual(objects.objects(), before);
});

test("refused: the road, and a start piece under the box or its spill", () => {
  const tiles = Array.from({ length: 8 }, (_, x) => ({
    x,
    y: 6,
    type: /** @type {const} */ (x === 0 ? "start" : "straight"),
    rotation: /** @type {const} */ (90),
  }));
  const track = { cols: 12, rows: 12, tiles };
  const bar = (/** @type {SpotName} */ type, /** @type {number} */ x, /** @type {number} */ y) =>
    spotBar(track, "laps", { type, x, y });
  assert.equal(bar("flatbox-up", 4, 6.5), "road");
  assert.equal(bar("flatbox-up", 4, 4.5), null);
  // The spill may lie on the road.
  assert.equal(bar("flatbox-down", 4, 5), null);
  assert.equal(bar("flatbox-up", 0.5, 5.5), "line");
  // The box is clear of the start piece, its spill is not.
  assert.equal(bar("flatbox-down", 0.5, 5), "line");
});

test("a loop off the table or on a start piece is left out", () => {
  assert.equal(loopsOf(alone("flatbox-up", 6, 1)).length, 0);
  const onLine = alone("flatbox-down", 0.5, 5);
  onLine.tiles = [{ x: 0, y: 6, type: "start", rotation: 90 }];
  assert.ok(loopsOf(onLine).length < 10);
});

test("format: a track with each type reads back the same, under the same id", () => {
  const loop = TRACKS[1].track;
  for (const type of FLAT_BOXES) {
    const track = { ...loop, spots: [{ type, x: 2, y: 2 }] };
    const id = /** @type {string} */ (trackId(track, "laps"));
    const read = readTrackId(id);
    assert.ok(read.ok, type);
    assert.deepEqual(
      read.track.spots?.map((s) => s.type),
      [type],
    );
    assert.equal(trackId(read.track, read.mode), id);
    assert.notEqual(surfacesOf(id), "");
  }
});
