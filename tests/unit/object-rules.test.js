// Spec 39-01: the mug, bowl, plate and cereal box stop a car.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { readTrackId, trackId } from "../../src/game/layers.js";
import { createObjects } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { spotBar } from "../../src/game/placing.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { TRACKS } from "../old-tracks.js";
import { FLAT_BOXES, OBJECTS, partlyOnRoad } from "../objects.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/spots.js").SpotName} SpotName */

/** A run of pieces east from a start to a finish, the road's middle at y 3.5. */
const road = (/** @type {Partial<Track>} */ more = {}) =>
  /** @type {Track} */ ({
    cols: 8,
    rows: 6,
    tiles: Array.from({ length: 8 }, (_, x) => ({
      x,
      y: 3,
      type: /** @type {const} */ (x === 0 ? "start" : x === 7 ? "finish" : "straight"),
      rotation: /** @type {const} */ (90),
    })),
    ...more,
  });

const bar = (/** @type {SpotName} */ type, /** @type {number} */ x, /** @type {number} */ y) =>
  spotBar(road(), "aToB", { type, x, y });

test("the five types are appended, so no index moves", () => {
  assert.deepEqual(
    SPOT_TYPES.slice(13, 19).map((t) => [t.type, t.kind, t.circles?.[0][2] ?? t.box]),
    [
      ["cup", "cup", 0.55],
      ["mug", "mug", 0.3],
      ["bowl", "bowl", 0.55],
      ["plate", "plate", 0.95],
      ["box-across", "box", [1.45, 0.45]],
      ["box-down", "box", [0.45, 1.45]],
    ],
  );
});

test("format: a track with each new type reads back the same, under the same id", () => {
  const loop = TRACKS[1].track;
  for (const type of OBJECTS) {
    const track = { ...loop, spots: [{ type, x: 1, y: 1 }] };
    const id = /** @type {string} */ (trackId(track, "laps"));
    const read = readTrackId(id);
    assert.ok(read.ok, type);
    assert.deepEqual(
      read.track.spots?.map((s) => s.type),
      [type],
    );
    assert.equal(trackId(read.track, read.mode), id);
  }
});

// The nearest allowed distance from the middle of the road to the middle of each shape, on the half
// tile grid: the road's middle is at y 3.5, so a y of 3 is half a tile away.
test("road kept: a shape may pass the road's middle by 0.05 tile and no more", () => {
  assert.equal(bar("mug", 3, 3.5), "road");
  assert.equal(bar("mug", 3, 3), null);
  // 0.55 - 0.5 passes, rounding and all.
  assert.equal(bar("bowl", 3, 3), null);
  assert.equal(bar("plate", 3, 3), "road");
  assert.equal(bar("plate", 3, 2.5), null);
  assert.equal(bar("box-across", 3, 3), null);
  assert.equal(bar("box-across", 3, 3.5), "road");
  assert.equal(bar("box-down", 3, 3), "road");
  assert.equal(bar("box-down", 3, 2.5), null);
  assert.equal(bar("box-down", 3, 4.5), null);
});

test("no object's shape reaches a start or finish piece, and line wins over road", () => {
  for (const type of OBJECTS) {
    assert.equal(bar(type, 0.5, 3.5), "line", type);
    assert.equal(bar(type, 7.5, 3), "line", type);
  }
  assert.equal(bar("plate", 1.5, 2.5), "line");
  assert.equal(bar("plate", 2, 2.5), null);
  // Touching an edge does not reach it.
  assert.equal(bar("box-down", 1.5, 2.5), null);
  assert.equal(bar("cup", 1.5, 3), "line");
  assert.equal(bar("cup", 3.5, 3.5), "road");
  assert.equal(bar("cereal-s", 3.5, 3.5), null);
  assert.equal(bar("cereal-s", 0.5, 3.5), "line");
  assert.equal(bar("honey-l", 0.5, 3.5), null);
  assert.equal(bar("milk-l", 0.5, 3.5), null);
});

test("it answers on a track that cannot be raced yet, and on a side way and a cross", () => {
  const two = { cols: 8, rows: 6, tiles: road().tiles.slice(3, 5) };
  assert.equal(spotBar(two, "laps", { type: "mug", x: 3.5, y: 3.5 }), "road");
  const cross = {
    cols: 8,
    rows: 6,
    tiles: [
      { x: 3, y: 3, type: /** @type {const} */ ("cross"), rotation: /** @type {const} */ (0) },
    ],
  };
  for (const [x, y] of [
    [3.5, 3],
    [3, 3.5],
  ]) {
    assert.equal(spotBar(cross, "laps", { type: "mug", x, y }), "road");
  }
});

/** A car driven north into a solid thing until it is pushed, and where its nose was then. */
function bumped(/** @type {SpotName} */ type, /** @type {number} */ air = 0) {
  const track = { cols: 8, rows: 6, tiles: [], spots: [{ type, x: 4, y: 2 }] };
  const objects = createObjects(track, "laps", TOY_CAR);
  /** @type {number | null} */
  let nose = null;
  const state = {
    x: 4,
    y: 4,
    heading: 0,
    speed: 1,
    vx: 0,
    vy: -1,
    air,
    falling: false,
  };
  const car = {
    state: /** @type {any} */ (state),
    // A loop hit on the way pushes too, but moves no car.
    push: (/** @type {any} */ by) => {
      if (by.dx || by.dy) nose ??= state.y - TOY_CAR.length / 2;
    },
  };
  for (let i = 0; i < 180 && nose === null; i++) {
    objects.step([car]);
    state.y -= 1 / 60;
  }
  return nose;
}

test("solid: a car bounces off each object at the edge of its shape, and flies over it", () => {
  for (const [type, half] of /** @type {const} */ ([
    ["mug", 0.3],
    ["bowl", 0.55],
    ["plate", 0.95],
    ["box-across", 0.225],
    ["box-down", 0.725],
    ["flatbox-up", 1],
    ["flatbox-right", 0.725],
    ["flatbox-down", 1],
    ["flatbox-left", 0.725],
  ])) {
    const nose = /** @type {number} */ (bumped(type));
    assert.ok(Math.abs(nose - (2 + half)) < 0.02, `${type} ${nose}`);
    assert.equal(bumped(type, 0.5), null, type);
  }
});

test("an object is listed with its kind and type, and is solid even on a start piece", () => {
  const spots = [{ type: /** @type {const} */ ("box-down"), x: 0.5, y: 3.5 }];
  assert.deepEqual(createObjects(road({ spots }), "aToB", TOY_CAR).objects(), [
    { kind: "box", type: "box-down", x: 0.5, y: 3.5 },
  ]);
});

for (const type of [...OBJECTS, ...FLAT_BOXES]) {
  test(`computer: a ${type} partly on each built-in loop is passed on Hard`, () => {
    for (const t of TRACKS.filter((t) => t.mode === "laps")) {
      const spots = partlyOnRoad(t.track, type);
      assert.ok(spots.length > 0, `${type} fits beside ${t.name}`);
      for (const spot of spots) {
        const track = { ...t.track, spots: [spot] };
        const o = createOpponents({
          track,
          mode: "laps",
          laps: 1,
          car: TOY_CAR,
          count: 1,
          level: "hard",
        });
        const objects = createObjects(track, "laps", TOY_CAR);
        const cars = [{ state: o.states[0].car, push: (/** @type {any} */ by) => o.push(0, by) }];
        for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) {
          o.step();
          if (o.states[0].phase === "racing") objects.step(cars);
        }
        assert.equal(o.states[0].phase, "finished", `${t.name} ${spot.x},${spot.y}`);
      }
    }
  });
}
