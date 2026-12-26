// Spec 32-09: the cross in the builder's rules and step by step.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, turn } from "../../src/game/builder.js";
import { guide, placeStart } from "../../src/game/guide.js";
import { EIGHT } from "../crosses.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** @param {Track} track */
const open = (track) => {
  const found = guide(track);
  assert.equal(found.state, "open");
  return /** @type {Extract<ReturnType<typeof guide>, { state: "open" }>} */ (found);
};

/** @param {Track} track @param {string[]} cells */
const without = (track, ...cells) => ({
  ...track,
  tiles: track.tiles.filter((t) => !cells.includes(`${t.x},${t.y}`)),
});

test("a tap leaves a cross as it is", () => {
  assert.equal(turn(EIGHT, 3, 3), EIGHT);
});

test("step by step offers a cross where a straight fits, and goes on past it", () => {
  const start = /** @type {Track} */ (placeStart(emptyTrack(), 4, 3));
  const cross = open(start).choices.find((c) => c.tile.type === "cross");
  assert.ok(cross, "a cross is offered");
  assert.deepEqual([cross.tile.x, cross.tile.y], [5, 3]);
  const after = open(cross.track);
  assert.equal(after.end.dir, 1);
  assert.deepEqual(after.next, [{ x: 6, y: 3 }]);
});

test("step by step goes straight through a cross already placed", () => {
  // The eight up to its second pass: the road arrives from the south and runs on north.
  const found = open(without(EIGHT, "3,2", "3,1"));
  assert.equal(found.end.dir, 0);
  assert.deepEqual(found.next, [{ x: 3, y: 2 }]);
});

test("step by step closes the eight", () => {
  let track = without(EIGHT, "3,1");
  const last = open(track).choices.find((c) => guide(c.track).state === "closed");
  assert.ok(last, "the closing piece is offered");
  assert.equal(last.tile.type, "curve");
});

/** A loop through a cross that leaves its north-south arms joining nothing. @type {Track} */
const SHORT = {
  cols: 12,
  rows: 8,
  tiles: /** @type {[number, number, string, number][]} */ ([
    [4, 1, "startFinish", 90],
    [5, 1, "curve", 90],
    [5, 2, "straight", 0],
    [5, 3, "curve", 180],
    [4, 3, "straight", 90],
    [3, 3, "cross", 0],
    [2, 3, "curve", 270],
    [2, 2, "straight", 0],
    [2, 1, "curve", 0],
    [3, 1, "straight", 90],
  ]).map(([x, y, type, rotation]) => ({
    x,
    y,
    type: /** @type {any} */ (type),
    rotation: /** @type {any} */ (rotation),
  })),
};

test("step by step: a closed road with an arm unused is not closed, and is never offered", () => {
  assert.notEqual(guide(SHORT).state, "closed");
  const found = open(without(SHORT, "3,1"));
  for (const choice of found.choices) assert.notEqual(guide(choice.track).state, "closed");
  assert.ok(!found.choices.some((c) => c.tile.type === "straight"), "it would close the loop");
});
