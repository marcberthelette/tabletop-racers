import assert from "node:assert/strict";
import test from "node:test";
import { view } from "../../src/game/camera.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { OFF_ROAD, createDrive, offTable, onRoad, startPose } from "../../src/game/drive.js";
import { mulberry32 } from "../../src/game/rng.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

const EAST = Math.PI / 2;
const NONE = { left: false, right: false, gas: false, brake: false };
const GAS = { ...NONE, gas: true };
const top = TOY_CAR.topSpeed;

/** A 12 by 1 straight road running east to west. @type {Track} */
const STRAIGHT = {
  cols: 12,
  rows: 1,
  tiles: Array.from({ length: 12 }, (_, x) => ({ x, y: 0, type: "straight", rotation: 90 })),
};
/** The whole 12 by 8 grid with no road at all. @type {Track} */
const EMPTY = { cols: 12, rows: 8, tiles: [] };

/** @param {Track} track @param {{ x: number, y: number, heading: number }} start */
const drive = (track, start) => createDrive({ track, car: TOY_CAR, start });
/** @param {ReturnType<typeof drive>} d @param {object} input @param {number} steps */
const hold = (d, input, steps, each = () => {}) => {
  for (let i = 0; i < steps; i++) {
    d.step(/** @type {any} */ (input));
    each();
  }
};

test("the built-in track is a valid lap track, and the car starts on its start tile facing the race", () => {
  assert.equal(checkTrack(SHORT_LOOP, "laps").ok, true);
  const start = startPose(SHORT_LOOP, "laps");
  const tile = SHORT_LOOP.tiles.find((t) => t.type === "startFinish");
  assert.deepEqual(
    { x: start.x, y: start.y },
    { x: (tile?.x ?? 0) + 0.5, y: (tile?.y ?? 0) + 0.5 },
  );
  assert.ok(onRoad(SHORT_LOOP, start.x, start.y));
  const d = drive(SHORT_LOOP, start);
  assert.equal(d.state.speed, 0);
  hold(d, GAS, 30);
  const path = /** @type {{ path: import("../../src/game/track.js").Tile[] }} */ (
    checkTrack(SHORT_LOOP, "laps")
  ).path;
  const towards = { x: path[1].x + 0.5 - start.x, y: path[1].y + 0.5 - start.y };
  assert.ok((d.state.x - start.x) * towards.x + (d.state.y - start.y) * towards.y > 0);
});

test("top speed: held gas reaches top speed and never passes it", () => {
  const d = drive(STRAIGHT, { x: 0.5, y: 0.5, heading: EAST });
  let fastest = 0;
  hold(d, GAS, 600, () => {
    fastest = Math.max(fastest, d.state.speed);
    assert.ok(d.state.speed <= top);
    assert.ok(Math.hypot(d.state.vx, d.state.vy) <= top + 1e-9);
  });
  assert.equal(fastest, top);
});

test("coast: let go at top speed, the car slows to a stop without reversing", () => {
  const d = drive(STRAIGHT, { x: 0.5, y: 0.5, heading: EAST });
  hold(d, GAS, 90);
  assert.equal(d.state.speed, top);
  let last = d.state.speed;
  hold(d, NONE, 300, () => {
    assert.ok(d.state.speed <= last && d.state.speed >= 0);
    last = d.state.speed;
  });
  assert.equal(d.state.speed, 0);
  const x = d.state.x;
  hold(d, NONE, 60);
  assert.equal(d.state.x, x);
});

test("no turn at rest: holding left or right does not change the heading", () => {
  const d = drive(STRAIGHT, { x: 5.5, y: 0.5, heading: EAST });
  hold(d, { ...NONE, left: true }, 60);
  hold(d, { ...NONE, right: true }, 60);
  assert.equal(d.state.heading, EAST);
  assert.deepEqual({ x: d.state.x, y: d.state.y }, { x: 5.5, y: 0.5 });
});

test("steering: right turns clockwise and left anticlockwise while moving", () => {
  const right = drive(EMPTY, { x: 6, y: 4, heading: 0 });
  hold(right, { ...GAS, right: true }, 30);
  assert.ok(right.state.heading > 0);
  const left = drive(EMPTY, { x: 6, y: 4, heading: 0 });
  hold(left, { ...GAS, left: true }, 30);
  assert.ok(left.state.heading < 0);
});

test("reverse: brake held at rest moves backwards, no faster than a third of top speed", () => {
  const d = drive(STRAIGHT, { x: 6.5, y: 0.5, heading: EAST });
  hold(d, { ...NONE, brake: true }, 300, () => assert.ok(d.state.speed >= -top / 3));
  assert.ok(d.state.x < 6.5);
  assert.equal(d.state.speed, -top / 3);
});

