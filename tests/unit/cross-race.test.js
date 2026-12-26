// Spec 32-07: racing through a cross: each pass in its turn, falls, computer cars and the run check.
import assert from "node:assert/strict";
import test from "node:test";
import { CARS } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { createRecorder } from "../../src/game/ghost.js";
import { freeLap, gridPose } from "../../src/game/grid.js";
import { createRemotes, positionOf, progressOf } from "../../src/game/liverace.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { createRace, nextTiles } from "../../src/game/race.js";
import { autopilot, waypoints } from "../autopilot.js";
import { EIGHT, eightFrom } from "../crosses.js";

/** The first piece awaited, or null: there is one outside a split road. @param {any} r */
const nextTile = (r) => nextTiles(r)[0] ?? null;

const car = CARS[0];
const COAST = { left: false, right: false, gas: false, brake: false };

/** @param {import("../../src/game/track.js").Track} [track] */
const start = (track = EIGHT, laps = 1) => {
  const r = createRace({ track, mode: "laps", laps, car });
  while (r.state.phase === "countdown") r.step(COAST);
  return r;
};

/** @typedef {ReturnType<typeof start>} Race */

/** The passes of the cross in the race order. @param {Race} r */
const passes = (r) =>
  r.path.flatMap((t, i) => (/** @type {any} */ (t).type === "cross" ? [i] : []));

/** Set the car on a point, at rest, and take one step. @param {Race} r */
const put = (r, /** @type {number} */ x, /** @type {number} */ y) => {
  Object.assign(r.state.car, { x, y, speed: 0, vx: 0, vy: 0 });
  r.step(COAST);
};

/** Drive until the race is over or `while_` answers false, recorded. @param {Race} r */
const drive = (
  r,
  /** @type {(race: Race) => import("../../src/game/drive.js").Controls} */ pilot,
  /** @type {() => boolean} */ while_ = () => true,
  /** @type {ReturnType<typeof createRecorder>} */ recorder = createRecorder(),
) => {
  recorder.record(r.state);
  for (let i = 0; i < 6000 && r.state.phase !== "finished" && while_(); i++) {
    r.step(pilot(r));
    recorder.record(r.state);
  }
  return recorder;
};

/** @param {Race} r @param {ReturnType<typeof createRecorder>} recorder */
const run = (r, recorder, track = EIGHT) => {
  assert.equal(r.state.phase, "finished");
  return {
    track,
    mode: /** @type {const} */ ("laps"),
    laps: r.state.laps,
    time: r.state.time,
    samples: /** @type {Int16Array} */ (recorder.samples(r.state.time)),
  };
};

/** Cells from the line round the north-east loop, through the cross, turning off north. */
const TURN_OFF = [
  [5, 1],
  [5, 2],
  [5, 3],
  [4, 3],
  [3, 3],
  [3, 2],
  [3, 1],
  [4, 1],
  [5, 1],
].map(([x, y]) => ({ x, y }));

test("both passes: driven in order, two laps count, and the run is accepted", () => {
  const r = start(EIGHT, 2);
  const seen = new Set();
  const recorder = drive(r, (race) => {
    seen.add(race.state.next);
    return autopilot(race);
  });
  assert.equal(r.state.lap, 2);
  for (const i of passes(r)) assert.ok(seen.has(i + 1), "each pass was counted");
  assert.deepEqual(checkRun(run(r, recorder)), { ok: true });
});

test("turn off: skipping a loop at the cross does not count the lap, in the game or the check", () => {
  const r = start();
  const pilot = waypoints(r, TURN_OFF);
  const recorder = drive(r, pilot, () => r.state.missedUntil === 0);
  assert.equal(r.state.lap, 0);
  assert.equal(r.state.next, passes(r)[0] + 1, "still waiting for the piece after the first pass");
  const time = r.state.time;
  const samples = /** @type {Int16Array} */ (recorder.samples(time));
  assert.deepEqual(checkRun({ track: EIGHT, mode: "laps", laps: 1, time, samples }), {
    ok: false,
    reason: "tiles",
  });
});

/** The eight with every piece between the two passes no longer a waypoint. */
const CUT = (() => {
  const between = new Set(["2,3", "1,3", "1,4", "1,5", "2,5", "3,5", "3,4"]);
  return {
    ...EIGHT,
    tiles: EIGHT.tiles.map((t) => (between.has(`${t.x},${t.y}`) ? { ...t, skip: true } : t)),
  };
})();

