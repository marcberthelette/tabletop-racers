// Spec 32-11: racing a split road: either way counts, falls, computer cars, run check, standings.
import assert from "node:assert/strict";
import test from "node:test";
import { CARS } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRemotes, positionOf, progressOf } from "../../src/game/liverace.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { createRace, nextTiles } from "../../src/game/race.js";
import { roadLine } from "../../src/game/road.js";
import { checkTrack } from "../../src/game/track.js";
import { sideRoute } from "../../src/game/ways.js";
import { follow } from "../autopilot.js";
import { SIDE_JOIN_LAP, SPLIT_LAP } from "../junctions.js";

const car = CARS[0];
const COAST = { left: false, right: false, gas: false, brake: false };

/** @param {import("../../src/game/track.js").Track} [track] */
const start = (track = SPLIT_LAP, laps = 1) => {
  const r = createRace({ track, mode: "laps", laps, car });
  while (r.state.phase === "countdown") r.step(COAST);
  return r;
};

/** @typedef {ReturnType<typeof start>} Race */

/** The points of the road by the straight way, or by the side way. @param {Race} r */
const lines = (r, track = SPLIT_LAP) => {
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  const side = sideRoute(check);
  return [roadLine(r.path, "laps").line, roadLine(side.path, "laps", side.links).line];
};

/** Drive until the race is over or `while_` answers false, recorded. @param {Race} r */
const drive = (
  r,
  /** @type {() => import("../../src/game/drive.js").Controls} */ pilot,
  /** @type {() => boolean} */ while_ = () => true,
  /** @type {ReturnType<typeof createRecorder>} */ recorder = createRecorder(),
) => {
  recorder.record(r.state);
  for (let i = 0; i < 6000 && r.state.phase !== "finished" && while_(); i++) {
    r.step(pilot());
    recorder.record(r.state);
  }
  return recorder;
};

/** @param {Race} r @param {ReturnType<typeof createRecorder>} recorder */
const run = (r, recorder, track = SPLIT_LAP) => {
  assert.equal(r.state.phase, "finished");
  return {
    track,
    mode: /** @type {const} */ ("laps"),
    laps: r.state.laps,
    time: r.state.time,
    samples: /** @type {Int16Array} */ (recorder.samples(r.state.time)),
  };
};

/** @param {{ x: number, y: number }[]} list */
const cells = (list) => list.map((t) => `${t.x},${t.y}`).sort();
const on = (/** @type {Race} */ r) => `${Math.floor(r.state.car.x)},${Math.floor(r.state.car.y)}`;

/** Set the car on a point, at rest, and take one step. @param {Race} r */
const put = (r, /** @type {number} */ x, /** @type {number} */ y) => {
  Object.assign(r.state.car, { x, y, speed: 0, vx: 0, vy: 0 });
  r.step(COAST);
};

test("either way: a lap by each counts, and the run is accepted", () => {
  for (const track of [SPLIT_LAP, SIDE_JOIN_LAP]) {
    for (const way of [0, 1]) {
      const r = start(track, 2);
      const recorder = drive(r, follow(r, lines(r, track)[way]));
      assert.equal(r.state.lap, 2, `way ${way}`);
      assert.deepEqual(checkRun(run(r, recorder, track)), { ok: true }, `way ${way}`);
    }
  }
});

test("both ways' next pieces are awaited until one is finished, then the join", () => {
  const r = start();
  assert.deepEqual(cells(nextTiles(r)), ["4,2"]);
  drive(r, follow(r, lines(r)[0]), () => on(r) !== "3,4");
  assert.deepEqual(cells(nextTiles(r)), ["3,5", "4,4"]);
  put(r, 4.5, 4.5);
  put(r, 5.5, 4.5);
  assert.deepEqual(cells(nextTiles(r)), ["6,4"]);
});

