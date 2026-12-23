import assert from "node:assert/strict";
import test from "node:test";
import { fit } from "../../src/game/camera.js";

// The spectator's view (spec 15-09): the whole track with a margin of one tile on each side.
test("fit: the whole box with a tile each side is centred and as large as the screen allows", () => {
  const box = { x: 2, y: 3, cols: 6, rows: 2 };
  // Wide screen for this box: the width decides.
  assert.deepEqual(fit(800, 600, box), { scale: 100, x: -100, y: -100 });
  // Short and wide: the height decides.
  assert.deepEqual(fit(1600, 400, box), { scale: 100, x: 300, y: -200 });
});
