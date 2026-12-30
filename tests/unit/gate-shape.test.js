// Where a gate stands (spec 36-06).
import assert from "node:assert/strict";
import { test } from "node:test";
import { FINISH_SHAPE, GATE_SHAPE, LEAN, gateShape } from "../../src/game/gate-shape.js";
import { GATE_MARGIN, finishLine } from "../../src/game/gates.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";
import { checkTrack } from "../../src/game/track.js";

const near = (/** @type {number} */ a, /** @type {number} */ b) =>
  assert.ok(Math.abs(a - b) < 1e-9);

test("the bar hangs from its feet by the lean: its top and bottom edges at the gate's heights", () => {
  for (const shape of [GATE_SHAPE, FINISH_SHAPE]) {
    const { feet, bar } = gateShape({ x: 4, y: 3, dx: 0, dy: 1, half: 0.4 }, shape);
    assert.deepEqual(
      feet.map((f) => [+f.x.toFixed(3), f.y]),
      [
        [3.6, 3],
        [4.4, 3],
      ],
    );
    near(bar.x, 3.6 + LEAN.x * shape.top);
    near(bar.y, 3 + LEAN.y * shape.top);
    near(bar.across.x, 0.8);
    near(bar.across.y, 0);
    near(bar.down.x, -LEAN.x * (shape.top - shape.bottom));
    near(bar.down.y, -LEAN.y * (shape.top - shape.bottom));
  }
});

test("the finish banner stands at the middle of its piece, across the race, as wide as the road", () => {
  for (const { name, track, mode } of TRACKS) {
    const road = checkTrack(track, mode);
    assert.ok(road.ok, name);
    const line = finishLine(road, mode);
    const piece = mode === "laps" ? road.path[0] : /** @type {any} */ (road.path.at(-1));
    assert.ok(line.x > piece.x && line.y > piece.y, name);
    near(Math.abs(line.dx) + Math.abs(line.dy), 1);
    const wide = piece.type.startsWith("wide");
    near(line.half, (wide ? 0.75 : 0.25) + GATE_MARGIN);
  }
  const short = checkTrack(SHORT_LOOP, "laps");
  assert.ok(short.ok);
  // Short loop's start/finish runs west from (3, 4).
  assert.deepEqual(finishLine(short, "laps"), {
    x: 3.5,
    y: 4.5,
    dx: -1,
    dy: 0,
    half: 0.25 + GATE_MARGIN,
  });
});
