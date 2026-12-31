import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { SLIDE, createDrive } from "../../src/game/drive.js";
import { createRace } from "../../src/game/race.js";
import { A_TO_B, LONG_LOOP, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { oneGate } from "../drifter.js";
import { autopilot } from "../autopilot.js";

/** A table with no track, the same surface everywhere, so speed is the car's own. */
const open = { cols: 40, rows: 40, tiles: [] };
const world = { ...BREAKFAST, surface: { ...BREAKFAST.surface, offRoad: BREAKFAST.surface.road } };
const GAS = { gas: true, brake: false, left: false, right: false };
const RIGHT = { ...GAS, right: true };
const LEFT = { ...GAS, left: true };
/** The same car with the drift taken out: today's handling. */
const CLEAN = { ...TOY_CAR, driftGrip: 1, driftTurn: 1 };
const DEG = Math.PI / 180;

/** @param {import("../../src/game/cars.js").Car} car @param {number} [gasSteps] */
const drive = (car = TOY_CAR, gasSteps = 150) => {
  const d = createDrive({ track: open, car, start: { x: 20, y: 38, heading: 0 }, world });
  for (let i = 0; i < gasSteps; i++) d.step(GAS);
  return d;
};
/** @param {ReturnType<typeof drive>} d @param {object} input @param {number} n */
const hold = (d, input, n) => {
  let worst = 0;
  for (let i = 0; i < n; i++) {
    d.step(/** @type {any} */ (input));
    worst = Math.max(worst, d.state.slide);
  }
  return worst;
};

test("drifts in a hard turn: at top speed a held turn slides past the limit within half a second", () => {
  const d = drive();
  assert.equal(d.state.speed, TOY_CAR.topSpeed);
  const worst = hold(d, RIGHT, 30);
  assert.ok(worst > SLIDE, `${(worst / DEG).toFixed(1)} degrees`);
  assert.equal(d.state.sliding, true);
});

test("gentle driving unchanged: slow, or straight, it handles exactly as without the drift", () => {
  // Below half the top speed, steering as hard as it likes.
  const slow = [TOY_CAR, CLEAN].map((car) => {
    const d = createDrive({ track: open, car, start: { x: 20, y: 38, heading: 0 }, world });
    for (let i = 0; i < 25; i++) d.step(RIGHT);
    return d.state;
  });
  assert.ok(slow[0].speed < TOY_CAR.topSpeed / 2);
  assert.deepEqual(slow[0], slow[1]);
  // At top speed with no steering at all.
  const straight = [TOY_CAR, CLEAN].map((car) => {
    const d = drive(car);
    for (let i = 0; i < 120; i++) d.step(GAS);
    return d.state;
  });
  assert.deepEqual(straight[0], straight[1]);
});

test("taps do not drift: short taps at top speed never slide past the limit", () => {
  const d = drive();
  let worst = 0;
  for (let tap = 0; tap < 20; tap++) {
    worst = Math.max(worst, hold(d, tap % 2 ? LEFT : RIGHT, 5));
    worst = Math.max(worst, hold(d, GAS, 12));
  }
  assert.ok(worst <= SLIDE, `${(worst / DEG).toFixed(1)} degrees`);
  assert.equal(d.state.sliding, false);
});

test("catches: the slide stays under 90 degrees, and letting go ends it within half a second", () => {
  const d = drive();
  const worst = hold(d, RIGHT, 120);
  assert.ok(worst > SLIDE && worst < 90 * DEG, `${(worst / DEG).toFixed(1)} degrees`);
  hold(d, GAS, 30);
  assert.ok(d.state.slide <= SLIDE, `${(d.state.slide / DEG).toFixed(1)} degrees`);
  assert.equal(d.state.sliding, false);
});

test("a flick keeps the held turn, and holding both counts as no steering", () => {
  const d = drive();
  hold(d, RIGHT, 20);
  hold(d, LEFT, 1);
  assert.equal(d.state.hold, 18, "the held turn carried over");
  const both = drive();
  hold(both, RIGHT, 20);
  hold(both, { ...GAS, left: true, right: true }, 20);
  assert.equal(both.state.hold, 0);
});

test("no faster: without the boost, a drift lap is never faster than a clean lap, on each built-in track", () => {
  for (const t of TRACKS) {
    const time = (/** @type {import("../../src/game/cars.js").Car} */ car) => {
      const r = createRace({ track: oneGate(t.track, t.mode), mode: t.mode, laps: 1, car });
      for (let i = 0; i < 60 * 600 && r.state.phase !== "finished"; i++) r.step(autopilot(r, true));
      assert.equal(r.state.phase, "finished", `${t.name} finishes`);
      return r.state.time;
    };
    assert.ok(time({ ...TOY_CAR, boostSteps: 0 }) >= time({ ...CLEAN, boostSteps: 0 }), t.name);
  }
});

test("same every time: the same controls give exactly the same drive", () => {
  const run = () => {
    const d = drive();
    hold(d, RIGHT, 40);
    hold(d, LEFT, 40);
    hold(d, GAS, 20);
    return d.state;
  };
  assert.deepEqual(run(), run());
});

test("a fall resets the drift to full grip", () => {
  const r = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  while (r.state.phase === "countdown") r.step(GAS);
  Object.assign(r.state.car, {
    // Beside the start, clear of the finish line's post.
    x: 3.2,
    y: 4.6,
    heading: Math.PI,
    speed: 3,
    hold: 18,
    sliding: true,
  });
  for (let i = 0; i < 400 && !r.state.car.falling; i++) r.step(GAS);
  assert.equal(r.state.car.falling, true);
  assert.equal(r.state.car.sliding, false);
  for (let i = 0; i < 200 && r.state.car.falling; i++) r.step(GAS);
  assert.equal(r.state.car.hold, 0);
  assert.equal(r.state.car.slide, 0);
  assert.equal(LONG_LOOP.cols > 0 && A_TO_B.cols > 0, true);
});
