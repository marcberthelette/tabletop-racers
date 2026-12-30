// The light check of a run (spec 09-07): is this a valid time? The ghost went through every tile
// of the track, in order, for the laps asked, ending at the line in the step the time says, and it
// is as long as the time says. Nothing else is tested: speed, turning, the grass, falls, the start
// and copies are not. Honest runs are driven through the real rules and recorded as the game
// records them.
import assert from "node:assert/strict";
import test from "node:test";
import * as check from "../../src/game/check.js";
import { checkRun } from "../../src/game/check.js";
import { startPose } from "../../src/game/drive.js";
import { EVERY, FIELDS } from "../../src/game/ghost.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRace } from "../../src/game/race.js";
import { TRACKS } from "../../src/game/tracks.js";
import { drifter, oneGate } from "../drifter.js";
import { honest } from "../honest.js";

const SHORT = TRACKS[0];
const A_TO_B = TRACKS[8];
/** @param {{ samples: Int16Array }} run @param {(s: Int16Array) => void} change */
const tampered = (run, change) => {
  const samples = run.samples.slice();
  change(samples);
  return { ...run, samples };
};
/** The index of a sample of a field: x, y, heading, scale. */
const at = (/** @type {number} */ i, field = 0) => i * FIELDS + field;
const reason = (/** @type {ReturnType<typeof checkRun>} */ r) => (r.ok ? "ok" : r.reason);

test("the check has no version: an entry does not record which check it passed", () => {
  assert.equal("CHECK_VERSION" in check, false);
});

test("honest runs pass: every built-in track, with falls, drifts and grass", () => {
  let falls = 0;
  for (const built of TRACKS) {
    for (const seed of [1, 2, 3]) {
      const run = honest(built, built.mode === "laps" ? 2 : 1, seed);
      assert.deepEqual(checkRun(run), { ok: true }, `${built.id} seed ${seed}`);
      for (let i = 0; i < run.samples.length / FIELDS; i++)
        if (run.samples[at(i, 3)] < 100) falls++;
    }
  }
  assert.ok(falls > 0, "some of the honest runs fell off the table");
});

test("honest runs pass with no burst at all, and with many", () => {
  assert.deepEqual(checkRun(honest(SHORT, 3, 9, 0)), { ok: true });
  assert.deepEqual(checkRun(honest(SHORT, 1, 10, 60)), { ok: true });
  assert.deepEqual(checkRun(honest(A_TO_B, 1, 11, 80)), { ok: true });
});

test("a boosted run passes: the boost is speed, and speed is not tested", () => {
  const built = { ...TRACKS[2], track: oneGate(TRACKS[2].track, "laps") };
  const race = createRace({ track: built.track, mode: built.mode, laps: 1, car: TOY_CAR });
  const recorder = createRecorder();
  const drive = drifter(race);
  let boosted = 0;
  for (let i = 0; i < 40000 && race.state.phase !== "finished"; i++) {
    race.step(drive());
    recorder.record(race.state);
    if (race.state.car.boost > 0) boosted += 1;
  }
  assert.ok(boosted >= TOY_CAR.boostSteps, "the car was boosted");
  const time = race.state.time;
  const samples = /** @type {Int16Array} */ (recorder.samples(time));
  assert.deepEqual(checkRun({ track: built.track, mode: built.mode, laps: 1, time, samples }), {
    ok: true,
  });
});

test("a ghost as long as its time passes; one step more or less in the time is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.deepEqual(checkRun(run), { ok: true });
  assert.equal(reason(checkRun({ ...run, time: run.time + EVERY })), "length");
  assert.equal(reason(checkRun({ ...run, time: run.time - EVERY })), "length");
  assert.equal(reason(checkRun({ ...run, time: run.time + 4 })), "length");
});

test("a ghost cut short, or empty, is refused for its length", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.equal(reason(checkRun({ ...run, samples: run.samples.slice(0, -FIELDS) })), "length");
  assert.equal(reason(checkRun({ ...run, samples: new Int16Array(0) })), "length");
});

