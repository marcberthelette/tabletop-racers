// Spec 32-13: the junction in the builder's rules.
import assert from "node:assert/strict";
import test from "node:test";
import { flip, place, turn } from "../../src/game/builder.js";
import { guide } from "../../src/game/guide.js";
import { checkTrack } from "../../src/game/track.js";
import { SPLIT_LAP } from "../junctions.js";

test("step by step does not build a grid with a junction, finished or not", () => {
  assert.deepEqual(guide(SPLIT_LAP), { state: "other" });
  const open = { ...SPLIT_LAP, tiles: SPLIT_LAP.tiles.slice(0, 8) };
  assert.ok(open.tiles.some((t) => t.type === "junction"));
  assert.deepEqual(guide(open), { state: "other" });
});

test("two ways built by hand: drop two junctions, turn and flip them, and the track races", () => {
  const without = {
    ...SPLIT_LAP,
    tiles: SPLIT_LAP.tiles.filter((t) => t.type !== "junction"),
  };
  assert.equal(checkTrack(without, "laps").ok, false);
  let built = turn(place(without, 3, 4, "junction"), 3, 4);
  built = place(built, 6, 4, "junction");
  for (let i = 0; i < 3; i++) built = turn(built, 6, 4);
  built = flip(built, 6, 4);
  assert.equal(checkTrack(built, "laps").ok, true);
});
