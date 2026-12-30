import { DEFAULT_LOOK } from "../../src/game/cars.js";
import assert from "node:assert/strict";
import test from "node:test";
import { createRace } from "../../src/game/race.js";
import { makeCar } from "../../src/game/cars.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import {
  looksOf,
  DRAW_DELAY,
  LIGHTS_MS,
  STALE,
  createRemotes,
  lightsAt,
  placeOf,
  positionOf,
  progressOf,
} from "../../src/game/liverace.js";

const race = createRace({ track: SHORT_LOOP, mode: "laps", laps: 3, car: makeCar() });
const path = race.path;
const at = (/** @type {number} */ i) => ({
  x: path[i].x * 100 + 50,
  y: path[i].y * 100 + 50,
  h: 0,
  f: 100,
});

test("the lights begin 3 seconds before the server's start, on this phone's clock", () => {
  assert.equal(LIGHTS_MS, 3000);
  assert.equal(lightsAt(50_000, 500), 50_000 - 500 - 3000);
  assert.equal(lightsAt(50_000, -200), 50_000 + 200 - 3000);
});

test("a position is whole numbers in the ghost's units", () => {
  const p = positionOf({ x: 3.456, y: 1.2, heading: Math.PI / 2, scale: 0.5 }, 77);
  assert.deepEqual(p, { x: 346, y: 120, h: 250, f: 50, n: 77 });
  assert.equal(positionOf({ x: 0, y: 0, heading: -Math.PI / 2, scale: 1 }, 0).h, 750);
  assert.equal(positionOf({ x: 0, y: 0, heading: 2 * Math.PI, scale: 1 }, 0).h, 0);
  assert.equal(positionOf({ x: 0, y: 0, heading: 2 * Math.PI - 0.0001, scale: 1 }, 0).h, 0);
});

test("a car is drawn 150 ms behind and moved smoothly between two messages", () => {
  const remotes = createRemotes(path);
  remotes.add("a", { x: 100, y: 200, h: 0, f: 100 }, 1000);
  remotes.add("a", { x: 200, y: 200, h: 100, f: 100 }, 1100);
  assert.equal(DRAW_DELAY, 150);
  // At 1175 the car is drawn where it was at 1025: a quarter of the way.
  const [car] = remotes.cars(1175);
  assert.equal(car.id, "a");
  assert.ok(Math.abs(car.x - 1.25) < 1e-9);
  assert.ok(Math.abs(car.y - 2) < 1e-9);
  assert.ok(Math.abs(car.heading - 0.25 * 0.1 * 2 * Math.PI) < 1e-9);
  assert.equal(car.scale, 1);
  assert.equal(car.dim, false);
});

test("the heading turns the short way round", () => {
  const remotes = createRemotes(path);
  remotes.add("a", { x: 0, y: 0, h: 950, f: 100 }, 0);
  remotes.add("a", { x: 0, y: 0, h: 50, f: 100 }, 100);
  const [car] = remotes.cars(50 + DRAW_DELAY);
  assert.ok(Math.abs(car.heading - 2 * Math.PI) < 1e-9 || Math.abs(car.heading) < 1e-9);
});

test("a car appears at its first message, dimmed until a second gives two points", () => {
  const remotes = createRemotes(path);
  assert.deepEqual(remotes.cars(0), []);
  remotes.add("a", { x: 100, y: 100, h: 0, f: 100 }, 1000);
  let [car] = remotes.cars(1010);
  assert.equal(car.x, 1);
  assert.equal(car.dim, true);
  remotes.add("a", { x: 300, y: 100, h: 0, f: 100 }, 1100);
  [car] = remotes.cars(1110);
  assert.equal(car.dim, false);
  assert.equal(car.x, 1);
});

