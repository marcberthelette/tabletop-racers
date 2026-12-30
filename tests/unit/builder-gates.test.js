// Choosing checkpoint gates in the builder (spec 36-07).
import assert from "node:assert/strict";
import test from "node:test";
import {
  gateMarks,
  gatesAdded,
  markAt,
  move,
  sameEdit,
  sameTiles,
  toggleGate,
  turn,
} from "../../src/game/builder.js";
import { gatesOf } from "../../src/game/gates.js";
import { writeLayers } from "../../src/game/layers.js";
import { SHORT_LOOP } from "../../src/game/tracks.js";
import { SPLIT_LAP } from "../junctions.js";

/** @typedef {typeof SHORT_LOOP} Track */
const numbered = (/** @type {Track} */ track) =>
  gateMarks(track, "laps").flatMap((m) => (m.number ? [[m.place, m.number]] : []));
const toggle = (/** @type {Track} */ track, /** @type {number} */ place) => {
  const done = toggleGate(track, "laps", place);
  assert.ok(done.ok, `place ${place}`);
  return done.track;
};

test("a new loop shows the default gates, numbered in race order, and a mark on every other seam", () => {
  assert.deepEqual(numbered(SHORT_LOOP), [
    [4, 1],
    [8, 2],
    [12, 3],
    [16, 4],
  ]);
  const marks = gateMarks(SHORT_LOOP, "laps");
  assert.deepEqual(
    marks.map((m) => m.place),
    Array.from({ length: SHORT_LOOP.tiles.length - 1 }, (_, i) => i + 1),
  );
  assert.deepEqual(gateMarks({ ...SHORT_LOOP, tiles: SHORT_LOOP.tiles.slice(2) }, "laps"), []);
});

test("a tap adds or removes, numbers follow, and putting it back is no change", () => {
  const added = toggle(SHORT_LOOP, 2);
  assert.deepEqual(numbered(added), [
    [2, 1],
    [4, 2],
    [8, 3],
    [12, 4],
    [16, 5],
  ]);
  const removed = toggle(SHORT_LOOP, 8);
  assert.deepEqual(gatesOf(removed, "laps"), [4, 12, 16]);
  assert.ok(sameTiles(SHORT_LOOP, removed));
  assert.ok(!sameEdit(SHORT_LOOP, removed));
  assert.ok(sameEdit(SHORT_LOOP, toggle(removed, 8)));
  assert.equal(writeLayers(toggle(removed, 8), "laps"), "");
});

test("the last gate, and a split's needed one, stay; a seam with no mark takes none", () => {
  let track = SHORT_LOOP;
  for (const place of [4, 8, 12]) track = toggle(track, place);
  assert.deepEqual(toggleGate(track, "laps", 16), { ok: false, reason: "last" });
  assert.deepEqual(toggleGate(track, "laps", 0), { ok: false, reason: "none" });
  // The split lap's gates: 4 before the split, one on each way.
  const split = toggle(SPLIT_LAP, 4);
  for (const place of /** @type {number[]} */ (gatesOf(split, "laps"))) {
    assert.deepEqual(toggleGate(split, "laps", place), { ok: false, reason: "last" });
  }
});

test("a gate stays with the piece it leads into when that is turned or moved", () => {
  const custom = toggle({ ...SHORT_LOOP, cols: 12, rows: 8 }, 2);
  const flagged = custom.tiles.filter((t) => t.gate);
  const tile = /** @type {typeof custom.tiles[number]} */ (flagged[0]);
  assert.equal(turn(custom, tile.x, tile.y).tiles.filter((t) => t.gate).length, flagged.length);
  const away = move(custom, tile.x, tile.y, 11, 7);
  assert.equal(away.tiles.filter((t) => t.gate).length, flagged.length);
  // Closed again, the gates are where they were.
  assert.ok(sameEdit(custom, move(away, 11, 7, tile.x, tile.y)));
});

test("a tap takes the nearest mark within half a cell, a tie the lower place", () => {
  const marks = gateMarks(SHORT_LOOP, "laps");
  const [a, b] = marks;
  assert.equal(markAt(marks, a.line.x + 0.3, a.line.y)?.place, a.place);
  const middle = { x: (a.line.x + b.line.x) / 2, y: (a.line.y + b.line.y) / 2 };
  assert.equal(markAt(marks, middle.x, middle.y)?.place, a.place);
  assert.equal(markAt(marks, a.line.x, a.line.y + 3), null);
});

test("gates the published layout lacks are told apart from those removed", () => {
  const removed = toggle(SHORT_LOOP, 8);
  assert.equal(gatesAdded(SHORT_LOOP, removed, "laps"), false);
  assert.equal(gatesAdded(removed, SHORT_LOOP, "laps"), true);
  assert.equal(gatesAdded(SHORT_LOOP, toggle(SHORT_LOOP, 2), "laps"), true);
});
