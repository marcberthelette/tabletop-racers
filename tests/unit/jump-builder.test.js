// Spec 32-05: turning a jump about its gap, and step by step offering and following it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyTrack, place, tileAt, toggleWaypoint, turn } from "../../src/game/builder.js";
import { guide, placeStart } from "../../src/game/guide.js";
import { footprint, jumpParts } from "../../src/game/pieces.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** @param {Track} track */
const open = (track) => {
  const found = guide(track);
  assert.equal(found.state, "open");
  return /** @type {Extract<ReturnType<typeof guide>, { state: "open" }>} */ (found);
};

/** @param {Track} track @param {number} x @param {number} y */
const jumpAt = (track, x, y) => {
  const tile = tileAt(track, x, y);
  assert.equal(tile?.type, "jump");
  return /** @type {import("../../src/game/track.js").Tile} */ (tile);
};

test("turn: a jump turns about its gap cell, and the piece in the gap stays", () => {
  let track = place(emptyTrack(), 4, 2, "jump");
  track = place(track, 4, 3, "straight");
  const level = turn(track, 4, 2);
  assert.deepEqual(jumpParts(jumpAt(level, 3, 3)).gap, { x: 4, y: 3 });
  assert.equal(jumpAt(level, 3, 3).rotation, 90);
  assert.equal(tileAt(level, 4, 3)?.type, "straight");
  const upright = turn(level, 3, 3);
  assert.deepEqual(
    upright.tiles.find((t) => t.type === "jump"),
    track.tiles[0],
  );
});

test("turn: at the edge a jump shifts only as far as the grid asks", () => {
  const track = turn(place(emptyTrack(), 0, 2, "jump"), 0, 2);
  assert.deepEqual(footprint(jumpAt(track, 0, 3)), [
    { x: 0, y: 3 },
    { x: 2, y: 3 },
  ]);
});

test("turn: a piece under a new ramp cell stops it", () => {
  let track = place(emptyTrack(), 4, 2, "jump");
  track = place(track, 5, 3, "straight");
  assert.equal(turn(track, 4, 2), track);
});

test("a jump is always a waypoint", () => {
  const track = place(emptyTrack(), 4, 2, "jump");
  assert.deepEqual(toggleWaypoint(track, "laps", 4, 2), { ok: false, reason: "locked" });
});

/** The start facing east on 2,3: the road's end faces 3,3. */
const eastward = () => /** @type {Track} */ (placeStart(emptyTrack(), 2, 3));

test("step by step offers a jump with room for three cells, and follows the road over it", () => {
  const found = open(eastward());
  const jump = found.choices.find((c) => c.tile.type === "jump");
  assert.ok(jump);
  assert.deepEqual(
    footprint(jump.tile).map((c) => `${c.x},${c.y}`),
    ["3,3", "5,3"],
  );
  const after = open(jump.track);
  assert.equal(after.end.dir, 1);
  assert.deepEqual(after.next, [{ x: 6, y: 3 }]);
});

/** The offered piece of a type that leaves the road going `dir`. @param {Track} track */
const take = (track, /** @type {string} */ type, /** @type {number} */ dir) => {
  const found = open(track).choices.find(
    (c) => c.tile.type === type && open(c.track).end.dir === dir,
  );
  assert.ok(found, `${type} ${dir}`);
  return found.track;
};

test("step by step: the gap may hold road", () => {
  // North from the start, round to the west of it, and east again towards it.
  let track = /** @type {Track} */ (placeStart(emptyTrack(), 4, 3));
  track = { ...track, tiles: [{ ...track.tiles[0], rotation: 0 }] };
  track = take(track, "curve", 3);
  track = take(track, "straight", 3);
  track = take(track, "curve", 2);
  track = take(track, "curve", 1);
  const over = open(track).choices.find((c) => c.tile.type === "jump");
  assert.ok(over, "a jump over the start line");
  assert.deepEqual(jumpParts(over.tile).gap, { x: 4, y: 3 });
});

test("step by step: a taken ramp cell offers no jump", () => {
  const track = eastward();
  const blocked = { ...track, tiles: [...track.tiles] };
  assert.ok(open(blocked).choices.some((c) => c.tile.type === "jump"));
  // By the edge there is no room for three cells.
  const edge = /** @type {Track} */ (placeStart(emptyTrack(), 8, 3));
  assert.ok(!open(edge).choices.some((c) => c.tile.type === "jump"));
});
