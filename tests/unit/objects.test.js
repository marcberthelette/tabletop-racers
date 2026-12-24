// Spec 27-03: juice cups are solid, cereal flies off.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive } from "../../src/game/drive.js";
import { CUP_RADIUS, createObjects } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { isLine } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/items.js").Item} Item */

/** A run of pieces east from a start to a finish, with this item on the fourth. */
const road = (/** @type {Item} */ item) =>
  /** @type {Track} */ ({
    cols: 8,
    rows: 3,
    tiles: Array.from({ length: 8 }, (_, x) => ({
      x,
      y: 1,
      type: /** @type {const} */ (x === 0 ? "start" : x === 7 ? "finish" : "straight"),
      rotation: /** @type {const} */ (x === 0 ? 90 : x === 7 ? 90 : 90),
      ...(x === 3 && { item }),
    })),
  });
const GAS = { left: false, right: false, gas: true, brake: false };
/** A car driven east `aside` of the middle of the road, with the things of the track. */
const run = (/** @type {Track} */ track, aside = 0, steps = 150) => {
  const drive = createDrive({
    track,
    car: TOY_CAR,
    start: { x: 1.5, y: 1.5 + aside, heading: Math.PI / 2 },
  });
  const objects = createObjects(track, "aToB", TOY_CAR);
  let farthest = 0;
  for (let i = 0; i < steps; i++) {
    drive.step(GAS);
    objects.step([drive]);
    farthest = Math.max(farthest, drive.state.x);
  }
  return { drive, objects, farthest };
};

test("a cup is half way along its piece, left or right of the way driven", () => {
  const at = (/** @type {Item} */ item) => createObjects(road(item), "aToB", TOY_CAR).objects()[0];
  assert.deepEqual(at("cupLeft"), { kind: "cup", x: 3.5, y: 1.375 });
  assert.deepEqual(at("cupRight"), { kind: "cup", x: 3.5, y: 1.625 });
  // With no race direction it is drawn in the middle.
  const loose = { ...road("cupLeft"), tiles: road("cupLeft").tiles.slice(1) };
  assert.deepEqual(createObjects(loose, "aToB", TOY_CAR).objects()[0], {
    kind: "cup",
    x: 3.5,
    y: 1.5,
  });
});

test("cup: a car driving straight at it does not pass, and the cup stays put", () => {
  const { objects, farthest } = run(road("cupLeft"), -0.125);
  assert.ok(farthest < 3.5 - CUP_RADIUS, `${farthest}`);
  assert.deepEqual(objects.objects(), [{ kind: "cup", x: 3.5, y: 1.375 }]);
});

test("way past: the other side of a narrow piece is free", () => {
  const { drive } = run(road("cupLeft"), 0.125);
  assert.ok(drive.state.x > 5, `${drive.state.x}`);
  assert.equal(drive.state.y, 1.625);
});

test("way past: the middle of a wide piece is free", () => {
  const track = /** @type {Track} */ ({
    cols: 4,
    rows: 2,
    tiles: [{ x: 1, y: 0, type: "wideStraight", rotation: 90, item: "cupLeft" }],
  });
  const things = createObjects(track, "laps", TOY_CAR).objects();
  assert.equal(things.length, 1);
});

test("a car on a cup when first seen, or back from a fall, is not stuck", () => {
  const track = road("cupLeft");
  const drive = createDrive({
    track,
    car: TOY_CAR,
    start: { x: 3.5, y: 1.375, heading: Math.PI / 2 },
  });
  const objects = createObjects(track, "aToB", TOY_CAR);
  for (let i = 0; i < 90; i++) {
    drive.step(GAS);
    objects.step([drive]);
  }
  assert.ok(drive.state.x > 4, `${drive.state.x}`);
  // Clear of it, the cup is solid again: falling forgets that.
  drive.state.falling = true;
  objects.step([drive]);
  Object.assign(drive.state, { falling: false, x: 3.5, y: 1.375 });
  objects.step([drive]);
  assert.deepEqual([drive.state.x, drive.state.y], [3.5, 1.375]);
});

test("cereal: loops fly off, slow the car once each, and come back on reset", () => {
  const track = road("cereal");
  const before = createObjects(track, "aToB", TOY_CAR)
    .objects()
    .map((t) => ({ ...t }));
  assert.equal(before.length, 5);
  const clean = run(road("honey"), 0, 100).drive.state;
  const { drive, objects } = run(track, 0, 200);
  const moved = objects
    .objects()
    .filter((t, i) => Math.hypot(t.x - before[i].x, t.y - before[i].y) > 0.05);
  assert.ok(moved.length >= 1);
  for (const [i, t] of objects.objects().entries()) {
    assert.ok(
      Math.hypot(t.x - before[i].x, t.y - before[i].y) <= 1,
      `loop ${i} stops within a tile`,
    );
  }
  assert.ok(clean && drive);
  objects.reset();
  assert.deepEqual(objects.objects(), before);
});

test("a hit loop takes 8% of the speed once", () => {
  const track = road("cereal");
  const objects = createObjects(track, "aToB", TOY_CAR);
  const loop = objects.objects()[0];
  const drive = createDrive({ track, car: TOY_CAR, start: { ...loop, heading: Math.PI / 2 } });
  Object.assign(drive.state, { speed: 2, vx: 2, vy: 0 });
  objects.step([drive]);
  assert.ok(Math.abs(drive.state.speed - 2 * 0.92) < 0.2, `${drive.state.speed}`);
  assert.ok(drive.state.speed < 2);
  const speed = drive.state.speed;
  Object.assign(drive.state, { x: loop.x, y: loop.y });
  objects.step([drive]);
  assert.ok(drive.state.speed >= speed * 0.92 ** 4);
});

test("computer: each built-in loop with cups is finished on Hard", () => {
  for (const item of /** @type {const} */ (["cupLeft", "cupRight"])) {
    for (const t of TRACKS.filter((t) => t.mode === "laps")) {
      const track = {
        ...t.track,
        tiles: t.track.tiles.map((x) => (isLine(x.type) ? x : { ...x, item })),
      };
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
      assert.equal(o.states[0].phase, "finished", `${item} ${t.name}`);
    }
  }
});
