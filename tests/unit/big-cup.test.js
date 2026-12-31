// Spec 38-01 and issue 539: the juice pitcher is 1.1 tiles across, drawn and solid.
import assert from "node:assert/strict";
import test from "node:test";
import { TOY_CAR } from "../../src/game/cars.js";
import { createObjects, CUP_RADIUS } from "../../src/game/objects.js";
import { createOpponents } from "../../src/game/opponents.js";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { TRACKS } from "../../src/game/tracks.js";
import { THEMES } from "../../src/game/worlds.js";
import { pitchersBeside } from "../beside.js";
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

test("1.1 across, one number for the shape and the rule", () => {
  assert.equal(CUP_RADIUS, 0.55);
  assert.deepEqual(SPOT_TYPES.find((t) => t.type === "cup")?.circles, [[0, 0, CUP_RADIUS]]);
});

test("hit and clear: a car 0.54 from the middle bounces, at 0.56 it does not", () => {
  assert.equal(pushed(0.54), true);
  assert.equal(pushed(0.56), false);
});

test("drawn: every theme has a pitcher whose body is as wide as it is solid", () => {
  for (const { id } of THEMES) {
    const folder = `worlds/${id === "classic" ? "breakfast" : id}`;
    const text = artText(folder, "cup.svg");
    assert.equal(frame(text).viewBox, "-0.8 -0.8 1.6 1.6", folder);
    assert.equal(frame(text).width, 409.6, folder);
    // Pixel art is squares, with no circle to measure.
    if (id === "pixel") continue;
    assert.ok(
      elements(text).some((e) => e.name === "circle" && +e.attributes.r === CUP_RADIUS),
      folder,
    );
  }
});

test("pitchers beside every piece: a computer car still finishes", () => {
  const spots = pitchersBeside(LOOP);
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
