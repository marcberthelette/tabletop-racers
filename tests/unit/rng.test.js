import assert from "node:assert/strict";
import test from "node:test";
import { mulberry32 } from "../../src/game/rng.js";

test("the random numbers repeat for a seed and stay in [0, 1)", () => {
  const a = mulberry32(5);
  const b = mulberry32(5);
  for (let i = 0; i < 100; i++) {
    const n = a();
    assert.equal(n, b());
    assert.ok(n >= 0 && n < 1);
  }
});