test("a car is never moved past its last message, and dims after 2 seconds of silence", () => {
  const remotes = createRemotes(path);
  remotes.add("a", { x: 100, y: 100, h: 0, f: 100 }, 1000);
  remotes.add("a", { x: 200, y: 100, h: 0, f: 100 }, 1100);
  assert.equal(STALE, 2000);
  let [car] = remotes.cars(1100 + STALE);
  assert.equal(car.x, 2);
  assert.equal(car.dim, false);
  [car] = remotes.cars(1100 + STALE + 1);
  assert.equal(car.x, 2);
  assert.equal(car.dim, true);
  // A message arrives and it moves again.
  remotes.add("a", { x: 400, y: 100, h: 0, f: 100 }, 5000);
  [car] = remotes.cars(5100 + DRAW_DELAY);
  assert.equal(car.dim, false);
  assert.ok(car.x > 2 && car.x <= 4);
});

test("a car that leaves is dropped with its buffer; a car keeps its own points", () => {
  const remotes = createRemotes(path);
  remotes.add("a", { x: 100, y: 100, h: 0, f: 100 }, 0);
  remotes.add("b", { x: 500, y: 100, h: 0, f: 100 }, 0);
  assert.deepEqual(
    remotes
      .cars(10)
      .map((c) => c.id)
      .sort(),
    ["a", "b"],
  );
  remotes.remove("a");
  assert.deepEqual(
    remotes.cars(10).map((c) => c.id),
    ["b"],
  );
  remotes.add("a", { x: 900, y: 100, h: 0, f: 100 }, 20);
  assert.equal(remotes.cars(30).find((c) => c.id === "a")?.x, 9);
});

test("the buffer holds a few seconds, not the whole race", () => {
  const remotes = createRemotes(path);
  for (let i = 0; i < 1000; i++) remotes.add("a", { x: i, y: 0, h: 0, f: 100 }, i * 100);
  assert.ok(remotes.size("a") <= 40);
});

test("progress follows the car along the track, counting laps across the line", () => {
  const remotes = createRemotes(path);
  const len = path.length;
  remotes.add("a", at(0), 0);
  assert.equal(remotes.progress("a"), 0);
  for (let i = 1; i < len; i++) remotes.add("a", at(i), i * 100);
  assert.equal(remotes.progress("a"), len - 1);
  remotes.add("a", at(0), 10_000);
  assert.equal(remotes.progress("a"), len);
  remotes.add("a", at(1), 10_100);
  assert.equal(remotes.progress("a"), len + 1);
  // Off the road keeps the last tile; a car pushed back over the line goes back a lap.
  remotes.add("a", { x: -100, y: -100, h: 0, f: 100 }, 10_200);
  assert.equal(remotes.progress("a"), len + 1);
  remotes.add("a", at(0), 10_300);
  remotes.add("a", at(len - 1), 10_400);
  assert.equal(remotes.progress("a"), len - 1);
});

test("the player's progress is laps times the track plus the tiles counted", () => {
  const state = race.state;
  assert.equal(progressOf(state, path.length), 0);
  state.road.next = 4;
  assert.equal(progressOf(state, path.length), 3);
  state.lap = 1;
  state.road.next = 1;
  assert.equal(progressOf(state, path.length), path.length);
  state.lap = 0;
  state.road.next = 1;
});

test("place counts those still racing who are ahead; finished cars are out", () => {
  const remotes = createRemotes(path);
  remotes.add("a", at(5), 0);
  remotes.add("b", at(2), 0);
  remotes.add("c", at(8), 0);
  assert.deepEqual(placeOf(3, remotes), { place: 3, total: 4 });
  remotes.finish("c");
  assert.deepEqual(placeOf(3, remotes), { place: 2, total: 3 });
  remotes.remove("a");
  assert.deepEqual(placeOf(3, remotes), { place: 1, total: 2 });
  // A tie is not behind.
  remotes.add("d", at(3), 0);
  assert.equal(placeOf(3, remotes).place, 1);
});

