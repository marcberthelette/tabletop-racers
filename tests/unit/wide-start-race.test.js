// Spec 25-02: racing over the wide start/finish.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { touching } from "../../src/game/collision.js";
import { onRoad, startPose } from "../../src/game/drive.js";
import { GRID_PLACES, gridPose } from "../../src/game/grid.js";
import { createRemotes } from "../../src/game/liverace.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { footprint } from "../../src/game/pieces.js";
import { createRace, poseOn } from "../../src/game/race.js";
import { STEP, checkTrack, linksOf } from "../../src/game/track.js";
import { recorded } from "../recorded.js";
import { wideStartLoop } from "../wide.js";

const RUNS = /** @type {const} */ ([0, 90, 180, 270]);
const NONE = { left: false, right: false, gas: false, brake: false };

/** @param {(typeof RUNS)[number]} run */
function parts(run) {
  const track = wideStartLoop(run);
  const check = checkTrack(track, "laps");
  assert.ok(check.ok);
  const [dx, dy] = STEP[run / 90];
  return { track, path: check.path, dx, dy };
}

/**
 * A lap's points down one side of the road: the middle of the start, every other piece's cells in
 * turn, and over the line again. `side` is how far right of the middle it crosses.
 * @param {(typeof RUNS)[number]} run @param {number} side
 */
function around(run, side) {
  const { path, dx, dy } = parts(run);
  const [x, y] = footprint(path[0]).reduce(
    ([a, b], c) => [a + (c.x + 0.5) / 2, b + (c.y + 0.5) / 2],
    [0, 0],
  );
  const line = (/** @type {number} */ on) => ({
    x: x - dy * side + dx * on,
    y: y + dx * side + dy * on,
  });
  const rest = path
    .slice(1)
    .map((t) => ({ x: footprint(t)[0].x + 0.5, y: footprint(t)[0].y + 0.5 }));
  return [line(0.3), ...rest, line(-0.3), line(0.3)];
}

/** Carry a car from point to point, a step at each. @param {(typeof RUNS)[number]} run @param {number} side */
function carried(run, side) {
  const race = createRace({ track: wideStartLoop(run), mode: "laps", laps: 1, car: TOY_CAR });
  while (race.state.phase === "countdown") race.step(NONE);
  for (const p of around(run, side)) {
    const { car } = race.state;
    const [vx, vy] = [(p.x - car.x) * 60, (p.y - car.y) * 60];
    Object.assign(car, { vx, vy, speed: Math.hypot(vx, vy), heading: Math.atan2(vx, -vy) });
    race.step(NONE);
  }
  return race.state;
}

test("the car starts in the middle of the wide road, on the line", () => {
  for (const run of RUNS) {
    const { track, path } = parts(run);
    const cells = footprint(path[0]);
    const pose = startPose(track, "laps");
    assert.equal(pose.x, (cells[0].x + cells[1].x) / 2 + 0.5);
    assert.equal(pose.y, (cells[0].y + cells[1].y) / 2 + 0.5);
  }
});

test("either side: a lap counts when the line is crossed on either cell", () => {
  for (const run of RUNS) {
    for (const side of [-0.6, 0.6]) assert.equal(carried(run, side).lap, 1, `${run} ${side}`);
  }
});

test("live race: another car's lap counts on either cell of the line", () => {
  for (const side of [-0.6, 0.6]) {
    const { track, path } = parts(0);
    // A removed waypoint: the other cars are then counted by the line (spec 21-02).
    const cut = path.map((t, i) => (i === 1 ? { ...t, skip: true } : t));
    const remotes = createRemotes(cut);
    let n = 0;
    for (const p of [startPose(track, "laps"), ...around(0, side)]) {
      remotes.add("a", { x: Math.round(p.x * 100), y: Math.round(p.y * 100), h: 0, f: 100 }, n++);
    }
    assert.ok(remotes.progress("a") >= path.length, `${side}: ${remotes.progress("a")}`);
  }
});

test("run check: a recorded lap on a wide start is a time", () => {
  for (const run of RUNS) {
    const track = wideStartLoop(run);
    const got = recorded(track, "laps", 2);
    assert.deepEqual(checkRun({ track, mode: "laps", ...got }), { ok: true }, String(run));
  }
});

test("grid: eight places on the road behind the line, none touching", () => {
  for (const run of RUNS) {
    const { track, path, dx, dy } = parts(run);
    const start = startPose(track, "laps");
    const { length, width } = TOY_CAR;
    const cars = Array.from({ length: GRID_PLACES }, (_, i) => ({
      ...gridPose(path, i),
      ...{ key: i, vx: 0, vy: 0, length, width, solid: true },
    }));
    cars.forEach((a, i) => {
      assert.ok(onRoad(track, a.x, a.y), `${run}: place ${i} is off the road`);
      assert.ok((a.x - start.x) * dx + (a.y - start.y) * dy <= 0.01, `${run}: ${i} is ahead`);
      for (const b of cars.slice(i + 1)) assert.ok(!touching(a, b), `${run}: ${i} touches`);
    });
  }
});

test("computer cars: every level finishes the wide start laps without falling", () => {
  for (const run of RUNS) {
    for (const level of OPPONENT_LEVELS) {
      for (const playerPlace of [undefined, 1]) {
        const cars = createOpponents({
          track: wideStartLoop(run),
          mode: "laps",
          laps: 2,
          car: TOY_CAR,
          count: 3,
          level,
          playerPlace,
        });
        let fell = false;
        for (let i = 0; i < 60 * 120 && cars.states.some((s) => s.phase !== "finished"); i++) {
          cars.step();
          fell ||= cars.states.some((s) => s.car.falling);
        }
        assert.ok(!fell, `${run} ${level} fell`);
        assert.ok(
          cars.states.every((s) => s.phase === "finished" && s.lap === 2),
          `${run} ${level}`,
        );
      }
    }
  }
});

test("a fall before any other piece: back on the start, facing the race direction", () => {
  for (const run of RUNS) {
    const { path, dx, dy, track } = parts(run);
    const place = poseOn(path[0], linksOf(path, "laps")[0]);
    const start = startPose(track, "laps");
    assert.ok(Math.hypot(place.x - start.x, place.y - start.y) < 0.05, String(run));
    assert.ok(Math.sin(place.heading) * dx - Math.cos(place.heading) * dy > 0.99, String(run));
  }
});
