import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { startPose } from "../../src/game/drive.js";
import { COUNTDOWN, MISSED_FOR, createRace, formatTime, hud } from "../../src/game/race.js";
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

test("three built-in tracks, each valid for its mode, with plain names", () => {
  assert.deepEqual(
    TRACKS.map((t) => [t.name, t.mode]),
    [
      ["Short loop", "laps"],
      ["Long loop", "laps"],
      ["A to B", "aToB"],
    ],
  );
  for (const t of TRACKS) assert.equal(checkTrack(t.track, t.mode).ok, true, t.name);
  const [short, long] = TRACKS.map((t) => checkTrack(t.track, t.mode));
  assert.ok(long.ok && short.ok && long.path.length > short.path.length, "the long loop is longer");
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, 3);
});

test("countdown: 3, 2, 1, Go, and held gas does nothing until Go", () => {
  const r = race(SHORT_LOOP, "laps");
  const start = startPose(SHORT_LOOP, "laps");
  const seen = [];
  for (let i = 0; i < COUNTDOWN; i++) {
    assert.equal(r.state.phase, "countdown");
    const { message } = hud(r.state);
    if (seen.at(-1) !== message) seen.push(message);
    r.step(GAS);
    assert.deepEqual([r.state.car.x, r.state.car.y, r.state.car.speed], [start.x, start.y, 0]);
    assert.equal(r.state.time, 0);
  }
  assert.equal(r.state.phase, "racing");
  assert.equal(hud(r.state).message, "Go");
  assert.deepEqual(seen, ["3", "2", "1"]);
  r.step(GAS);
  assert.equal(r.state.time, 1);
  assert.ok(r.state.car.speed > 0);
});

test("lap counts: passing every tile in order and crossing the line adds one lap", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  assert.equal(r.state.lap, 0);
  until(r, () => r.state.next === r.path.length);
  assert.equal(r.state.lap, 0, "not before the line");
  until(r, () => r.state.lap === 1);
  assert.deepEqual(r.state.lapTimes, [r.state.time]);
  assert.equal(r.state.next, 1);
  assert.equal(r.state.missedUntil, 0, "nothing was missed");
});

test("shortcut: a lap with a skipped tile does not count until that tile is passed", () => {
  const r = race(SHORT_LOOP, "laps");
  skipCountdown(r);
  // Straight up the grass in the middle, then round the right-hand half back to the line.
  const across = [cell(3, 3), cell(3, 2), cell(3, 1), cell(3, 0), cell(4, 0), cell(5, 0)];
  const back = [cell(6, 0), cell(7, 0), cell(7, 1), cell(7, 2), cell(7, 3), cell(7, 4)];
  const home = [cell(6, 4), cell(5, 4), cell(4, 4), cell(3, 4), cell(2, 4)];
  until(r, () => r.state.missedUntil > 0, waypoints(r, [...across, ...back, ...home]));
  assert.equal(r.state.lap, 0);
  assert.equal(hud(r.state).message, "Missed a tile");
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

test("A to B end: reaching the finish with every tile passed ends the race", () => {
  const r = race(A_TO_B, "aToB");
  assert.equal(hud(r.state).lap, "");
  skipCountdown(r);
  until(r, () => r.state.phase === "finished");
  assert.ok(r.state.time > 0);
  assert.deepEqual(r.state.lapTimes, [r.state.time]);
  assert.equal(r.state.missedUntil, 0);
});

test("A to B missed: reaching the finish with a tile missed shows it and the race goes on", () => {
  const r = race(A_TO_B, "aToB");
  skipCountdown(r);
  const cut = [cell(2, 6), cell(3, 6), cell(4, 6), cell(5, 6), cell(6, 6), cell(7, 6), cell(7, 5)];
  const rest = [cell(7, 4), cell(8, 4), cell(9, 4), cell(10, 4), cell(10, 5), cell(10, 6)];
  until(r, () => r.state.missedUntil > 0, waypoints(r, [...cut, ...rest]));
  assert.equal(hud(r.state).message, "Missed a tile");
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