test("a member with no message yet counts as at the start", () => {
  const remotes = createRemotes(path);
  remotes.join("a");
  assert.deepEqual(placeOf(0, remotes), { place: 1, total: 2 });
  assert.deepEqual(placeOf(1, remotes), { place: 1, total: 2 });
});

test("a car's slot follows the join order, and each is drawn in the look of its member", () => {
  const remotes = createRemotes(path);
  remotes.join("x", 0);
  remotes.join("y", 1);
  remotes.add("y", at(1), 0);
  remotes.add("x", at(1), 0);
  assert.deepEqual(
    remotes
      .cars(1)
      .map((c) => [c.id, c.slot])
      .sort(),
    [
      ["x", 0],
      ["y", 1],
    ],
  );
  const green = { primary: "green", secondary: "black", pattern: "cross" };
  assert.deepEqual(
    looksOf([
      { id: "x", look: green },
      { id: "y", look: { primary: "no" } },
    ]),
    [
      ["x", green],
      ["y", DEFAULT_LOOK],
    ],
  );
});

test("speed: drawing 7 other cars with full buffers takes well under a millisecond a frame", () => {
  const remotes = createRemotes(path);
  for (let c = 0; c < 7; c++)
    for (let i = 0; i < 40; i++) remotes.add(`c${c}`, at(i % path.length), i * 100);
  const runs = 2000;
  const started = performance.now();
  for (let i = 0; i < runs; i++) remotes.cars(3000 + (i % 900));
  const each = (performance.now() - started) / runs;
  assert.ok(each < 1, `${each} ms a frame`);
});

test("a position says it is braking with b: 1, and otherwise says nothing", () => {
  const car = { x: 1, y: 1, heading: 0 };
  assert.equal(positionOf(car, 1, true).b, 1);
  assert.equal("b" in positionOf(car, 1, false), false);
  assert.equal("b" in positionOf(car, 1), false);
});

test("a friend's brake follows the draw delay", () => {
  const remotes = createRemotes(path);
  const at = { x: 100, y: 100, h: 0, f: 100 };
  remotes.add("a", { ...at, n: 60 }, 1000);
  remotes.add("a", { ...at, n: 66, b: 1 }, 1100);
  assert.equal(remotes.cars(1100)[0].braking, false);
  assert.equal(remotes.cars(1100 + DRAW_DELAY)[0].braking, true);
});

test("a friend's brake is off once the car is stale or has finished", () => {
  const remotes = createRemotes(path);
  remotes.add("a", { x: 100, y: 100, h: 0, f: 100, n: 60, b: 1 }, 1000);
  assert.equal(remotes.cars(1000 + STALE)[0].braking, true);
  assert.equal(remotes.cars(1001 + STALE)[0].braking, false);
  remotes.finish("a");
  assert.equal(remotes.cars(1200)[0].braking, false);
});

test("a friend backs up when it brakes while moving against its heading", () => {
  // Heading 0 is up the screen, so y growing is backwards; a quarter turn is to the right.
  const drive = (
    /** @type {number} */ h,
    /** @type {number} */ dx,
    /** @type {number} */ dy,
    b = 1,
  ) => {
    const remotes = createRemotes(path);
    remotes.add("a", { x: 100, y: 100, h, f: 100, n: 60, b }, 1000);
    remotes.add("a", { x: 100 + dx, y: 100 + dy, h, f: 100, n: 66, b }, 1100);
    return remotes.cars(1050 + DRAW_DELAY)[0];
  };
  assert.equal(drive(0, 0, 5).reversing, true);
  assert.equal(drive(250, -5, 0).reversing, true);
  // Braking forwards or standing still is not backing up, nor is rolling back off the brake.
  assert.equal(drive(0, 0, -5).reversing, false);
  assert.equal(drive(250, 5, 0).reversing, false);
  assert.equal(drive(0, 0, 0).reversing, false);
  assert.equal(drive(0, 0, 5, 0).reversing, false);
});
