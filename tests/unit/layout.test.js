import assert from "node:assert/strict";
import test from "node:test";
import { fit, toScreen, toWorld } from "../../src/game/layout.js";
import { WORLD } from "../../src/game/world.js";
import { mulberry32 } from "../../src/game/rng.js";

test("a tall screen fits the field by width and centres it up and down", () => {
  const view = fit(WORLD.width * 10, WORLD.height * 10 + 100);
  assert.equal(view.scale, 10);
  assert.equal(view.x, 0);
  assert.equal(view.y, 50);
});

test("a wide screen fits the field by height and centres it left and right", () => {
  const view = fit(WORLD.width * 10 + 100, WORLD.height * 10);
  assert.equal(view.scale, 10);
  assert.equal(view.x, 50);
  assert.equal(view.y, 0);
});

test("screen and world positions convert back and forth", () => {
  const view = fit(390, 844);
  const screen = toScreen(view, 2.5, 7);
  const world = toWorld(view, screen.x, screen.y);
  assert.ok(Math.abs(world.x - 2.5) < 1e-9 && Math.abs(world.y - 7) < 1e-9);
});

test("the random numbers repeat for a seed and stay in [0, 1)", () => {
  const a = mulberry32(5);
  const b = mulberry32(5);
  for (let i = 0; i < 100; i++) {
    const n = a();
    assert.equal(n, b());
    assert.ok(n >= 0 && n < 1);
  }
});
