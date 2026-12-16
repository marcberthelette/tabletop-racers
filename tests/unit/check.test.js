// The server's check of a run (spec 09-02, part b): honest runs, with falls, drifts and grass,
// pass; every kind of fake is refused. Honest runs are driven through the real rules and
// recorded as the game records them.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { CHECK_VERSION, checkRun } from "../../src/game/check.js";
import { onRoad, startPose } from "../../src/game/drive.js";
import { EVERY, FIELDS } from "../../src/game/ghost.js";
import { TRACKS } from "../../src/game/tracks.js";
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

test("the check has a version a stored entry can name", () => {
  assert.ok(Number.isInteger(CHECK_VERSION) && CHECK_VERSION >= 1);
});

test("honest runs pass: every built-in track, with falls, drifts and grass", () => {
  let falls = 0;
  let grass = 0;
  for (const built of TRACKS) {
    for (const seed of [1, 2, 3]) {
      const run = honest(built, built.mode === "laps" ? 2 : 1, seed);
      assert.deepEqual(checkRun(run), { ok: true }, `${built.id} seed ${seed}`);
      for (let i = 0; i < run.samples.length / FIELDS; i++) {
        if (run.samples[at(i, 3)] < 100) falls++;
        if (!onRoad(run.track, run.samples[at(i)] / 100, run.samples[at(i, 1)] / 100)) grass++;
      }
    }
  }
  assert.ok(falls > 0, "some of the honest runs fell off the table");
  assert.ok(grass > 0, "some of the honest runs crossed the grass");
});

test("honest runs pass with no burst at all, and with many", () => {
  assert.deepEqual(checkRun(honest(SHORT, 3, 9, 0)), { ok: true });
  assert.deepEqual(checkRun(honest(SHORT, 1, 10, 60)), { ok: true });
  assert.deepEqual(checkRun(honest(A_TO_B, 1, 11, 80)), { ok: true });
});

test("a run whose time does not fit its samples is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.equal(reason(checkRun({ ...run, time: run.time + 4 })), "length");
  assert.equal(reason(checkRun({ ...run, time: run.time - 4 })), "length");
});

test("a run that ends before the line, or long after it, is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  const n = run.samples.length / FIELDS;
  const cut = run.samples.slice(0, (n - 12) * FIELDS);
  assert.equal(reason(checkRun({ ...run, samples: cut, time: (n - 13) * EVERY })), "laps");
  // The car waits where it finished for a while: the race would have ended before.
  const padded = new Int16Array((n + 10) * FIELDS);
  padded.set(run.samples);
  for (let i = n; i < n + 10; i++) padded.set(run.samples.slice((n - 1) * FIELDS), i * FIELDS);
  assert.equal(reason(checkRun({ ...run, samples: padded, time: (n + 9) * EVERY })), "time");
});

test("a run that does not start where the race starts is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.equal(reason(checkRun(tampered(run, (s) => (s[at(0)] += 60)))), "start");
});

test("a jump from one place to another is refused", () => {
  const run = honest(SHORT, 2, 2, 0);
  const middle = Math.floor(run.samples.length / FIELDS / 2);
  const bad = tampered(run, (s) => {
    for (let i = middle; i < s.length / FIELDS; i++) s[at(i)] += 150;
  });
  assert.equal(reason(checkRun(bad)), "speed");
});

test("a car faster than the car's top speed is refused, even slowly over a long way", () => {
  const run = honest(SHORT, 2, 3, 0);
  // Every sample's step along x is stretched by 8%: no single step is far over, the sum is.
  const bad = tampered(run, (s) => {
    const x0 = s[at(0)];
    const y0 = s[at(0, 1)];
    for (let i = 1; i < s.length / FIELDS; i++) {
      s[at(i)] = Math.round(x0 + (s[at(i)] - x0) * 1.08);
      s[at(i, 1)] = Math.round(y0 + (s[at(i, 1)] - y0) * 1.08);
    }
  });
  assert.equal(reason(checkRun(bad)), "speed");
});

test("a car that is at full speed from the start is refused: it has to speed up", () => {
  const run = honest(SHORT, 1, 4, 0);
  // Squeeze the first two seconds into one: the same places, twice as soon.
  const bad = tampered(run, (s) => {
    const n = s.length / FIELDS;
    const keep = s.slice();
    for (let i = 1; i < n; i++) {
      const j = Math.min(n - 1, i * 2);
      for (let f = 0; f < FIELDS; f++) s[at(i, f)] = keep[at(j, f)];
    }
  });
  assert.equal(reason(checkRun(bad)), "sprint");
});

