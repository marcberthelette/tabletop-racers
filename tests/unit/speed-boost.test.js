// Spec 28-01: the speed boost.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { writeCode } from "../../src/game/code.js";
import { createDrive, surfaceUnder } from "../../src/game/drive.js";
import { readTrackId, surfacesOf, trackId } from "../../src/game/layers.js";
import { createOpponents } from "../../src/game/opponents.js";
import { isLine } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** A road of straights running east, with a boost on the third piece. */
const road = /** @type {Track} */ ({
  cols: 30,
  rows: 3,
  tiles: Array.from({ length: 30 }, (_, x) => ({
    x,
    y: 1,
    type: /** @type {const} */ ("straight"),
    rotation: /** @type {const} */ (90),
    ...(x === 2 && { item: /** @type {const} */ ("boost") }),
  })),
});
const EAST = Math.PI / 2;
const GAS = { left: false, right: false, gas: true, brake: false };
const NONE = { ...GAS, gas: false };
const at = (/** @type {number} */ speed, x = 1.99) => {
  const drive = createDrive({ track: road, car: TOY_CAR, start: { x, y: 1.5, heading: EAST } });
  Object.assign(drive.state, { speed, vx: speed, vy: 0 });
  return drive;
};
const top = TOY_CAR.topSpeed;
const boosted = top * TOY_CAR.boostSpeed;

test("faster: a car at top speed jumps to the boosted top speed", () => {
  const d = at(top);
  d.step(GAS);
  d.step(GAS);
  assert.ok(Math.abs(d.state.speed - boosted) < 1e-9, `${d.state.speed}`);
  assert.equal(d.state.boost, 90);
  assert.deepEqual(surfaceUnder(road, 2.5, 1.5), []);
});

test("ends: 90 steps after the piece the boost is gone and the car slows", () => {
  const d = at(top);
  while (d.state.x < 3) d.step(GAS);
  // The step that left the piece was still on it when it began.
  for (let i = 0; i < 90; i++) d.step(GAS);
  assert.equal(d.state.boost, 0);
  for (let i = 0; i < 90; i++) d.step(GAS);
  assert.ok(Math.abs(d.state.speed - top) < 1e-9, `${d.state.speed}`);
});

test("moving forward jumps without gas; braking, stopped and reversing do not", () => {
  const coasting = at(0.5, 2.2);
  coasting.step(NONE);
  assert.ok(Math.abs(coasting.state.speed - boosted) < 1e-9, `${coasting.state.speed}`);
  const braking = at(0.5, 2.2);
  braking.step({ ...NONE, brake: true });
  assert.ok(braking.state.speed < 0.5);
  const stopped = at(0, 2.2);
  stopped.step(NONE);
  assert.equal(stopped.state.speed, 0);
  const back = at(-0.3, 2.8);
  back.step(NONE);
  assert.ok(back.state.speed > -0.3 && back.state.speed <= 0);
});

test("a longer boost is never shortened", () => {
  const d = at(top, 2.2);
  d.state.boost = 200;
  d.step(GAS);
  assert.ok(d.state.boost >= 199);
});

test("own track: the same code, another id, and it reads back", () => {
  const spiked = {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t, i) =>
      i === 2 ? { ...t, item: /** @type {const} */ ("boost") } : t,
    ),
  };
  const id = /** @type {string} */ (trackId(/** @type {Track} */ (spiked), "laps"));
  assert.equal(id.split(".")[0], writeCode(SHORT_LOOP, "laps"));
  assert.notEqual(id, writeCode(SHORT_LOOP, "laps"));
  assert.notEqual(surfacesOf(id), "");
  const read = readTrackId(id);
  assert.ok(read.ok && read.track.tiles.some((t) => t.item === "boost"));
});

test("computer: a Hard car finishes every built-in loop with a boost on every piece", () => {
  for (const t of TRACKS.filter((t) => t.mode === "laps")) {
    const track = {
      ...t.track,
      tiles: t.track.tiles.map((x) =>
        isLine(x.type) ? x : { ...x, item: /** @type {const} */ ("boost") },
      ),
    };
    const o = createOpponents({
      track,
      mode: "laps",
      laps: 1,
      car: TOY_CAR,
      count: 1,
      level: "hard",
    });
    for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) o.step();
    assert.equal(o.states[0].phase, "finished", t.name);
  }
});