test("the second pass counts only once the car has left the cross", () => {
  const r = start(CUT);
  const [first, second] = passes(r);
  r.state.next = first;
  put(r, 3.5, 3.5);
  assert.equal(r.state.next, second);
  for (let i = 0; i < 5; i++) put(r, 3.5, 3.5);
  assert.equal(r.state.next, second, "still on the cross");
  put(r, 2.5, 3.5);
  put(r, 3.5, 3.5);
  assert.equal(r.state.next, second + 1);
});

test("run check: with no waypoint between the passes, resting on the cross is not both", () => {
  const r = start(CUT);
  // Round the north-east loop, onto the cross, and straight on north to the line.
  const recorder = drive(r, waypoints(r, TURN_OFF), () => r.state.missedUntil === 0);
  assert.equal(r.state.next, passes(r)[1]);
  assert.equal(r.state.lap, 0);
  const samples = /** @type {Int16Array} */ (recorder.samples(r.state.time));
  assert.equal(r.state.lap, 0);
  assert.equal(
    checkRun({ track: CUT, mode: "laps", laps: 1, time: r.state.time, samples }).ok,
    false,
  );
});

test("respawn: after the second pass the car faces the second road's way, and may finish", () => {
  const r = start();
  const [, second] = passes(r);
  const recorder = drive(r, autopilot, () => r.state.next !== second + 1);
  assert.equal(nextTile(r), r.path[second + 1]);
  Object.assign(r.state.car, { x: -1, speed: 0, vx: 0, vy: 0 });
  drive(
    r,
    () => COAST,
    () => !r.state.car.falling,
    recorder,
  );
  drive(
    r,
    () => COAST,
    () => r.state.car.falling,
    recorder,
  );
  assert.deepEqual([r.state.car.x, r.state.car.y, r.state.car.heading], [3.5, 3.5, 0]);
  assert.equal(r.state.next, second + 1);
  drive(r, autopilot, () => true, recorder);
  assert.deepEqual(checkRun(run(r, recorder)), { ok: true });
});

test("computer: three cars at every level finish an eight", () => {
  for (const level of OPPONENT_LEVELS) {
    const cars = createOpponents({ track: EIGHT, mode: "laps", laps: 2, car, count: 3, level });
    for (let i = 0; i < 20_000; i++) cars.step();
    for (const state of cars.states) assert.equal(state.phase, "finished", level);
  }
});

test("standings: a friend's laps and place are right through both passes", () => {
  for (const track of [EIGHT, CUT]) {
    const r = start(track, 2);
    const remotes = createRemotes(r.path);
    remotes.join("friend");
    let at = 0;
    let before = 0;
    drive(r, (race) => {
      if (race.state.time % 6 === 0) {
        remotes.add("friend", positionOf(race.state.car, race.state.time), (at += 100));
        const reached = remotes.progress("friend");
        assert.ok(reached >= before - 1, `${reached} after ${before}`);
        assert.ok(Math.abs(reached - progressOf(race.state, race.path.length)) <= 8);
        before = reached;
      }
      return autopilot(race);
    });
    assert.ok(before >= r.path.length * 2 - 2, String(before));
  }
});

test("grid: a place on a cross behind the line counts as its later pass", () => {
  // The line just north of the cross: the second place back stands on it.
  const track = eightFrom(3, 2);
  const line = track.tiles.find((t) => t.type === "startFinish");
  assert.ok(line);
  line.rotation = 0;
  const r = createRace({ track, mode: "laps", laps: 1, car });
  const place = 3;
  const at = gridPose(r.path, place);
  assert.deepEqual([Math.floor(at.x), Math.floor(at.y)], [3, 3]);
  // Everything between the line and the first pass removed: the car is still a loop short, as it
  // stands on the later pass, not the first.
  const early = new Set(["3,1", "4,1", "5,1", "5,2", "5,3", "4,3"]);
  const cut = {
    ...track,
    tiles: track.tiles.map((t) => (early.has(`${t.x},${t.y}`) ? { ...t, skip: true } : t)),
  };
  const path = createRace({ track: cut, mode: "laps", laps: 1, car }).path;
  assert.equal(freeLap(path, place), false);
});
