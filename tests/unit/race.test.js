import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { onRoad, startPose } from "../../src/game/drive.js";
import { withGates } from "../../src/game/gates.js";
import {
  COUNTDOWN,
  FALL_STEPS,
  GONE_STEPS,
  MISSED_FOR,
  createRace,
  formatTime,
  hud,
} from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { autopilot, waypoints } from "../autopilot.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {ReturnType<typeof createRace>} Race */

const NONE = { left: false, right: false, gas: false, brake: false };
const GAS = { ...NONE, gas: true };
const LIMIT = 60 * 60 * 5;

/** @param {Track} track @param {"laps" | "aToB"} mode @param {number} [laps] */
const race = (track, mode, laps = 3) => createRace({ track, mode, laps, car: TOY_CAR });
/** @param {Race} r */
const skipCountdown = (r) => {
  while (r.state.phase === "countdown") r.step(GAS);
};
/**
 * Step until `done`, with controls from `drive`. Fails if it never happens.
 * @param {Race} r @param {(r: Race) => boolean} done @param {() => any} drive
 */
const until = (r, done, drive = () => autopilot(r)) => {
  for (let i = 0; i < LIMIT && !done(r); i++) r.step(drive());
  assert.ok(done(r), "never happened");
};
/** @param {number} x @param {number} y */
const cell = (x, y) => ({ x, y });

test("nine built-in tracks, each valid for its mode, with plain names", () => {
  assert.deepEqual(
    TRACKS.map((t) => [t.name, t.mode]),
    [
      ["Short loop", "laps"],
      ["Long loop", "laps"],
      ["Egg cup", "laps"],
      ["Butter dish", "laps"],
      ["Jam jar", "laps"],
      ["Toast rack", "laps"],
      ["Cereal bowl", "laps"],
      ["Teapot", "laps"],
      ["A to B", "aToB"],
    ],
  );
  for (const t of TRACKS) assert.equal(checkTrack(t.track, t.mode).ok, true, t.name);
  const [short, long] = TRACKS.map((t) => checkTrack(t.track, t.mode));
  assert.ok(long.ok && short.ok && long.path.length > short.path.length, "the long loop is longer");
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, 9);
});

test("countdown: five lights, a half second apart, no numbers, and held gas does nothing until the start", () => {
  const r = race(SHORT_LOOP, "laps");
  const start = startPose(SHORT_LOOP, "laps");
  assert.equal(COUNTDOWN, 180, "3 seconds, as before the lights");
  const lit = [];
  for (let i = 0; i < COUNTDOWN; i++) {
    assert.equal(r.state.phase, "countdown");
    const { message, lights } = hud(r.state);
    assert.equal(message, "", "no 3, 2, 1");
    // One more light at each half second: none lit at step 0, one at step 30, five at step 150.
    assert.equal(lights, Math.floor(i / 30), `lights at step ${i}`);
    if (lit.at(-1) !== lights) lit.push(lights);
    r.step(GAS);
    assert.deepEqual([r.state.car.x, r.state.car.y, r.state.car.speed], [start.x, start.y, 0]);
    assert.equal(r.state.time, 0);
  }
  assert.deepEqual(lit, [0, 1, 2, 3, 4, 5]);
  assert.equal(r.state.phase, "racing");
  // At the start the board is gone, and there is no "Go": nothing stays on screen.
  assert.deepEqual([hud(r.state).lights, hud(r.state).message], [null, ""]);
  r.step(GAS);
  assert.equal(r.state.time, 1);
  assert.ok(r.state.car.speed > 0);
  assert.equal(hud(r.state).message, "", "no Go a moment later");
});

test("lap counts: every gate in order and then the line adds one lap", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  assert.equal(r.state.lap, 0);
  until(r, () => r.state.next === r.path.length);
  assert.equal(r.state.lap, 0, "not before the line");
  until(r, () => r.state.lap === 1);
  assert.deepEqual(r.state.lapTimes, [r.state.time]);
  assert.equal(r.state.next, 4);
  assert.equal(r.state.missedUntil, 0, "nothing was missed");
});

test("missed: a lap with a gate not passed does not count until it is", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  // Straight up the grass in the middle, then round the right-hand half back to the line.
  const across = [cell(3, 3), cell(3, 2), cell(3, 1), cell(3, 0), cell(4, 0), cell(5, 0)];
  const back = [cell(6, 0), cell(7, 0), cell(7, 1), cell(7, 2), cell(7, 3), cell(7, 4)];
  const home = [cell(6, 4), cell(5, 4), cell(4, 4), cell(3, 4), cell(2, 4)];
  until(r, () => r.state.missedUntil > 0, waypoints(r, [...across, ...back, ...home]));
  assert.equal(r.state.lap, 0);
  assert.equal(hud(r.state).message, "Missed a checkpoint");
  const shown = r.state.time;
  until(r, () => hud(r.state).message === "");
  assert.equal(r.state.time - shown, MISSED_FOR, "shown for about 2 seconds");
  assert.equal(r.state.lap, 0);
  until(r, () => r.state.lap === 1);
});

