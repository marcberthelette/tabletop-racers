import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import {
  MAX_STEPS,
  createRecorder,
  ghostLabel,
  ghostShown,
  nextGhost,
  isFaster,
  poseAt,
  readGhost,
  readSamples,
  writeGhost,
} from "../../src/game/ghost.js";
import { FALL_STEPS, GONE_STEPS, createRace } from "../../src/game/race.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { autopilot } from "../autopilot.js";

const EGG_CUP = TRACKS[2].track;
const NONE = { left: false, right: false, gas: false, brake: false };

/** Race to the finish, recording as the game does. @param {import("../../src/game/track.js").Track} track @param {"laps" | "aToB"} mode @param {number} laps */
function recorded(track, mode, laps, drive = autopilot) {
  const r = createRace({ track, mode, laps, car: TOY_CAR });
  const rec = createRecorder();
  /** @type {{ x: number, y: number, heading: number, scale: number }[]} */
  const truth = [];
  while (r.state.phase !== "finished") {
    r.step(drive(r));
    if (r.state.phase !== "countdown") {
      rec.record(r.state);
      truth.push({ ...r.state.car, scale: r.state.car.scale ?? 1 });
    }
    assert.ok(r.state.time < MAX_STEPS, "never finished");
  }
  const samples = rec.samples(r.state.time);
  assert.ok(samples);
  return { r, samples, time: r.state.time, truth };
}

test("the whole run: a 3-lap ghost is where the car was, within a hundredth of a tile", () => {
  // A track the test driver takes without touching a post: a bounce falls between two samples.
  const { samples, time, truth } = recorded(EGG_CUP, "laps", 3);
  const ghost = { time, samples };
  assert.equal(samples.length / 4, Math.floor(time / 2) + 1);
  // truth[n] is the car at race step n; step 0 is "Go".
  for (let step = 0; step <= time; step += 2) {
    const pose = poseAt(ghost, step);
    assert.ok(pose, `step ${step}`);
    const car = truth[step];
    assert.ok(Math.abs(pose.x - car.x) <= 0.01 && Math.abs(pose.y - car.y) <= 0.01, `step ${step}`);
  }
  // Between two samples it is halfway: close to where the car really was.
  for (let step = 1; step < time; step += 2) {
    const pose = poseAt(ghost, step);
    assert.ok(pose);
    const car = truth[step];
    assert.ok(Math.hypot(pose.x - car.x, pose.y - car.y) < 0.03, `step ${step}`);
  }
  assert.equal(poseAt(ghost, time + 1), null, "gone after the finish");
  assert.equal(poseAt(ghost, time + 600), null);
});

test("a run longer than 10 minutes is not recorded, but ten minutes exactly is", () => {
  const state = /** @type {any} */ ({
    phase: "racing",
    time: 0,
    car: { x: 1, y: 1, heading: 0, scale: 1 },
  });
  const run = (/** @type {number} */ to) => {
    const rec = createRecorder();
    for (let t = 0; t <= to; t++) {
      state.time = t;
      rec.record(state);
    }
    return rec.samples(to);
  };
  assert.ok(run(MAX_STEPS));
  assert.equal(run(MAX_STEPS + 1), null);
  assert.equal(run(MAX_STEPS + 10), null);
});

test("falls replay: the ghost shrinks, spins and comes back as the car did", () => {
  const r = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  const rec = createRecorder();
  /** @type {number[]} */
  const scales = [];
  const step = (/** @type {any} */ input) => {
    r.step(input);
    if (r.state.phase !== "countdown") {
      rec.record(r.state);
      scales.push(r.state.car.scale ?? 1);
    }
  };
  while (r.state.phase === "countdown") step(NONE);
  // Face south from the bottom row and drive off the table, then wait out the fall and the return.
  Object.assign(r.state.car, { x: 3.2, y: 4.6, heading: Math.PI });
  for (let i = 0; i < 600 && !r.state.car.falling; i++) step({ ...NONE, gas: true });
  assert.equal(r.state.car.falling, true, "fell");
  for (let i = 0; i < FALL_STEPS + GONE_STEPS + 10; i++) step(NONE);
  const time = r.state.time;
  const ghost = { time, samples: /** @type {Int16Array} */ (rec.samples(time)) };
  assert.ok(ghost.samples);
  const sizes = [];
  for (let s = 2; s <= time; s += 2) sizes.push(poseAt(ghost, s)?.scale ?? -1);
  assert.ok(Math.min(...sizes) <= 0.02, "shrank to nothing");
  assert.equal(sizes.at(-1), 1, "full size again");
  for (let s = 2; s <= time; s += 2) {
    assert.ok(Math.abs((poseAt(ghost, s)?.scale ?? -1) - (scales[s] ?? 1)) <= 0.01, `step ${s}`);
  }
});

test("the shorter way round: heading between 0.99 and 0.01 of a turn is drawn through 0", () => {
  const near = (/** @type {number} */ a, /** @type {number} */ b) =>
    Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.01;
  const pack = (/** @type {number[][]} */ rows) =>
    Int16Array.from(rows.flatMap(([x, y, h, s]) => [x, y, h, s]));
  const ghost = {
    time: 2,
    samples: pack([
      [100, 100, 990, 100],
      [200, 100, 10, 100],
    ]),
  };
  const mid = poseAt(ghost, 1);
  assert.ok(mid);
  assert.ok(near(mid.heading, 0), String(mid.heading));
  assert.ok(Math.abs(mid.x - 1.5) < 1e-9 && Math.abs(mid.y - 1) < 1e-9);
});