test("turning faster than the car turns is refused", () => {
  const run = honest(SHORT, 1, 5, 0);
  const bad = tampered(run, (s) => {
    for (let i = 20; i < 40; i++) s[at(i, 2)] = (s[at(i, 2)] + (i - 19) * 40) % 1000;
  });
  assert.equal(reason(checkRun(bad)), "turn");
});

/**
 * A run made by hand: the car leaves the start along `heading` units of a turn, speeding up at the
 * car's own rate to `speed` tiles a second, then holding it, for `samples` samples.
 * @param {{ track: any, mode: any, laps: number }} base @param {number} speed @param {number} count
 * @param {number} [direction] radians, 0 north, clockwise
 */
function drawn(base, speed, count, direction = Math.PI / 2) {
  const start = startPose(base.track, base.mode);
  const samples = new Int16Array(count * FIELDS);
  let velocity = 0;
  let x = start.x;
  let y = start.y;
  for (let i = 0; i < count; i++) {
    samples[i * FIELDS] = Math.round(x * 100);
    samples[i * FIELDS + 1] = Math.round(y * 100);
    samples[i * FIELDS + 2] =
      Math.round(((((start.heading / (2 * Math.PI)) % 1) + 1) % 1) * 1000) % 1000;
    samples[i * FIELDS + 3] = 100;
    velocity = Math.min(speed, velocity + (TOY_CAR.acceleration * 2) / 60);
    x += (Math.sin(direction) * velocity * 2) / 60;
    y -= (Math.cos(direction) * velocity * 2) / 60;
  }
  return { ...base, samples, time: (count - 1) * 2 };
}

test("driving fast over the grass is refused: off the road the top speed is 40%", () => {
  const base = { track: SHORT.track, mode: SHORT.mode, laps: 1 };
  // Straight off the road at 2 tiles a second: fine on the road, too fast on the table.
  assert.equal(reason(checkRun(drawn(base, 2, 60, 0))), "grass");
  // At the grass's own speed the same drive is not refused for its speed.
  assert.notEqual(reason(checkRun(drawn(base, 1.1, 60, 0))), "grass");
});

test("a car that never goes round is refused: every tile is passed in order", () => {
  const base = { track: SHORT.track, mode: SHORT.mode, laps: 1 };
  assert.equal(reason(checkRun(drawn(base, 0, 400))), "laps");
});

test("a fall that does not begin off the table is refused", () => {
  const run = honest(SHORT, 2, 8, 60);
  const n = run.samples.length / FIELDS;
  const i = [...Array(n).keys()].find((k) => run.samples[at(k, 3)] < 100);
  assert.ok(i !== undefined, "this run fell");
  // The car shrinks while still on the table.
  const bad = tampered(run, (s) => {
    s[at(/** @type {number} */ (i) - 1, 3)] = 90;
    s[at(/** @type {number} */ (i), 0)] = 300;
  });
  assert.equal(reason(checkRun(bad)), "fall");
});

test("coming back from a fall anywhere but the last tile passed is refused", () => {
  const run = honest(SHORT, 2, 8, 60);
  const n = run.samples.length / FIELDS;
  let back = -1;
  for (let k = 1; k < n; k++)
    if (run.samples[at(k - 1, 3)] < 100 && run.samples[at(k, 3)] === 100) back = k;
  assert.ok(back > 0, "this run fell and came back");
  const bad = tampered(run, (s) => {
    for (let k = back; k < n; k++) s[at(k)] += 100;
  });
  assert.equal(reason(checkRun(bad)), "respawn");
});

test("a ghost cut short or padded with a different length is refused", () => {
  const run = honest(SHORT, 1, 1, 0);
  assert.equal(reason(checkRun({ ...run, samples: run.samples.slice(0, -FIELDS) })), "length");
  assert.equal(reason(checkRun({ ...run, samples: new Int16Array(0) })), "length");
});

test("a run with fewer laps than it says is refused", () => {
  const run = honest(SHORT, 2, 1, 0);
  assert.notEqual(reason(checkRun({ ...run, laps: 3 })), "ok");
});

test("the samples are every second step, four numbers each", () => {
  assert.equal(EVERY, 2);
  assert.equal(FIELDS, 4);
});