test("lap shown: Lap 1/3 at the start, Lap 2/3 once the first lap counts", () => {
  const r = race(SHORT_LOOP, "laps");
  assert.equal(hud(r.state).lap, "Lap 1/3");
  skipCountdown(r);
  until(r, () => r.state.lap === 1);
  assert.equal(hud(r.state).lap, "Lap 2/3");
  assert.equal(hud(r.state).time, formatTime(r.state.time));
});

test("laps end: the third lap ends the race with its total time and lap times", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  until(r, () => r.state.phase === "finished");
  assert.equal(r.state.lap, 3);
  assert.equal(r.state.lapTimes.length, 3);
  assert.equal(
    r.state.lapTimes.reduce((a, b) => a + b),
    r.state.time,
  );
  assert.equal(hud(r.state).lap, "Lap 3/3");
  const after = structuredClone(r.state);
  r.step(GAS);
  assert.deepEqual(r.state, after, "nothing moves once finished");
});

test("A to B end: reaching the finish with every gate passed ends the race", () => {
  const r = race(A_TO_B, "aToB");
  assert.equal(hud(r.state).lap, "");
  skipCountdown(r);
  until(r, () => r.state.phase === "finished");
  assert.ok(r.state.time > 0);
  assert.deepEqual(r.state.lapTimes, [r.state.time]);
  assert.equal(r.state.missedUntil, 0);
});

test("A to B missed: reaching the finish with a gate missed shows it and the race goes on", () => {
  const r = race(A_TO_B, "aToB");
  skipCountdown(r);
  const cut = [cell(2, 6), cell(3, 6), cell(4, 6), cell(5, 6), cell(6, 6), cell(7, 6), cell(7, 5)];
  const rest = [cell(7, 4), cell(8, 4), cell(9, 4), cell(10, 4), cell(10, 5), cell(10, 6)];
  until(r, () => r.state.missedUntil > 0, waypoints(r, [...cut, ...rest]));
  assert.equal(hud(r.state).message, "Missed a checkpoint");
  assert.equal(r.state.phase, "racing");
});

test("exact: the same inputs twice give the same times", () => {
  const run = () => {
    const r = race(SHORT_LOOP, "laps", 2);
    skipCountdown(r);
    until(r, () => r.state.phase === "finished");
    return [r.state.time, r.state.lapTimes];
  };
  assert.deepEqual(run(), run());
});

test("time reads as minutes, seconds and hundredths", () => {
  assert.equal(formatTime(0), "0:00.00");
  assert.equal(formatTime(1), "0:00.01");
  assert.equal(formatTime(60), "0:01.00");
  assert.equal(formatTime(61), "0:01.01");
  assert.equal(formatTime(60 * 75 + 30), "1:15.50");
});

test("a track that cannot be raced cannot start a race", () => {
  assert.throws(() => race({ cols: 3, rows: 3, tiles: [] }, "laps"));
});

// Falling off the table (spec 03-04).

/** Put the car just off the table at the west edge and take one step: it starts to fall. @param {Race} r */
const pushOff = (r) => {
  r.state.car.x = -0.2;
  r.step(NONE);
  assert.equal(r.state.car.falling, true);
};
/** @param {Race} r @param {number} steps @param {object} [input] */
const steps = (r, steps, input = NONE) => {
  for (let i = 0; i < steps; i++) r.step(/** @type {any} */ (input));
};

test("fall: a car whose middle leaves the table falls, and is not stopped at the edge", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  // The start is on the bottom row: face south and drive off, beside the finish line's post.
  Object.assign(r.state.car, { x: 3.2, y: 4.6, heading: Math.PI });
  until(
    r,
    (x) => x.state.car.falling,
    () => GAS,
  );
  assert.ok(r.state.car.y > SHORT_LOOP.rows);
  assert.equal(r.state.car.scale, 1);
});

test("off the road but on the table, the car is slow and never falls", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  Object.assign(r.state.car, { x: 4, y: 2.5, heading: 0 });
  for (let i = 0; i < 600; i++) {
    r.step({ ...GAS, left: true });
    assert.equal(r.state.car.falling, false);
    assert.ok(r.state.car.speed <= 0.4 * TOY_CAR.topSpeed + 1e-9);
  }
});

test("controls do nothing while falling", () => {
  const fall = (/** @type {object} */ input) => {
    const r = race(SHORT_LOOP, "laps");
    skipCountdown(r);
    steps(r, 30, GAS);
    pushOff(r);
    steps(r, FALL_STEPS + GONE_STEPS - 1, input);
    return JSON.stringify(r.state);
  };
  assert.equal(fall({ ...GAS, left: true }), fall(NONE));
});

