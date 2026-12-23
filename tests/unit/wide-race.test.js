// Spec 22-02: driving, progress, falls, run checks, computer cars and live races over wide pieces.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { checkRun } from "../../src/game/check.js";
import { onRoad } from "../../src/game/drive.js";
import { createRecorder } from "../../src/game/ghost.js";
import { createRemotes } from "../../src/game/liverace.js";
import { OPPONENT_LEVELS, createOpponents } from "../../src/game/opponents.js";
import { centre, footprint } from "../../src/game/pieces.js";
import { createRace, respawnPose } from "../../src/game/race.js";
import { checkTrack } from "../../src/game/track.js";
import { WIDE_LAP, mirrored, turned } from "../wide.js";

/** @typedef {import("../../src/game/track.js").Tile} Tile */

const checked = checkTrack(WIDE_LAP, "laps");
assert.ok(checked.ok);
const { path, links } = checked;
/** The place of the first piece of a type in the race order. @param {string} type */
const placeOf = (type) => path.findIndex((t) => t.type === type);

/** The middle of the road, round the lap, without the pieces left out. @param {number[]} [without] */
const middle = (without = []) =>
  path.flatMap((tile, i) => {
    if (without.includes(i)) return [];
    const list = centre(tile);
    const forward = links[i].in?.dir === (2 + tile.rotation / 90) % 4;
    return forward ? list : list.reverse();
  });

/** Carry a car along the points, a step at each. @param {{ x: number, y: number }[]} points */
function carried(points) {
  const race = createRace({ track: WIDE_LAP, mode: "laps", laps: 1, car: TOY_CAR });
  while (race.state.phase === "countdown")
    race.step({ left: false, right: false, gas: false, brake: false });
  // Round to the line, along it and just past: the lap starts and ends half way over the line.
  for (const p of [...points, ...middle().slice(0, 30)]) {
    // Moving fast enough to reach the next point in the step, so the line is seen to be crossed.
    const { car } = race.state;
    const [vx, vy] = [(p.x - car.x) * 60, (p.y - car.y) * 60];
    Object.assign(car, { vx, vy, speed: Math.hypot(vx, vy), heading: Math.atan2(vx, -vy) });
    race.step({ left: false, right: false, gas: false, brake: false });
  }
  return race.state;
}

test("wide is road: 0.7 from the middle of a wide straight is road, 0.8 is not", () => {
  const track = {
    cols: 12,
    rows: 8,
    tiles: [
      {
        x: 2,
        y: 2,
        type: /** @type {const} */ ("wideStraight"),
        rotation: /** @type {const} */ (0),
      },
    ],
  };
  for (const side of [-1, 1]) {
    assert.ok(onRoad(track, 3 + side * 0.7, 2.5));
    assert.ok(!onRoad(track, 3 + side * 0.8, 2.5));
  }
});

test("wide is road: every point of the middle of the lap is on the road, mirrored and turned too", () => {
  for (const track of [WIDE_LAP, mirrored(WIDE_LAP), turned(WIDE_LAP)]) {
    const check = checkTrack(track, "laps");
    assert.ok(check.ok);
    for (const tile of check.path) {
      for (const p of centre(tile).slice(1, -1)) assert.ok(onRoad(track, p.x, p.y), tile.type);
    }
  }
});

test("a lap through every new piece counts, one that leaves a wide piece out does not", () => {
  assert.equal(carried(middle().slice(1)).lap, 1);
  // Kept off every cell of the piece: touching one is passing it.
  const cells = footprint(path[placeOf("wideCurve")]);
  // A carried car lags a hair behind its point, so keep a margin from the piece.
  const near = (/** @type {number} */ d, /** @type {number} */ e) => (/** @type {number[]} */ c) =>
    cells.some((q) => q.x === Math.floor(c[0] + d) && q.y === Math.floor(c[1] + e));
  const around = middle()
    .slice(1)
    .filter((p) => ![-0.2, 0, 0.2].some((d) => [-0.2, 0, 0.2].some((e) => near(d, e)([p.x, p.y]))));
  assert.equal(carried(around).lap, 0);
});

test("computer cars: every level drives the lap to the finish without falling", () => {
  for (const track of [WIDE_LAP, mirrored(WIDE_LAP)]) {
    for (const level of OPPONENT_LEVELS) {
      const cars = createOpponents({
        track,
        mode: "laps",
        laps: 2,
        car: TOY_CAR,
        count: 3,
        level,
      });
      let fell = false;
      for (let i = 0; i < 60 * 120 && cars.states.some((s) => s.phase !== "finished"); i++) {
        cars.step();
        fell ||= cars.states.some((s) => s.car.falling);
      }
      assert.ok(!fell, `${level} fell`);
      assert.deepEqual(
        cars.states.map((s) => s.phase),
        ["finished", "finished", "finished"],
        level,
      );
    }
  }
});

test("run check: the recorded lap is a time, and is not with a piece cut out", () => {
  const cars = createOpponents({
    track: WIDE_LAP,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "medium",
  });
  const recorder = createRecorder();
  const [state] = cars.states;
  while (state.phase !== "finished") {
    cars.step();
    recorder.record(state);
  }
  const samples = recorder.samples(state.time);
  assert.ok(samples);
  const run = { track: WIDE_LAP, mode: /** @type {const} */ ("laps"), laps: 1, time: state.time };
  assert.deepEqual(checkRun({ ...run, samples }), { ok: true });

  const cells = footprint(path[placeOf("wideCurve")]);
  const cut = samples.slice();
  for (let i = 4; i < cut.length; i += 4) {
    const x = Math.floor(cut[i] / 100);
    const y = Math.floor(cut[i + 1] / 100);
    // Somewhere else instead: a jump straight over would be read as passing through.
    if (cells.some((c) => c.x === x && c.y === y)) cut.set([0, 0], i);
  }
  assert.equal(checkRun({ ...run, samples: cut }).ok, false);
});

test("a fall after a wide piece: the car comes back on its road, facing onwards", () => {
  for (const type of ["wideCurve", "wideStraight", "widen", "innerTurn", "outerTurn"]) {
    const at = placeOf(type);
    const place = respawnPose(path, "laps", at + 1);
    assert.ok(onRoad(WIDE_LAP, place.x, place.y), type);
    assert.ok(
      footprint(path[at]).some((c) => c.x === Math.floor(place.x) && c.y === Math.floor(place.y)),
    );
    // A short way ahead is nearer the next piece than a short way behind.
    const next = centre(path[at + 1])[12];
    const ahead = { x: place.x + Math.sin(place.heading), y: place.y - Math.cos(place.heading) };
    const behind = { x: place.x - Math.sin(place.heading), y: place.y + Math.cos(place.heading) };
    assert.ok(
      Math.hypot(ahead.x - next.x, ahead.y - next.y) <
        Math.hypot(behind.x - next.x, behind.y - next.y),
      type,
    );
  }
});

test("live race: another car is placed by whichever cell of a piece it is on", () => {
  const remotes = createRemotes(path);
  let n = 0;
  let last = 0;
  for (const p of middle().slice(1)) {
    remotes.add("a", { x: Math.round(p.x * 100), y: Math.round(p.y * 100), h: 0, f: 100 }, n++);
    const now = remotes.progress("a");
    assert.ok(now >= last || now >= path.length, `${last} then ${now}`);
    last = now;
  }
  assert.ok(last >= path.length - 1, String(last));
});
