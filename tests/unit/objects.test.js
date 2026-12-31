// Spec 30-02: cups and cereal heaps wherever they lie, and the open table's cereal edges.
import { generateSpots } from "../../src/game/obstacles.js";
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive } from "../../src/game/drive.js";
import { CUP_RADIUS, createObjects, onLine } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { borders } from "../../src/game/pieces.js";
import { FALL_STEPS, createRace } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/spots.js").Spot} Spot */

/** @param {{ x: number, y: number }[]} side */
const length = (side) =>
  side.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - side[i].x, p.y - side[i].y), 0);

/** A run of pieces east from a start to a finish. */
const road = (/** @type {Partial<Track>} */ more = {}) =>
  /** @type {Track} */ ({
    cols: 8,
    rows: 3,
    tiles: Array.from({ length: 8 }, (_, x) => ({
      x,
      y: 1,
      type: /** @type {const} */ (x === 0 ? "start" : x === 7 ? "finish" : "straight"),
      rotation: /** @type {const} */ (90),
    })),
    ...more,
  });
const cup = (/** @type {number} */ x, y = 1.5) => ({ type: /** @type {const} */ ("cup"), x, y });
const heap = (/** @type {"cereal-s" | "cereal-l"} */ type, x = 3.5, y = 1.5) => ({ type, x, y });
const GAS = { left: false, right: false, gas: true, brake: false };
/** A car driven east at `y`, with the things of the track. */
const run = (/** @type {Track} */ track, y = 1.5, steps = 150, x = 1.5) => {
  const drive = createDrive({ track, car: TOY_CAR, start: { x, y, heading: Math.PI / 2 } });
  const objects = createObjects(track, "aToB", TOY_CAR);
  let farthest = 0;
  for (let i = 0; i < steps; i++) {
    drive.step(GAS);
    objects.step([drive]);
    farthest = Math.max(farthest, drive.state.x);
  }
  return { drive, objects, farthest };
};
const places = (/** @type {Track} */ track) =>
  createObjects(track, "aToB", TOY_CAR)
    .objects()
    .map((t) => ({ ...t }));

test("a cup and a heap stand where their spot is: 5 loops small, 10 large, inside it", () => {
  assert.deepEqual(places(road({ spots: [cup(3.5, 2.5)] })), [{ kind: "cup", x: 3.5, y: 2.5 }]);
  for (const [type, count, radius] of /** @type {const} */ ([
    ["cereal-s", 5, 0.25],
    ["cereal-l", 10, 0.4],
  ])) {
    const loops = places(road({ spots: [heap(type)] }));
    assert.equal(loops.length, count);
    for (const l of loops) {
      assert.equal(l.kind, "cereal");
      assert.ok(Math.hypot(l.x - 3.5, l.y - 1.5) <= radius, `${l.x},${l.y}`);
    }
  }
  assert.deepEqual(places(road()), []);
});

test("a cup or heap centred on a start or finish piece, its edge included, is left out", () => {
  const track = road({ spots: [cup(0.5), cup(1, 2), cup(7), heap("cereal-s", 7.5), cup(1.5)] });
  assert.deepEqual(places(track), [{ kind: "cup", x: 1.5, y: 1.5 }]);
  assert.equal(onLine(track, "aToB", 1, 1), true);
  assert.equal(onLine(track, "aToB", 1.5, 1.5), false);
  assert.equal(onLine(track, "aToB", 0.5, 0.5), false);
});

test("cup off the road: a car that hits it bounces, and the cup stays put", () => {
  const track = road({ open: false, spots: [cup(3.5, 2.5)] });
  const { objects, farthest } = run(track, 2.5);
  assert.ok(farthest < 3.5 - CUP_RADIUS, `${farthest}`);
  assert.deepEqual(objects.objects(), [{ kind: "cup", x: 3.5, y: 2.5 }]);
});

