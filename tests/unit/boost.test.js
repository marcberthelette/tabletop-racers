import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive } from "../../src/game/drive.js";
import { createRace } from "../../src/game/race.js";
import { RULES_VERSION } from "../../src/game/rules.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { drifter, oneGate } from "../drifter.js";

const EGG_CUP = /** @type {any} */ (TRACKS.find((t) => t.id === "egg-cup")).track;

/** A table with no track, the same surface everywhere, so speed is the car's own. */
const open = { cols: 60, rows: 60, tiles: [] };
const world = { ...BREAKFAST, surface: { ...BREAKFAST.surface, offRoad: BREAKFAST.surface.road } };
const GAS = { gas: true, brake: false, left: false, right: false };
const RIGHT = { ...GAS, right: true };
const NONE = { gas: false, brake: false, left: false, right: false };

const drive = (car = TOY_CAR, gasSteps = 150) => {
  const d = createDrive({ track: open, car, start: { x: 30, y: 58, heading: 0 }, world });
  for (let i = 0; i < gasSteps; i++) d.step(GAS);
  return d;
};
/** @param {ReturnType<typeof drive>} d @param {object} input @param {number} n */
const hold = (d, input, n) => {
  for (let i = 0; i < n; i++) d.step(/** @type {any} */ (input));
};
/** Turn until the car has slid for `n` steps in a row, then let go and go straight till it grips. */
const slideFor = (d, n) => {
  let run = 0;
  for (let i = 0; i < 600 && run < n; i++) {
    d.step(RIGHT);
    run = d.state.sliding ? run + 1 : 0;
  }
  assert.equal(run, n, "the car slid that long");
  for (let i = 0; i < 600 && d.state.sliding; i++) d.step(GAS);
  assert.equal(d.state.sliding, false, "the slide ended");
};

test("the car data names the boost", () => {
  assert.deepEqual([TOY_CAR.boostAfter, TOY_CAR.boostSteps, TOY_CAR.boostSpeed], [36, 60, 1.25]);
});

test("a long slide earns a boost: 36 steps of sliding that end at speed give 60 steps", () => {
  const d = drive();
  assert.equal(d.state.boost, 0);
  slideFor(d, 36);
  assert.equal(d.state.boost, 60);
});

test("a short slide earns nothing: a turn let go as the slide starts is under 36 steps", () => {
  const d = drive();
  let total = 0;
  for (let i = 0; i < 600 && !d.state.sliding; i++) d.step(RIGHT);
  for (let i = 0; i < 600 && d.state.sliding; i++) {
    d.step(GAS);
    total += 1;
  }
  assert.ok(total > 0 && total < TOY_CAR.boostAfter, `slid ${total} steps`);
  assert.equal(d.state.boost, 0);
});

test("a slow slide earns nothing: the car ends the slide under half top speed", () => {
  const d = drive();
  let run = 0;
  for (let i = 0; i < 600 && run < 40; i++) {
    d.step(RIGHT);
    run = d.state.sliding ? run + 1 : 0;
  }
  // Brake to a crawl while still sliding, then let go.
  for (let i = 0; i < 600 && d.state.sliding && d.state.speed > 0.5; i++)
    d.step({ ...RIGHT, gas: false, brake: true });
  Object.assign(d.state, { speed: 0.5 });
  for (let i = 0; i < 600 && d.state.sliding; i++) d.step(NONE);
  assert.equal(d.state.boost, 0);
});

test("the boost speeds the car: the top speed is 1.25 times normal, and never more", () => {
  const d = drive();
  slideFor(d, 36);
  let top = 0;
  for (let i = 0; i < 60; i++) {
    d.step(GAS);
    top = Math.max(top, d.state.speed);
  }
  assert.ok(top > TOY_CAR.topSpeed + 0.2, `reached ${top}`);
  assert.ok(top <= TOY_CAR.topSpeed * TOY_CAR.boostSpeed + 1e-9, `reached ${top}`);
});

test("it ends after a second: 60 steps, then the limit is normal again", () => {
  const d = drive();
  slideFor(d, 36);
  const left = d.state.boost;
  hold(d, GAS, left);
  assert.equal(d.state.boost, 0);
  hold(d, GAS, 120);
  assert.ok(d.state.speed <= TOY_CAR.topSpeed + 1e-9, `${d.state.speed}`);
});

test("no stacking: a second boost refreshes to 60, it does not add", () => {
  const d = drive();
  slideFor(d, 36);
  hold(d, GAS, 20);
  assert.ok(d.state.boost > 0 && d.state.boost < 60, "still counting down");
  slideFor(d, 36);
  assert.equal(d.state.boost, 60);
});

test("reversing or stopping resets the count: a slide cut by a stop earns nothing", () => {
  const d = drive();
  let run = 0;
  for (let i = 0; i < 600 && run < 30; i++) {
    d.step(RIGHT);
    run = d.state.sliding ? run + 1 : 0;
  }
  Object.assign(d.state, { speed: 0, vx: 0, vy: 0 });
  hold(d, NONE, 5);
  assert.equal(d.state.slideSteps, 0);
  assert.equal(d.state.boost, 0);
});

test("a fall ends it: the boost and the count are gone after the car falls", () => {
  const r = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  while (r.state.phase === "countdown") r.step(GAS);
  Object.assign(r.state.car, {
    // Beside the start, clear of the finish line's post.
    x: 3.2,
    y: 4.6,
    heading: Math.PI,
    speed: 3,
    boost: 40,
    slideSteps: 20,
  });
  for (let i = 0; i < 400 && !r.state.car.falling; i++) r.step(GAS);
  assert.equal(r.state.car.falling, true);
  assert.equal(r.state.car.boost, 0);
  assert.equal(r.state.car.slideSteps, 0);
  for (let i = 0; i < 200 && r.state.car.falling; i++) r.step(GAS);
  assert.equal(r.state.car.boost, 0);
});

test("the same every time: a boosted drive is exactly repeatable", () => {
  const run = () => {
    const d = drive();
    slideFor(d, 36);
    hold(d, GAS, 30);
    return d.state;
  };
  assert.deepEqual(run(), run());
});

test("a drift lap can win time: the same fixed drive is faster with the boost, on the egg cup", () => {
  const lap = (/** @type {import("../../src/game/cars.js").Car} */ car) => {
    const r = createRace({ track: oneGate(EGG_CUP, "laps"), mode: "laps", laps: 1, car });
    const drv = drifter(r);
    let earned = 0;
    for (let i = 0; i < 60 * 600 && r.state.phase !== "finished"; i++) {
      r.step(drv());
      earned = Math.max(earned, r.state.car.boost);
    }
    assert.equal(r.state.phase, "finished");
    return { time: r.state.time, earned };
  };
  const without = lap({ ...TOY_CAR, boostSteps: 0 });
  const boosted = lap(TOY_CAR);
  assert.equal(without.earned, 0);
  assert.equal(boosted.earned, TOY_CAR.boostSteps);
  assert.ok(boosted.time < without.time * 0.95, `${boosted.time} against ${without.time}`);
});

test("the rules version is 4", () => {
  assert.equal(RULES_VERSION, 4);
});
