// Spec 27-02: honey and crumbs slow a car, milk and juice make it slide.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createDrive, surfaceUnder } from "../../src/game/drive.js";
import { createOpponents } from "../../src/game/opponents.js";
import { isLine } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/items.js").Item} Item */

/** A road of straights running east, with this item on every piece from the third on. */
const road = (/** @type {Item=} */ item, length = 12) =>
  /** @type {Track} */ ({
    cols: length,
    rows: 3,
    tiles: Array.from({ length }, (_, x) => ({
      x,
      y: 1,
      type: /** @type {const} */ ("straight"),
      rotation: /** @type {const} */ (90),
      ...(item && x >= 2 && { item }),
    })),
  });
const EAST = { heading: Math.PI / 2 };
const GAS = { left: false, right: false, gas: true, brake: false };
/** A car at top speed just short of the item. */
const fast = (/** @type {Track} */ track) => {
  const drive = createDrive({ track, car: TOY_CAR, start: { x: 1.9, y: 1.5, ...EAST } });
  Object.assign(drive.state, { speed: TOY_CAR.topSpeed, vx: TOY_CAR.topSpeed, vy: 0 });
  return drive;
};
const drive = (/** @type {ReturnType<typeof fast>} */ d, /** @type {number} */ steps, c = GAS) => {
  for (let i = 0; i < steps; i++) d.step(c);
};

test("surfaceUnder names the four surfaces, on the road only", () => {
  for (const item of /** @type {const} */ (["honey", "milk", "juice", "crumbs"])) {
    assert.equal(surfaceUnder(road(item), 3.5, 1.5), item);
  }
  assert.equal(surfaceUnder(road("cereal"), 3.5, 1.5), null);
  assert.equal(surfaceUnder(road("honey"), 3.5, 1.1), null);
  assert.equal(surfaceUnder(road("honey"), 1.5, 1.5), null);
  assert.equal(surfaceUnder(road(), 3.5, 1.5), null);
});

test("honey: after a second a car does at most 55%, braking down and not at once", () => {
  const d = fast(road("honey", 20));
  drive(d, 6);
  assert.ok(d.state.speed > 0.8 * TOY_CAR.topSpeed, `${d.state.speed} after a tenth of a second`);
  drive(d, 54);
  assert.ok(d.state.speed <= 0.55 * TOY_CAR.topSpeed + 1e-9, `${d.state.speed}`);
});

test("crumbs: top speed 80%", () => {
  const d = fast(road("crumbs", 20));
  drive(d, 120);
  assert.ok(Math.abs(d.state.speed - 0.8 * TOY_CAR.topSpeed) < 1e-9, `${d.state.speed}`);
});

test("slide: the same turn slides further on milk than on a clean road", () => {
  const turn = { left: false, right: true, gas: true, brake: false };
  for (const item of /** @type {const} */ (["milk", "juice"])) {
    const wet = fast(road(item));
    const dry = fast(road());
    wet.state.x = dry.state.x = 2.1;
    drive(wet, 15, turn);
    drive(dry, 15, turn);
    assert.ok(
      wet.state.slide > 1.25 * dry.state.slide,
      `${item}: ${wet.state.slide} against ${dry.state.slide}`,
    );
  }
});

test("off road: beside a honey piece a car drives as off any road", () => {
  const beside = (/** @type {Track} */ track) => {
    const d = createDrive({ track, car: TOY_CAR, start: { x: 2.2, y: 1.1, ...EAST } });
    drive(d, 90);
    return d.state;
  };
  assert.deepEqual(beside(road("honey")), beside(road()));
});

test("computer: each built-in loop with each surface everywhere is finished on Hard", () => {
  for (const item of /** @type {const} */ (["honey", "milk", "juice", "crumbs"])) {
    for (const t of TRACKS.filter((t) => t.mode === "laps")) {
      const track = {
        ...t.track,
        tiles: t.track.tiles.map((x) => (isLine(x.type) ? x : { ...x, item })),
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
      assert.equal(o.states[0].phase, "finished", `${item} ${t.name}`);
    }
  }
});