test("half and half: part of each way does not count the join", () => {
  const r = start();
  drive(r, follow(r, lines(r)[0]), () => on(r) !== "3,4");
  const split = r.state.next;
  put(r, 4.5, 4.5);
  // Across to the side way's end: its first pieces were never passed.
  put(r, 5.5, 5.5);
  put(r, 6.5, 5.5);
  put(r, 6.5, 4.5);
  assert.equal(r.state.next, split + 1, "still waiting for the second straight piece");
  // Turn back and take the side way from its start.
  for (const [x, y] of [
    [3.5, 5.5],
    [4.5, 5.5],
    [5.5, 5.5],
    [6.5, 5.5],
    [6.5, 4.5],
  ]) {
    put(r, x, y);
  }
  assert.deepEqual(cells(nextTiles(r)), ["7,4"]);
  assert.equal(r.state.way, 0);
});

test("run check: a car that cuts across the split is refused", () => {
  const r = start();
  const straight = lines(r)[0];
  // Leaves out the two middle pieces of the straight way, over the table between the roads.
  const cut = straight.filter((p) => !(Math.floor(p.y) === 4 && p.x > 4.2 && p.x < 5.8));
  const recorder = createRecorder();
  drive(r, follow(r, cut), () => r.state.missedUntil === 0 && on(r) !== "6,4", recorder);
  put(r, 3.5, 4.5);
  assert.equal(r.state.lap, 0);
  const samples = /** @type {Int16Array} */ (recorder.samples(r.state.time - 1));
  const refused = checkRun({
    track: SPLIT_LAP,
    mode: "laps",
    laps: 1,
    time: r.state.time - 1,
    samples,
  });
  assert.equal(refused.ok, false);
});

test("respawn: a fall on the side way brings the car back there, and it may finish", () => {
  const r = start();
  const pilot = follow(r, lines(r)[1]);
  const recorder = drive(r, pilot, () => on(r) !== "5,5");
  assert.equal(r.state.way, 1);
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
  assert.deepEqual([r.state.car.x, r.state.car.y], [5.5, 5.5]);
  assert.equal(r.state.car.heading, Math.PI / 2);
  drive(r, pilot, () => true, recorder);
  assert.deepEqual(checkRun(run(r, recorder)), { ok: true });
});

test("computer: three cars at every level take both ways and all finish", () => {
  for (const track of [SPLIT_LAP, SIDE_JOIN_LAP]) {
    for (const level of OPPONENT_LEVELS) {
      const cars = createOpponents({ track, mode: "laps", laps: 3, car, count: 3, level });
      const ways = cars.states.map(() => new Set());
      for (let i = 0; i < 20_000; i++) {
        cars.step();
        cars.states.forEach((s, slot) => {
          // Which road it is on where the two are a tile apart.
          const x = Math.floor(s.car.x);
          if (x === 4 || x === 5) {
            const y = Math.floor(s.car.y);
            if (y === 4 || y === 5) ways[slot].add(`${s.lap}:${y - 4}`);
          }
        });
      }
      cars.states.forEach((s, slot) => {
        assert.equal(s.phase, "finished", level);
        for (let lap = 0; lap < 3; lap++) {
          assert.ok(ways[slot].has(`${lap}:${(slot + lap) % 2}`), `${level} ${slot} ${lap}`);
        }
      });
    }
  }
});

test("standings: a friend driving the side way keeps advancing, waypoints removed or not", () => {
  const cut = {
    ...SPLIT_LAP,
    tiles: SPLIT_LAP.tiles.map((t) => (t.x === 7 ? { ...t, skip: true } : t)),
  };
  for (const track of [SPLIT_LAP, cut]) {
    for (const way of [0, 1]) {
      const r = start(track, 2);
      const remotes = createRemotes(r.path, Infinity, r.sides);
      remotes.join("friend");
      let at = 0;
      let before = 0;
      const pilot = follow(r, lines(r, track)[way]);
      drive(r, () => {
        if (r.state.time % 6 === 0) {
          remotes.add("friend", positionOf(r.state.car, r.state.time), (at += 100));
          const reached = remotes.progress("friend");
          assert.ok(reached >= before - 1, `${reached} after ${before}, way ${way}`);
          const own = progressOf(r.state, r.path.length, r.sides);
          // Removed waypoints make one step of up to four, a sample earlier or later.
          assert.ok(Math.abs(reached - own) <= 4, `${reached} is not ${own}, way ${way}`);
          before = reached;
        }
        return pilot();
      });
      assert.ok(before >= r.path.length * 2 - 2, String(before));
    }
  }
});
