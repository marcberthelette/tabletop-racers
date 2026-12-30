// Spec 36-02: racing, checking and live places through checkpoint gates.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { GATE_SLACK, checkRun } from "../../src/game/check.js";
import { courseOf, gatesOf, withGates } from "../../src/game/gates.js";
import { freeLap, gridPose } from "../../src/game/grid.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRemotes, progressOf } from "../../src/game/liverace.js";
import { createOpponents } from "../../src/game/opponents.js";
import { createRace, hud, nextGates } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { LONG_LOOP, SHORT_LOOP } from "../../src/game/tracks.js";
import { autopilot, waypoints } from "../autopilot.js";
import { SPLIT_LAP } from "../junctions.js";

/** @typedef {ReturnType<typeof createRace>} Race */
/** @typedef {import("../../src/game/track.js").Track} Track */

const NONE = { left: false, right: false, gas: false, brake: false };
const LIMIT = 60 * 60 * 5;

const road = (/** @type {Track} */ track) => {
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  return check;
};
const PATH = road(SHORT_LOOP).path;
/** Short loop with gates only at these places. */
const gated = (/** @type {number[]} */ places) => withGates(SHORT_LOOP, road(SHORT_LOOP), places);

const race = (track = SHORT_LOOP, laps = 1) => {
  const r = createRace({ track, mode: "laps", laps, car: TOY_CAR });
  while (r.state.phase === "countdown") r.step(NONE);
  return r;
};
const until = (
  /** @type {Race} */ r,
  /** @type {() => boolean} */ done,
  /** @type {() => any} */ drive = () => autopilot(r),
) => {
  for (let i = 0; i < LIMIT && !done(); i++) r.step(drive());
  assert.ok(done(), "never happened");
};
/** Put the car just behind a gate, `aside` of its middle, and push it `by` along. */
const push = (
  /** @type {Race} */ r,
  /** @type {number} */ place,
  { aside = 0, from = -0.1, by = 0.2 } = {},
) => {
  const g = /** @type {import("../../src/game/gates.js").GateLine} */ (r.course.lines.get(place));
  Object.assign(r.state.car, {
    x: g.x + g.dx * from - g.dy * aside,
    y: g.y + g.dy * from + g.dx * aside,
    speed: 0,
    vx: 0,
    vy: 0,
  });
  r.push({ dx: g.dx * by, dy: g.dy * by, dvx: 0, dvy: 0 });
};
/** A whole race by the autopilot, recorded. */
const recorded = (/** @type {Track} */ track, laps = 1) => {
  const r = createRace({ track, mode: "laps", laps, car: TOY_CAR });
  const recorder = createRecorder();
  for (let i = 0; i < LIMIT && r.state.phase !== "finished"; i++) {
    r.step(r.state.phase === "countdown" ? NONE : autopilot(r));
    recorder.record(r.state);
  }
  assert.equal(r.state.phase, "finished");
  const time = r.state.time;
  const samples = /** @type {Int16Array} */ (recorder.samples(time));
  return { track, mode: /** @type {const} */ ("laps"), laps, time, samples };
};
/** A ghost that runs straight from point to point, two tenths of a tile a sample. */
const ghost = (/** @type {Track} */ track, /** @type {[number, number][]} */ points) => {
  const list = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.2);
    for (let k = 1; k <= n; k++) list.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  const samples = new Int16Array(
    list.flatMap(([x, y]) => [Math.round(x * 100), Math.round(y * 100), 750, 100]),
  );
  return {
    track,
    mode: /** @type {const} */ ("laps"),
    laps: 1,
    time: (list.length - 1) * 2,
    samples,
  };
};

/** Over the grass: up through the middle, round the right half and back to the line. */
const ACROSS = [
  [3, 3],
  [3, 1],
  [4, 0],
  [7, 0],
  [7, 1],
  [7, 2],
  [7, 4],
  [2, 4],
].map(([x, y]) => ({ x, y }));

test("cut: over the grass between gates and through every gate, the lap counts", () => {
  // Gates at the far side only: the whole left half is skipped.
  const r = race(gated([12, 16]));
  until(r, () => r.state.lap === 1 || r.state.missedUntil > 0, waypoints(r, ACROSS));
  assert.equal(r.state.missedUntil, 0);
  assert.equal(r.state.lap, 1);
});

test("missed: a gate not passed says so at the line and no lap counts", () => {
  const r = race();
  until(r, () => r.state.missedUntil > 0, waypoints(r, ACROSS));
  assert.equal(r.state.lap, 0);
  assert.equal(hud(r.state).message, "Missed a checkpoint");
});

test("around the post and backwards count nothing; forwards between the posts counts", () => {
  const r = race();
  const [first] = nextGates(r).gates;
  push(r, first, { aside: 0.45 });
  push(r, first, { from: 0.1, by: -0.2 });
  assert.deepEqual(nextGates(r).gates, [first]);
  push(r, first, { aside: 0.3 });
  assert.notDeepEqual(nextGates(r).gates, [first]);
});

test("in order: a later gate counts nothing", () => {
  const r = race();
  const second = /** @type {number[]} */ (gatesOf(SHORT_LOOP, "laps"))[1];
  push(r, second);
  assert.deepEqual(nextGates(r), { gates: [4], finish: false });
});

test("fall: after the second gate the car returns just past it", () => {
  const r = race();
  push(r, 4);
  push(r, 8);
  Object.assign(r.state.car, { x: -1 });
  r.step(NONE);
  assert.equal(r.state.car.falling, true);
  assert.deepEqual(nextGates(r), { gates: [], finish: false });
  until(
    r,
    () => !r.state.car.falling,
    () => NONE,
  );
  assert.deepEqual([Math.floor(r.state.car.x), Math.floor(r.state.car.y)], [PATH[8].x, PATH[8].y]);
  assert.deepEqual(nextGates(r).gates, [12]);
});