test("spin and shrink: in 60 steps the car turns once and shrinks to nothing, then is gone", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  steps(r, 30, GAS);
  pushOff(r);
  const heading = r.state.car.heading;
  steps(r, FALL_STEPS / 2);
  assert.ok(Math.abs(r.state.car.scale - 0.5) < 1e-9);
  steps(r, FALL_STEPS / 2);
  assert.equal(FALL_STEPS, 60);
  assert.equal(r.state.car.scale, 0);
  assert.ok(Math.abs(r.state.car.heading - heading - 2 * Math.PI) < 1e-9);
  steps(r, GONE_STEPS - 1);
  assert.equal(r.state.car.falling, true);
  assert.equal(r.state.car.scale, 0);
});

test("respawn: back at rest just past the last gate counted, facing on", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  until(r, (x) => x.state.next === 8);
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  const { car } = r.state;
  const tile = r.path[4];
  assert.equal(car.falling, false);
  assert.equal(car.scale, 1);
  assert.deepEqual(
    [car.x, car.y, car.speed, car.vx, car.vy],
    [tile.x + 0.5, tile.y + 0.5, 0, 0, 0],
  );
  assert.ok(Math.abs(car.heading) < 1e-9, "faces north, along the race");
  assert.equal(r.state.next, 8, "nothing counted is lost");
});

/** The Short loop with its own gates. @param {number[]} places */
const gated = (places) => {
  const check = checkTrack(SHORT_LOOP, "laps");
  assert.ok(check.ok);
  return withGates(SHORT_LOOP, check, places);
};

test("respawn on a curve: the middle of the quarter circle, heading along it", () => {
  const r = race(gated([3, 12]), "laps");
  skipCountdown(r);
  until(r, (x) => x.state.next === 12);
  const tile = r.path[3];
  assert.deepEqual([tile.x, tile.y, tile.type], [0, 4, "curve"]);
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  const { car } = r.state;
  // The bottom-left corner tile turns from west to north round its top-right corner.
  assert.ok(Math.abs(car.x - (1 - 0.5 * Math.SQRT1_2)) < 1e-9);
  assert.ok(Math.abs(car.y - (4 + 0.5 * Math.SQRT1_2)) < 1e-9);
  assert.ok(Math.abs(car.heading - -Math.PI / 4) < 1e-9, "faces north-west");
  assert.ok(onRoad(SHORT_LOOP, car.x, car.y));
});

test("progress kept: a lap with a fall in it still counts, with nothing missed", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  until(r, (x) => x.state.next === 12);
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  assert.equal(r.state.next, 12);
  until(r, (x) => x.state.lap === 1);
  assert.equal(r.state.missedUntil, 0);
});

test("fall on the finish piece: back past the last gate, and the race still finishes", () => {
  const r = race(A_TO_B, "aToB");
  skipCountdown(r);
  const last = r.path.length - 1;
  until(r, (x) => x.state.next > last);
  const counted = r.state.last;
  assert.equal(r.state.phase, "racing", "not over the line yet");
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  const tile = r.path[counted];
  assert.deepEqual([Math.floor(r.state.car.x), Math.floor(r.state.car.y)], [tile.x, tile.y]);
  until(r, (x) => x.state.phase === "finished");
  assert.equal(r.state.missedUntil, 0);
});

test("no double lap: coming back on the start/finish line counts no lap and misses no tile", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  until(r, (x) => x.state.lap === 1);
  assert.equal(r.state.next, 4);
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  assert.deepEqual([r.state.car.x, r.state.car.y], [r.path[0].x + 0.5, r.path[0].y + 0.5]);
  steps(r, 60, GAS);
  assert.equal(r.state.lap, 1);
  assert.notEqual(hud(r.state).message, "Missed a checkpoint");
  until(r, (x) => x.state.lap === 2);
  assert.equal(r.state.missedUntil, 0);
});

test("no progress while falling, even if the car's position passes over the next tile", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  until(r, (x) => x.state.next === 8);
  pushOff(r);
  const tile = r.path[8];
  Object.assign(r.state.car, { x: tile.x + 0.5, y: tile.y + 0.5 });
  steps(r, 10);
  assert.equal(r.state.next, 8);
});

test("the clock runs through the fall and the respawn", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  steps(r, 30, GAS);
  const time = r.state.time;
  pushOff(r);
  steps(r, FALL_STEPS + GONE_STEPS);
  assert.equal(r.state.car.falling, false);
  assert.equal(r.state.time, time + 1 + FALL_STEPS + GONE_STEPS);
});

test("same every time: a race with a fall in it gives the same time twice", () => {
  const run = () => {
    const r = race(SHORT_LOOP, "laps", 1);
    skipCountdown(r);
    let fell = false;
    // Start west along the bottom row, turn south off the table, then race on.
    for (let i = 0; i < 90; i++) {
      r.step({ ...GAS, left: true });
      fell ||= r.state.car.falling;
    }
    until(
      r,
      (x) => x.state.phase === "finished",
      () => {
        fell ||= r.state.car.falling;
        return autopilot(r);
      },
    );
    assert.ok(fell);
    return r.state.time;
  };
  assert.equal(run(), run());
});
