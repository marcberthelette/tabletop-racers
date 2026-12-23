// Spec 23-05: eight places behind the line.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { touching } from "../../src/game/collision.js";
import { onRoad, startPose } from "../../src/game/drive.js";
import { GRID_PLACES, freeLap, gridPose, startPlace } from "../../src/game/grid.js";
import { createOpponents } from "../../src/game/opponents.js";
import { COUNTDOWN, createRace, hud } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, TRACKS } from "../../src/game/tracks.js";
import { autopilot } from "../autopilot.js";

const LAPS = TRACKS.filter((t) => t.mode === "laps");
const PLACES = Array.from({ length: GRID_PLACES }, (_, i) => i);
/** @param {import("../../src/game/track.js").Track} track */
const pathOf = (track) => {
  const found = checkTrack(track, "laps");
  assert.ok(found.ok);
  return found.path;
};
/** @param {import("../../src/game/track.js").Track} track @param {number} [place] */
const race = (track, place, laps = 1) =>
  createRace({ track, mode: "laps", laps, car: TOY_CAR, place });

test("on every built-in lap track no two of 8 places touch, and every centre is on the road", () => {
  assert.equal(GRID_PLACES, 8);
  for (const { name, track } of LAPS) {
    const cars = PLACES.map((n) => ({
      ...gridPose(pathOf(track), n),
      key: n,
      vx: 0,
      vy: 0,
      length: TOY_CAR.length,
      width: TOY_CAR.width,
      solid: true,
    }));
    cars.forEach((a, i) => {
      assert.ok(onRoad(track, a.x, a.y), `${name}: place ${i} is off the road`);
      for (const b of cars.slice(i + 1)) assert.ok(!touching(a, b), `${name}: ${i}, ${b.key}`);
    });
  }
});

test("places follow the road back round a curve, staggered in two columns", () => {
  const rack = TRACKS.find((t) => t.name === "Toast rack");
  assert.ok(rack);
  const path = pathOf(rack.track);
  assert.equal(path[path.length - 1].type, "curve", "there is a curve before the start tile");
  const start = startPose(rack.track, "laps");
  assert.ok(Math.abs(gridPose(path, 7).heading - start.heading) > 0.3, "the back place turned");
  const [first, second] = [gridPose(path, 0), gridPose(path, 1)];
  const [fx, fy] = [Math.sin(start.heading), -Math.cos(start.heading)];
  const along = (/** @type {typeof first} */ p) => (p.x - start.x) * fx + (p.y - start.y) * fy;
  const side = (/** @type {typeof first} */ p) => (p.x - start.x) * -fy + (p.y - start.y) * fx;
  assert.ok(Math.abs(along(first)) < 1e-9 && Math.abs(along(second) + 0.2) < 1e-9);
  assert.ok(Math.abs(side(first) + 0.1) < 1e-9 && Math.abs(side(second) - 0.1) < 1e-9);
});

test("the first crossing from place 7 counts no lap and shows no message; the next lap counts", () => {
  for (const { name, track } of LAPS) {
    const r = race(track, 7);
    const back = { x: r.state.car.x, y: r.state.car.y };
    assert.deepEqual(back, (({ x, y }) => ({ x, y }))(gridPose(r.path, 7)));
    for (let i = 0; i < 60 * 300 && r.state.phase !== "finished"; i++) {
      r.step(autopilot(r));
      assert.equal(hud(r.state).message, "", name);
    }
    assert.equal(r.state.phase, "finished", name);
    assert.equal(r.state.lapTimes.length, 1, name);
    assert.ok(r.state.time > 120, `${name}: a full lap was driven`);
  }
});

test("a first crossing made by a push stays silent too", () => {
  const r = race(LAPS[0].track, 1);
  for (let i = 0; i < COUNTDOWN; i++) r.step(autopilot(r));
  const { heading } = r.state.car;
  r.push({ dx: 0.3 * Math.sin(heading), dy: -0.3 * Math.cos(heading), dvx: 0, dvy: 0 });
  assert.equal(r.state.lap, 0);
  assert.equal(hud(r.state).message, "");
});