test("split: once one way's gates have counted, what follows the join is next", () => {
  const r = race(SPLIT_LAP);
  const [side] = r.sides;
  push(r, nextGates(r).gates[0]);
  const main = nextGates(r).gates.filter((p) => p > side.split && p <= side.join);
  assert.ok(
    nextGates(r).gates.some((p) => p >= r.path.length),
    "the other way too",
  );
  for (const p of main) push(r, p);
  assert.ok(nextGates(r).finish || nextGates(r).gates.every((p) => p > side.join));
});

test("free way: with a gate on one way only, the gate past the join is waited for too", () => {
  const check = road(SPLIT_LAP);
  const [side] = check.sides;
  // One gate on the side way, one past the join; the main way is free.
  const track = withGates(SPLIT_LAP, check, [check.path.length, side.join + 1]);
  const r = race(track);
  assert.deepEqual(nextGates(r).gates, [side.join + 1, check.path.length]);
  push(r, side.join + 1);
  assert.equal(nextGates(r).finish, true);
});

test("two splits: the gates of each are asked for in turn", () => {
  // Two made-up splits, one with a gate-free way, through the course itself.
  const course = {
    ...courseOf(SPLIT_LAP, "laps"),
    segments: [
      { at: 1, main: [2], side: [20] },
      { at: 4, main: [5], side: [] },
      { at: 8, main: [8], side: null },
    ],
  };
  const state = {
    phase: /** @type {const} */ ("racing"),
    passed: { seg: 0, a: 0, b: 0 },
    car: { falling: false },
  };
  const asked = () => nextGates(/** @type {any} */ ({ course, state })).gates;
  assert.deepEqual(asked(), [2, 20]);
  state.passed = { seg: 1, a: 0, b: 0 };
  assert.deepEqual(asked(), [5, 8]);
});

test("old phone: a run that passed beside a post, inside the tile, is accepted", () => {
  // Short loop's gate at place 12 stands on the seam x = 5 of the top row: 0.45 off its middle.
  const track = gated([12]);
  const wide = 0.5 - 0.45;
  const run = ghost(track, [
    [3.4, 4.5],
    [0.5, 4.5],
    [0.5, 0.5],
    [4.5, wide],
    [5.5, wide],
    [7.5, 0.5],
    [7.5, 4.5],
    [3.3, 4.5],
  ]);
  assert.equal(GATE_SLACK, 0.13);
  assert.deepEqual(checkRun(run), { ok: true });
});

test("check: a run that used a shortcut passes, one that misses a gate does not", () => {
  const short = [
    [3.4, 4.5],
    [3.5, 1.5],
    [5.5, 0.5],
    [7.5, 0.5],
    [7.5, 4.5],
    [3.3, 4.5],
  ];
  assert.deepEqual(checkRun(ghost(gated([12, 16]), /** @type {any} */ (short))), { ok: true });
  assert.deepEqual(checkRun(ghost(gated([4, 16]), /** @type {any} */ (short))), {
    ok: false,
    reason: "tiles",
  });
  assert.deepEqual(checkRun(recorded(SHORT_LOOP, 2)), { ok: true });
});

test("the 10-minute ghost that hovers at gate edges is checked within a second", () => {
  const samples = new Int16Array(18001 * 4);
  for (let i = 0; i < 18001; i++) {
    samples.set([i % 2 ? 49 : 51, 401 - (i % 2) * 2, 0, 100], i * 4);
  }
  const before = performance.now();
  checkRun({ track: SHORT_LOOP, mode: "laps", laps: 5, time: 36000, samples });
  assert.ok(performance.now() - before < 1000);
});

test("computer: three cars pass every gate and finish", () => {
  const cars = createOpponents({
    track: LONG_LOOP,
    mode: "laps",
    laps: 2,
    car: TOY_CAR,
    count: 3,
    level: "hard",
  });
  for (let i = 0; i < LIMIT && cars.states.some((s) => s.phase !== "finished"); i++) cars.step();
  for (const state of cars.states) assert.equal(state.phase, "finished");
});

test("places: of two cars between the same gates, the one further along is ahead", () => {
  const course = { track: SHORT_LOOP, mode: /** @type {const} */ ("laps") };
  const r = race();
  push(r, 4);
  const at = (/** @type {number} */ i) =>
    progressOf(r.state, PATH.length, [], course, { x: PATH[i].x + 0.5, y: PATH[i].y + 0.5 });
  assert.ok(at(6) > at(5));
  // Past the next gate without it counting, a car is held before it.
  assert.equal(at(10), at(7));
  const remotes = createRemotes(r.path, Infinity, [], course);
  remotes.add("a", { x: 50, y: 250, h: 0, f: 100 }, 0);
  assert.ok(remotes.progress("a") < PATH.length);
});

test("back of the grid: no gate counts before the line is crossed", () => {
  const track = gated([PATH.length - 1]);
  const r = createRace({ track, mode: "laps", laps: 1, car: TOY_CAR, place: 7 });
  while (r.state.phase === "countdown") r.step(NONE);
  const at = gridPose(r.path, 7);
  assert.ok(Math.hypot(r.state.car.x - at.x, r.state.car.y - at.y) < 1e-9);
  assert.equal(freeLap(r.path, 7, { track, mode: "laps" }), false);
  until(r, () => r.state.car.x < PATH[0].x + 0.4);
  assert.equal(r.state.lap, 0);
  assert.equal(r.state.missedUntil, 0);
});