test("a car on a cup when first seen, or back from a fall, is not stuck", () => {
  const track = road({ spots: [cup(3.5)] });
  const drive = createDrive({
    track,
    car: TOY_CAR,
    start: { x: 3.5, y: 1.5, heading: Math.PI / 2 },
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
  Object.assign(drive.state, { falling: false, x: 3.5, y: 1.5 });
  objects.step([drive]);
  assert.deepEqual([drive.state.x, drive.state.y], [3.5, 1.5]);
});

test("cereal: loops fly off, stay where they stop, and come back on reset", () => {
  const track = road({ spots: [heap("cereal-l")] });
  const before = places(track);
  const { objects } = run(track, 1.5, 200);
  const moved = objects
    .objects()
    .filter((t, i) => Math.hypot(t.x - before[i].x, t.y - before[i].y) > 0.05);
  assert.ok(moved.length >= 1);
  for (const [i, t] of objects.objects().entries()) {
    assert.ok(Math.hypot(t.x - before[i].x, t.y - before[i].y) <= 1, `loop ${i}`);
  }
  const count = objects.moved();
  objects.step([]);
  assert.equal(objects.moved(), count);
  objects.reset();
  assert.deepEqual(objects.objects(), before);
});

test("a hit loop takes 8% of the speed once", () => {
  const track = road({ spots: [heap("cereal-s")] });
  const objects = createObjects(track, "aToB", TOY_CAR);
  const loop = objects.objects()[0];
  const drive = createDrive({ track, car: TOY_CAR, start: { ...loop, heading: Math.PI / 2 } });
  Object.assign(drive.state, { speed: 2, vx: 2, vy: 0 });
  objects.step([drive]);
  assert.ok(drive.state.speed < 2);
  const speed = drive.state.speed;
  Object.assign(drive.state, { x: loop.x, y: loop.y });
  objects.step([drive]);
  assert.ok(drive.state.speed >= speed * 0.92 ** 4);
});

test("border: on an open table loops line both sides, a tile apart, none doubled", () => {
  const loops = places(road({ open: true }));
  assert.ok(loops.every((t) => t.kind === "cereal"));
  for (const y of [1.25, 1.75]) {
    const along = loops
      .filter((t) => Math.abs(t.y - y) < 1e-9)
      .map((t) => t.x)
      .sort((a, b) => a - b);
    // The start and finish roads are half a piece long: their loops at the ends lie half a tile in.
    assert.deepEqual(along, [0.5, 1, 2, 3, 4, 5, 6, 7, 7.5]);
  }
  assert.deepEqual(places(road({ open: false })), []);
  for (const t of TRACKS) {
    const all = createObjects({ ...t.track, open: true }, t.mode, TOY_CAR).objects();
    for (const [i, a] of all.entries()) {
      for (const b of all.slice(i + 1)) {
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 0.12, `${t.name} ${a.x},${a.y}`);
      }
    }
  }
});

test("border: a corner has a loop halfway round its outside, and both its sides", () => {
  const tile = /** @type {const} */ ({ x: 1, y: 1, type: "curve", rotation: 0 });
  const loops = places({ cols: 4, rows: 4, open: true, tiles: [tile] });
  const [inner, outer] = borders(tile).sort((a, b) => length(a) - length(b));
  const on = (/** @type {{ x: number, y: number }[]} */ side) =>
    loops.filter((l) => side.some((p) => Math.hypot(p.x - l.x, p.y - l.y) < 0.1));
  assert.equal(on(outer).length, 3);
  assert.equal(on(inner).length, 2);
});

test("border: crossing the course's edge slides a loop away and costs 8% of the speed", () => {
  const track = road({ open: true });
  const drive = createDrive({ track, car: TOY_CAR, start: { x: 3.05, y: 2.2, heading: 0 } });
  Object.assign(drive.state, { speed: 2, vx: 0, vy: -2 });
  const objects = createObjects(track, "aToB", TOY_CAR);
  const before = places(track);
  const shares = [];
  for (let i = 0; i < 20; i++) {
    drive.step(GAS);
    const speed = drive.state.speed;
    objects.step([drive]);
    if (drive.state.speed < speed) shares.push(drive.state.speed / speed);
  }
  assert.ok(shares.length >= 1);
  assert.ok(Math.abs(shares[0] - 0.92) < 0.01, `${shares}`);
  assert.ok(
    objects.objects().some((t, i) => Math.hypot(t.x - before[i].x, t.y - before[i].y) > 0.05),
  );
});

test("one step with 4 cars and every border loop of 96 pieces takes under 1 ms", () => {
  const track = /** @type {Track} */ ({
    cols: 12,
    rows: 8,
    open: true,
    tiles: Array.from({ length: 96 }, (_, i) => ({
      x: i % 12,
      y: Math.floor(i / 12),
      type: "straight",
      rotation: 90,
    })),
  });
  const objects = createObjects(track, "laps", TOY_CAR);
  assert.ok(objects.objects().length >= 96 * 2, `${objects.objects().length}`);
  const cars = [0, 1, 2, 3].map((i) =>
    createDrive({
      track,
      car: TOY_CAR,
      start: { x: 0.5, y: 0.75 + 2 * i, heading: Math.PI / 2 },
    }),
  );
  const steps = 600;
  const from = performance.now();
  for (let i = 0; i < steps; i++) {
    for (const c of cars) c.step(GAS);
    objects.step(cars);
  }
  const each = (performance.now() - from) / steps;
  assert.ok(each < 1, `${each} ms a step`);
});

test("shortcut: on an open table a missed waypoint still says Missed a tile", () => {
  const track = { ...SHORT_LOOP, open: true };
  const race = createRace({ track, mode: "laps", laps: 1, car: TOY_CAR });
  const none = { left: false, right: false, gas: false, brake: false };
  while (race.state.phase === "countdown") race.step(none);
  const start = { ...race.state.car };
  const [fx, fy] = [Math.sin(start.heading), -Math.cos(start.heading)];
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  // Off the line, then back over it with no waypoint passed: a shortcut across the table.
  const far = check.path[Math.floor(check.path.length / 2)];
  Object.assign(race.state.car, { x: far.x + 0.5, y: far.y + 0.5 });
  race.step(none);
  Object.assign(race.state.car, { x: start.x - fx * 0.01, y: start.y - fy * 0.01 });
  Object.assign(race.state.car, { speed: 2, vx: 2 * fx, vy: 2 * fy });
  race.step(GAS);
  assert.ok(race.state.time < race.state.missedUntil);
});

test("computer: each built-in loop with the pitchers Generate lays is finished on Hard", () => {
  for (const open of [false, true]) {
    for (const t of TRACKS.filter((t) => t.mode === "laps")) {
      for (let seed = 0; seed < 4; seed++) {
        const made = generateSpots(seed, t.track, "many").spots ?? [];
        const track = { ...t.track, spots: made.filter((s) => s.type === "cup"), open };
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
        assert.equal(o.states[0].phase, "finished", `${open} ${t.name} seed ${seed}`);
      }
    }
  }
});

test("computer: it steers round a pitcher that reaches onto the road", () => {
  const spots = [cup(3.5, 2)];
  const track = road({ spots });
  const o = createOpponents({
    track,
    mode: "aToB",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "hard",
  });
  let nearest = Infinity;
  for (let i = 0; i < 60 * 30 && o.states[0].phase !== "finished"; i++) {
    o.step();
    const { x, y } = o.states[0].car;
    nearest = Math.min(nearest, Math.hypot(x - 3.5, y - 2));
  }
  assert.equal(o.states[0].phase, "finished");
  assert.ok(nearest > CUP_RADIUS + TOY_CAR.width / 2 - 0.02, `${nearest}`);
});

test("a loop pushed off the table shrinks to nothing as a car does, and comes back on reset", () => {
  const track = road({ spots: [heap("cereal-s", 3.5, 0.2)] });
  const before = places(track);
  const drive = createDrive({ track, car: TOY_CAR, start: { x: 3.5, y: 1, heading: 0 } });
  const objects = createObjects(track, "aToB", TOY_CAR);
  /** @type {Map<number, number[]>} the sizes seen of each loop, from the edge on */
  const sizes = new Map();
  for (let i = 0; i < 150; i++) {
    drive.step(GAS);
    objects.step([drive]);
    objects.objects().forEach((t, n) => {
      if (t.scale !== undefined) sizes.set(n, [...(sizes.get(n) ?? []), t.scale]);
    });
  }
  assert.ok(sizes.size >= 1);
  for (const [n, seen] of sizes) {
    assert.ok(objects.objects()[n].y < 0, "only off the table");
    assert.equal(seen[0], 1);
    assert.equal(seen.at(-1), 0);
    assert.ok(seen.every((s, i) => i === 0 || s <= seen[i - 1]));
    assert.ok(new Set(seen).size > FALL_STEPS / 2, "smaller and smaller");
  }
  const count = objects.moved();
  objects.step([]);
  assert.equal(objects.moved(), count);
  objects.reset();
  assert.deepEqual(objects.objects(), before);
});