test("computer cars take the other places, front to back, and all finish", () => {
  for (const { name, track } of LAPS) {
    const setup = { track, mode: /** @type {const} */ ("laps"), laps: 1, car: TOY_CAR };
    const cars = createOpponents({ ...setup, count: 3, level: "medium", playerPlace: 2 });
    const path = pathOf(track);
    assert.deepEqual(
      cars.states.map(({ car }) => [car.x, car.y, car.heading]),
      [0, 1, 3].map((n) => {
        const p = gridPose(path, n);
        return [p.x, p.y, p.heading];
      }),
      name,
    );
    for (let i = 0; i < 60 * 300 && cars.states.some((s) => s.phase !== "finished"); i++) {
      cars.step();
    }
    assert.ok(
      cars.states.every((s) => s.phase === "finished"),
      name,
    );
  }
});

test("no place, and A to B whatever the place: today's start", () => {
  const { track } = LAPS[0];
  const start = startPose(track, "laps");
  assert.deepEqual([race(track).state.car.x, race(track).state.car.y], [start.x, start.y]);
  const b = { track: A_TO_B, mode: /** @type {const} */ ("aToB"), laps: 1, car: TOY_CAR };
  assert.deepEqual(createRace({ ...b, place: 99 }).state.car, createRace(b).state.car);
  const cars = { ...b, count: 3, level: /** @type {const} */ ("easy") };
  assert.deepEqual(
    createOpponents({ ...cars, playerPlace: 99 }).states,
    createOpponents(cars).states,
  );
});

test("a place out of range throws", () => {
  const { track } = LAPS[0];
  for (const n of [-1, 8, 1.5]) {
    assert.throws(() => race(track, n));
    assert.throws(() => gridPose(pathOf(track), n));
  }
  const cars = { track, mode: /** @type {const} */ ("laps"), laps: 1, car: TOY_CAR };
  for (const playerPlace of [-1, 3]) {
    assert.throws(() => createOpponents({ ...cars, count: 2, level: "easy", playerPlace }));
  }
});

/** A lap track with only these tiles of its race order, and the line, as waypoints. */
function onlyWaypoints(/** @type {number[]} */ keep) {
  const { track } = LAPS[0];
  const path = pathOf(track);
  const at = keep.map((i) => (i + path.length) % path.length);
  return pathOf({
    ...track,
    tiles: track.tiles.map((t) => {
      const i = path.indexOf(t);
      return i === 0 || at.includes(i) ? t : { ...t, skip: true };
    }),
  });
}

test("a free lap: every waypoint between the backmost car and the line (spec 23-06)", () => {
  const behind = onlyWaypoints([-1]);
  assert.equal(freeLap(behind, 3), true, "place 3 stands on the tile before the line");
  assert.equal(freeLap(behind, 1), false, "place 1 stands on the start tile");
  assert.equal(freeLap(onlyWaypoints([]), 1), true, "no waypoint but the line");
  assert.equal(freeLap(onlyWaypoints([3]), 3), false);
  assert.equal(freeLap(onlyWaypoints([3, -1]), 3), false);
  assert.equal(freeLap(pathOf(LAPS[0].track), 3), false);
});

test("the player's place: front, back, a random draw, and front on a free lap (spec 23-06)", () => {
  const path = pathOf(LAPS[0].track);
  const at = (/** @type {"front" | "back" | "random"} */ start, draw = 0, p = path) =>
    startPlace({ start, count: 3, path: p, random: () => draw });
  assert.equal(at("front"), 0);
  assert.equal(at("back"), 3);
  assert.deepEqual(
    [0, 0.25, 0.5, 0.99].map((draw) => at("random", draw)),
    [0, 1, 2, 3],
  );
  assert.equal(at("back", 0, onlyWaypoints([-1])), 0);
  assert.equal(at("random", 0.99, onlyWaypoints([-1])), 0);
});