test("only faster replaces it: 40.00 s stays against 42.00 s, 39.00 s takes over", () => {
  assert.equal(isFaster(null, 3000), true, "the first run is kept");
  assert.equal(isFaster({ time: 2400 }, 2520), false);
  assert.equal(isFaster({ time: 2400 }, 2400), false, "a tie changes nothing");
  assert.equal(isFaster({ time: 2400 }, 2340), true);
});

test("an entry: written and read back; edited or broken ones are no ghost", () => {
  const samples = Int16Array.from([100, 200, 300, 100, 150, 200, 310, 100]);
  const text = writeGhost({ time: 2, samples }, 7);
  const read = readGhost(text);
  assert.equal(read.kind, "ghost");
  if (read.kind !== "ghost") return;
  assert.equal(read.time, 2);
  assert.equal(read.raced, 7);
  assert.deepEqual([...read.samples], [...samples]);

  /** @param {object} patch */
  const edit = (patch) => readGhost(JSON.stringify({ ...JSON.parse(text), ...patch })).kind;
  assert.equal(edit({ v: 2 }), "newer");
  assert.equal(edit({ v: 99 }), "newer");
  assert.equal(edit({ v: 0 }), "broken");
  assert.equal(edit({ time: 4 }), "broken", "time must match the samples");
  assert.equal(edit({ time: 0 }), "broken");
  assert.equal(edit({ time: 2.5 }), "broken");
  assert.equal(edit({ time: "2" }), "broken");
  assert.equal(edit({ samples: "!!!" }), "broken");
  assert.equal(edit({ samples: 5 }), "broken");
  assert.equal(edit({ samples: "AAAA" }), "broken", "not a whole number of samples");
  assert.equal(edit({ owner: 3 }), "broken");
  assert.equal(edit({ raced: -1 }), "broken");
  assert.equal(edit({ time: MAX_STEPS + 2 }), "broken");
  for (const bad of ["", "nope", "null", "[]", "7", '{"v":1}']) {
    assert.equal(readGhost(bad).kind, "broken", bad);
  }
});

test("never in the way: a race steps the same with a ghost being played beside it", () => {
  const ghost = recorded(SHORT_LOOP, "laps", 1);
  const alone = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  const beside = createRace({ track: SHORT_LOOP, mode: "laps", laps: 1, car: TOY_CAR });
  for (let i = 0; i < 4000 && beside.state.phase !== "finished"; i++) {
    alone.step(autopilot(alone));
    beside.step(autopilot(beside));
    poseAt({ time: ghost.time, samples: ghost.samples }, beside.state.time);
    assert.deepEqual(beside.state, alone.state);
  }
  assert.equal(beside.state.phase, "finished");
});

test("an A to B run is kept and read back like a lap run", () => {
  const a = recorded(A_TO_B, "aToB", 1);
  const read = readGhost(writeGhost({ time: a.time, samples: a.samples }, 1));
  assert.equal(read.kind, "ghost");
});

test("the samples of a run, as sent to the server, fit its time or are refused", () => {
  const time = 5;
  const samples = new Int16Array([1, 2, 3, 100, 4, 5, 6, 100, 7, 8, 9, 100]);
  const text = JSON.parse(writeGhost({ time, samples }, 0)).samples;
  assert.deepEqual(readSamples(text, time), samples);
  assert.equal(readSamples(text, 7), null, "a time with more samples");
  assert.equal(readSamples(text, 1), null, "a time with fewer samples");
  assert.equal(readSamples("not base64!", time), null);
  assert.equal(readSamples(/** @type {any} */ (12), time), null);
  assert.equal(readSamples(text, MAX_STEPS + 1), null, "longer than the longest run");
});

test("the Ghost button steps through two choices, or three once a leaderboard ghost is picked", () => {
  assert.equal(nextGhost("own", false), "off");
  assert.equal(nextGhost("off", false), "own");
  assert.equal(nextGhost("board", true), "own");
  assert.equal(nextGhost("own", true), "off");
  assert.equal(nextGhost("off", true), "board");
  // A choice the race cannot honour (the leaderboard one with no ghost picked) starts the cycle.
  assert.equal(nextGhost("board", false), "own");
});

test("a race draws one ghost at most: the one chosen, if the race has it", () => {
  assert.equal(ghostShown({ choice: "board", board: true, own: true }), "board");
  assert.equal(ghostShown({ choice: "board", board: false, own: true }), null);
  assert.equal(ghostShown({ choice: "own", board: true, own: true }), "own");
  assert.equal(ghostShown({ choice: "own", board: true, own: false }), null);
  for (const board of [true, false]) {
    for (const own of [true, false]) assert.equal(ghostShown({ choice: "off", board, own }), null);
  }
});

test("the Ghost button says Off, Personal best, or the picked racer's name", () => {
  assert.equal(ghostLabel({ choice: "off", boardName: "Sam" }), "Ghost: Off");
  assert.equal(ghostLabel({ choice: "own", boardName: "Sam" }), "Ghost: Personal best");
  assert.equal(ghostLabel({ choice: "board", boardName: "Sam" }), "Ghost: Sam");
  assert.equal(ghostLabel({ choice: "board", boardName: null }), "Ghost: Personal best");
});
