// Spec 30-02: the open table, and spills wherever they lie.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive, surfaceUnder } from "../../src/game/drive.js";
import { createOpponents } from "../../src/game/opponents.js";
import { isLine } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/spots.js").SpotName} SpotName */
/** @typedef {import("../../src/game/spots.js").Spot} Spot */

/** A road of straights running east along the middle row. */
const road = (/** @type {Partial<Track>} */ more = {}, length = 12) =>
  /** @type {Track} */ ({
    cols: length,
    rows: 3,
    tiles: Array.from({ length }, (_, x) => ({
      x,
      y: 1,
      type: /** @type {const} */ ("straight"),
      rotation: /** @type {const} */ (90),
    })),
    ...more,
  });
/** A spot of this type every `gap` tiles along the road, from x = 3. */
const spilt = (/** @type {SpotName} */ type, /** @type {number} */ gap = 1, length = 12, y = 1.5) =>
  road(
    {
      spots: Array.from({ length: Math.floor((length - 3) / gap) }, (_, i) => ({
        type,
        x: 3 + i * gap,
        y,
      })),
    },
    length,
  );
const EAST = { heading: Math.PI / 2 };
const GAS = { left: false, right: false, gas: true, brake: false };
/** A car at top speed just short of the spills. */
const fast = (/** @type {Track} */ track, x = 2.4, y = 1.5) => {
  const drive = createDrive({ track, car: TOY_CAR, start: { x, y, ...EAST } });
  Object.assign(drive.state, { speed: TOY_CAR.topSpeed, vx: TOY_CAR.topSpeed, vy: 0 });
  return drive;
};
const drive = (/** @type {ReturnType<typeof fast>} */ d, /** @type {number} */ steps, c = GAS) => {
  for (let i = 0; i < steps; i++) d.step(c);
};
const share = (/** @type {ReturnType<typeof fast>} */ d) => d.state.speed / TOY_CAR.topSpeed;

test("surfaceUnder names the spill kinds at a point, never cereal or a cup", () => {
  /** @type {Spot[]} */
  const spots = [
    { type: "honey-s", x: 3.5, y: 1.5 },
    { type: "milk-s", x: 3.5, y: 1.5 },
    { type: "cereal-l", x: 6, y: 1.5 },
    { type: "cup", x: 8, y: 1.5 },
  ];
  const track = road({ spots });
  assert.deepEqual(surfaceUnder(track, 3.5, 1.5).sort(), ["honey", "milk"]);
  assert.deepEqual(surfaceUnder(track, 6, 1.5), []);
  assert.deepEqual(surfaceUnder(track, 8, 1.5), []);
  assert.deepEqual(surfaceUnder(track, 1.5, 1.5), []);
  assert.deepEqual(surfaceUnder(road(), 3.5, 1.5), []);
});

test("honey: after a second a car does at most 55%, braking down and not at once", () => {
  const d = fast(spilt("honey-l", 1, 20));
  drive(d, 12);
  assert.ok(share(d) > 0.7, `${share(d)} after a fifth of a second`);
  drive(d, 48);
  assert.ok(share(d) <= 0.55 + 1e-9, `${share(d)}`);
});

test("crumbs: top speed 80%", () => {
  const d = fast(spilt("crumbs-l", 0.5, 20));
  drive(d, 120);
  assert.ok(Math.abs(share(d) - 0.8) < 1e-9, `${share(d)}`);
});

test("slide: the same turn slides further on milk and juice than on a clean road", () => {
  const turn = { left: false, right: true, gas: true, brake: false };
  for (const type of /** @type {const} */ (["milk-l", "juice-l"])) {
    const wet = fast(spilt(type));
    const dry = fast(road());
    wet.state.x = dry.state.x = 2.6;
    drive(wet, 15, turn);
    drive(dry, 15, turn);
    assert.ok(
      wet.state.slide > 1.25 * dry.state.slide,
      `${type}: ${wet.state.slide} against ${dry.state.slide}`,
    );
  }
});

test("open table: off the road a car has the road's top speed; a classic track still 40%", () => {
  const off = (/** @type {Track} */ track) => {
    const d = fast(track, 2.4, 2.6);
    drive(d, 90);
    return share(d);
  };
  assert.ok(Math.abs(off(road({ open: true })) - 1) < 1e-9);
  assert.ok(Math.abs(off(road()) - 0.4) < 1e-9);
});

test("spill off the road: honey half over the road holds 55% on either side of the edge", () => {
  // The road's lane is y 1.25 to 1.75: a honey puddle round y 2 is half on it.
  const track = spilt("honey-l", 1, 20, 2);
  for (const y of [1.7, 1.9]) {
    const d = fast(track, 3, y);
    drive(d, 90);
    assert.ok(share(d) <= 0.55 + 1e-9, `${y}: ${share(d)}`);
  }
  // Beside it, unchanged.
  const beside = fast(track, 3, 1.3);
  drive(beside, 90);
  assert.equal(surfaceUnder(track, 3, 0.6).length, 0);
  assert.ok(Math.abs(share(beside) - 1) < 1e-9, `${share(beside)}`);
});

test("off road, the lowest top speed holds: crumbs there change nothing", () => {
  const with_ = fast(spilt("crumbs-l", 0.5, 12, 2.5), 3, 2.5);
  const without = fast(road(), 3, 2.5);
  drive(with_, 60);
  drive(without, 60);
  assert.deepEqual(with_.state, without.state);
});

test("computer: each built-in loop with each spill on every piece is finished on Hard", () => {
  for (const type of /** @type {const} */ (["honey-m", "milk-m", "juice-s", "crumbs-l"])) {
    for (const t of TRACKS.filter((t) => t.mode === "laps")) {
      const spots = t.track.tiles
        .filter((x) => !isLine(x.type))
        .map((x) => ({ type, x: x.x + 0.5, y: x.y + 0.5 }));
      const o = createOpponents({
        track: { ...t.track, spots },
        mode: "laps",
        laps: 1,
        car: TOY_CAR,
        count: 1,
        level: "hard",
      });
      for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) o.step();
      assert.equal(o.states[0].phase, "finished", `${type} ${t.name}`);
    }
  }
});