test("a ghost that misses a tile is refused", () => {
  const run = honest(SHORT, 2, 2, 0);
  const middle = Math.floor(run.samples.length / FIELDS / 2);
  // From the middle on the car is somewhere else: the tiles it was to pass are not passed.
  const bad = tampered(run, (s) => {
    for (let i = middle; i < s.length / FIELDS; i++) s[at(i)] += 150;
  });
  assert.equal(reason(checkRun(bad)), "tiles");
});

test("a ghost that passes the tiles in the wrong order is refused", () => {
  const run = honest(SHORT, 1, 3, 0);
  const n = run.samples.length / FIELDS;
  const backwards = new Int16Array(run.samples.length);
  for (let i = 0; i < n; i++) backwards.set(run.samples.slice(at(n - 1 - i), at(n - i)), at(i));
  assert.equal(reason(checkRun({ ...run, samples: backwards })), "tiles");
});

test("a car that never goes round is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  const { x, y } = startPose(run.track, run.mode);
  const still = new Int16Array(run.samples.length);
  for (let i = 0; i < still.length / FIELDS; i++) {
    still[at(i)] = Math.round(x * 100);
    still[at(i, 1)] = Math.round(y * 100);
    still[at(i, 3)] = 100;
  }
  assert.equal(reason(checkRun({ ...run, samples: still })), "tiles");
});

test("a run with fewer laps than it says is refused", () => {
  const run = honest(SHORT, 2, 1, 0);
  assert.deepEqual(checkRun(run), { ok: true });
  assert.equal(reason(checkRun({ ...run, laps: 3 })), "tiles");
});

test("a lap count the mode does not allow is refused before the tiles are walked", () => {
  const run = honest(A_TO_B, 1, 1, 0);
  assert.equal(reason(checkRun({ ...run, laps: 2 })), "laps");
  assert.equal(reason(checkRun({ ...run, laps: 0 })), "laps");
});

test("a run that ends before the line, or long after it, is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  const n = run.samples.length / FIELDS;
  const cut = run.samples.slice(0, (n - 12) * FIELDS);
  assert.equal(reason(checkRun({ ...run, samples: cut, time: (n - 13) * EVERY })), "tiles");
  // The car waits where it finished for a while: the race would have ended before.
  const padded = new Int16Array((n + 10) * FIELDS);
  padded.set(run.samples);
  for (let i = n; i < n + 10; i++) padded.set(run.samples.slice((n - 1) * FIELDS), i * FIELDS);
  assert.equal(reason(checkRun({ ...run, samples: padded, time: (n + 9) * EVERY })), "tiles");
});

test("speed is not tested: the same tiles at three times the top speed pass", () => {
  const run = honest(SHORT, 2, 3, 0);
  const n = run.samples.length / FIELDS;
  const keep = [];
  for (let i = 0; i < n; i += 3) keep.push(i);
  if (keep[keep.length - 1] !== n - 1) keep.push(n - 1);
  const samples = new Int16Array(keep.length * FIELDS);
  keep.forEach((from, to) => samples.set(run.samples.slice(at(from), at(from + 1)), at(to)));
  // The same odd or even time as the run, so the finish is read the same way.
  const fast = { ...run, samples, time: (keep.length - 1) * EVERY + (run.time % EVERY) };
  assert.deepEqual(checkRun(fast), { ok: true });
});

test("turning and falls are not tested: a car that spins and shrinks anywhere passes", () => {
  const run = honest(SHORT, 2, 5, 0);
  const odd = tampered(run, (s) => {
    for (let i = 20; i < 40; i++) s[at(i, 2)] = (s[at(i, 2)] + (i - 19) * 40) % 1000;
    // The car shrinks on the table at the start and is back: no fall off the edge is required.
    s[at(3, 3)] = 60;
    s[at(4, 3)] = 30;
  });
  assert.deepEqual(checkRun(odd), { ok: true });
});

test("the start is not tested: the first sample may be anywhere", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.deepEqual(checkRun(tampered(run, (s) => (s[at(0)] += 60))), { ok: true });
});

test("the samples are every second step, four numbers each", () => {
  assert.equal(EVERY, 2);
  assert.equal(FIELDS, 4);
});
