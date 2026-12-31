// Spec 38-01 and issue 539: the juice cup is 0.5 tile across, drawn and solid.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createObjects, CUP_RADIUS } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { TRACKS } from "../../src/game/tracks.js";
import { THEMES } from "../../src/game/worlds.js";
import { artText, elements, frame } from "../art.js";

const LOOP = TRACKS[1].track;
const straight = /** @type {typeof LOOP.tiles[number]} */ (
  LOOP.tiles.find((t) => t.type === "straight")
);

/** Whether a car going north, its left side `gap` tiles east of the cup's middle, is pushed. */
function pushed(/** @type {number} */ gap) {
  const cup = /** @type {const} */ ({ type: "cup", x: 2, y: 2 });
  const objects = createObjects({ ...LOOP, spots: [cup] }, "laps", TOY_CAR);
  let hit = false;
  const state = { x: cup.x + gap + TOY_CAR.width / 2, y: cup.y + 1, heading: 0, speed: 1 };
  const car = {
    state: /** @type {any} */ ({ ...state, vx: 0, vy: -1, air: 0, falling: false }),
    push: () => void (hit = true),
  };
  for (let i = 0; i < 120; i++) {
    objects.step([car]);
    car.state.y -= 1 / 60;
  }
  return hit;
}

test("0.5 across, one number for the shape and the rule", () => {
  assert.equal(CUP_RADIUS, 0.25);
  assert.deepEqual(SPOT_TYPES.find((t) => t.type === "cup")?.circles, [[0, 0, CUP_RADIUS]]);
});

test("hit and clear: a car 0.24 from the middle bounces, at 0.26 it does not", () => {
  assert.equal(pushed(0.24), true);
  assert.equal(pushed(0.26), false);
});

test("drawn: every theme's cup is today's, a third of its frame larger by 25/12", () => {
  for (const { id } of THEMES) {
    const folder = `worlds/${id === "classic" ? "breakfast" : id}`;
    const text = artText(folder, "cup.svg");
    assert.equal(frame(text).viewBox, "-0.425 -0.425 0.85 0.85", folder);
    assert.equal(frame(text).width, 217.6, folder);
    assert.deepEqual(elements(text)[1], {
      name: "g",
      attributes: { transform: "scale(2.0833333)" },
    });
  }
});

test("cups side by side: computer cars still finish with a pair on every piece", () => {
  const spots = LOOP.tiles
    .filter((t) => t.type === "straight")
    .flatMap((t) => [
      { type: /** @type {const} */ ("cup"), x: t.x + 0.5, y: t.y + 0.5 },
      {
        type: /** @type {const} */ ("cup"),
        x: t.x + (t.rotation % 180 === 0 ? 1 : 0.5),
        y: t.y + (t.rotation % 180 === 0 ? 0.5 : 1),
      },
    ]);
  assert.ok(straight && spots.length > 1);
  const track = { ...LOOP, spots };
  const o = createOpponents({
    track,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "hard",
  });
  const objects = createObjects(track, "laps", TOY_CAR);
  const cars = [{ state: o.states[0].car, push: (/** @type {any} */ by) => o.push(0, by) }];
  for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) {
    o.step();
    if (o.states[0].phase === "racing") objects.step(cars);
  }
  assert.equal(o.states[0].phase, "finished");
});

test("cups side by side across the road: a computer car goes round both", () => {
  const spots = [-0.25, 0.25].map((dx) => ({
    type: /** @type {const} */ ("cup"),
    x: straight.x + 0.5 + (straight.rotation % 180 === 0 ? dx : 0),
    y: straight.y + 0.5 + (straight.rotation % 180 === 0 ? 0 : dx),
  }));
  const track = { ...LOOP, spots };
  const o = createOpponents({
    track,
    mode: "laps",
    laps: 1,
    car: TOY_CAR,
    count: 1,
    level: "hard",
  });
  const objects = createObjects(track, "laps", TOY_CAR);
  const cars = [{ state: o.states[0].car, push: (/** @type {any} */ by) => o.push(0, by) }];
  let nearest = Infinity;
  for (let i = 0; i < 60 * 180 && o.states[0].phase !== "finished"; i++) {
    o.step();
    if (o.states[0].phase === "racing") objects.step(cars);
    const { x, y } = o.states[0].car;
    for (const c of spots) nearest = Math.min(nearest, Math.hypot(x - c.x, y - c.y));
  }
  assert.equal(o.states[0].phase, "finished");
  // Outside the pair: its middle is never over a cup.
  assert.ok(nearest > CUP_RADIUS, `${nearest}`);
});