test("brake slows a moving car before it reverses", () => {
  const d = drive(STRAIGHT, { x: 0.5, y: 0.5, heading: EAST });
  hold(d, GAS, 60);
  const before = d.state.speed;
  hold(d, { ...NONE, brake: true }, 5);
  assert.ok(d.state.speed < before && d.state.speed > 0);
});

test("off road: held gas keeps the speed at or under 40% of top speed", () => {
  const d = drive(EMPTY, { x: 2.5, y: 4.5, heading: EAST });
  hold(d, GAS, 120, () => {
    assert.ok(!onRoad(EMPTY, d.state.x, d.state.y));
    assert.ok(d.state.speed <= OFF_ROAD * top);
  });
  assert.equal(d.state.speed, OFF_ROAD * top);
});

test("leaving the road at speed slows the car down to the off-road limit", () => {
  const d = drive(STRAIGHT, { x: 0.5, y: 0.5, heading: EAST });
  hold(d, GAS, 90);
  d.state.y = 0.9;
  hold(d, GAS, 60);
  assert.ok(d.state.speed <= OFF_ROAD * top + 1e-9);
});

test("no wall: driving at the grid edge carries the car past it, off the table", () => {
  const d = drive(EMPTY, { x: 11.5, y: 4.5, heading: EAST });
  hold(d, GAS, 120);
  assert.ok(d.state.x > EMPTY.cols, `${d.state.x}`);
});

test("off the table means the car's middle is strictly outside the grid", () => {
  assert.equal(offTable(EMPTY, 12, 4), false);
  assert.equal(offTable(EMPTY, 0, 0), false);
  assert.equal(offTable(EMPTY, 12.001, 4), true);
  assert.equal(offTable(EMPTY, 3, -0.001), true);
  assert.equal(offTable(EMPTY, -0.001, 3), true);
  assert.equal(offTable(EMPTY, 3, 8.001), true);
});

test("replay: the same inputs twice end in exactly the same place", () => {
  const run = () => {
    const random = mulberry32(42);
    const d = drive(SHORT_LOOP, startPose(SHORT_LOOP, "laps"));
    for (let i = 0; i < 1200; i++) {
      d.step({
        left: random() < 0.2,
        right: random() < 0.3,
        gas: random() < 0.8,
        brake: random() < 0.1,
      });
    }
    return JSON.stringify(d.state);
  };
  assert.equal(run(), run());
});

test("the road is a lane down the middle of each tile, following curves", () => {
  // Straight running north-south in a 1 by 1 grid.
  const straight = { cols: 1, rows: 1, tiles: [{ x: 0, y: 0, type: "straight", rotation: 0 }] };
  assert.ok(onRoad(/** @type {Track} */ (straight), 0.5, 0.1));
  assert.ok(!onRoad(/** @type {Track} */ (straight), 0.1, 0.5));
  // A curve open to the south and east: the lane bends round the bottom-right corner.
  const curve = { cols: 1, rows: 1, tiles: [{ x: 0, y: 0, type: "curve", rotation: 0 }] };
  assert.ok(onRoad(/** @type {Track} */ (curve), 0.5, 0.95));
  assert.ok(onRoad(/** @type {Track} */ (curve), 1 - 0.5 * Math.SQRT1_2, 1 - 0.5 * Math.SQRT1_2));
  assert.ok(!onRoad(/** @type {Track} */ (curve), 0.1, 0.1));
  // A start piece is a lane from the middle to its open edge.
  const start = { cols: 1, rows: 1, tiles: [{ x: 0, y: 0, type: "start", rotation: 0 }] };
  assert.ok(onRoad(/** @type {Track} */ (start), 0.5, 0.2));
  assert.ok(!onRoad(/** @type {Track} */ (start), 0.5, 0.9));
  // Off the grid is never road.
  assert.ok(!onRoad(/** @type {Track} */ (straight), 0.5, -0.5));
});

test("camera: about four tiles from top to bottom, centred on the car, the width follows the phone", () => {
  const narrow = view(800, 400, 3, 2);
  assert.equal(narrow.scale, 100);
  assert.deepEqual(
    { x: narrow.x + 3 * narrow.scale, y: narrow.y + 2 * narrow.scale },
    { x: 400, y: 200 },
  );
  const wide = view(900, 400, 3, 2);
  assert.equal(wide.scale, narrow.scale);
  assert.ok(wide.x > narrow.x);
});
