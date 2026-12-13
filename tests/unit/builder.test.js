import assert from "node:assert/strict";
import test from "node:test";
import {
  cleanName,
  copyName,
  emptyTrack,
  move,
  nameKey,
  place,
  remove,
  sameTiles,
  tileAt,
  turn,
} from "../../src/game/builder.js";
import { checkTrack } from "../../src/game/track.js";
import { A_TO_B, SHORT_LOOP } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** @param {Track} track */
const marked = (track, mode = /** @type {const} */ ("laps")) => {
  const check = checkTrack(track, mode);
  return check.ok ? [] : check.problems.filter((p) => p.cell).map((p) => p.cell);
};

test("place and turn: a curve placed on a cell and tapped twice is turned 180 degrees", () => {
  const empty = emptyTrack();
  assert.deepEqual([empty.cols, empty.rows, empty.tiles.length], [12, 8, 0]);
  let track = place(empty, 3, 2, "curve");
  assert.deepEqual(tileAt(track, 3, 2), { x: 3, y: 2, type: "curve", rotation: 0 });
  track = turn(turn(track, 3, 2), 3, 2);
  assert.equal(tileAt(track, 3, 2)?.rotation, 180);
  assert.equal(tileAt(turn(turn(track, 3, 2), 3, 2), 3, 2)?.rotation, 0, "four turns go round");
  assert.equal(empty.tiles.length, 0, "the track it came from is unchanged");
  assert.equal(turn(track, 0, 0), track, "turning an empty cell does nothing");
});

test("dropping on a filled cell replaces its tile; dragging off the grid removes it", () => {
  let track = place(emptyTrack(), 1, 1, "curve");
  track = turn(track, 1, 1);
  track = place(track, 1, 1, "straight");
  assert.deepEqual(track.tiles, [{ x: 1, y: 1, type: "straight", rotation: 0 }]);
  assert.deepEqual(remove(track, 1, 1).tiles, []);
});

test("a placed tile dragged to another cell moves there with its turn, replacing what was there", () => {
  let track = turn(place(emptyTrack(), 1, 1, "curve"), 1, 1);
  track = place(track, 4, 4, "straight");
  track = move(track, 1, 1, 4, 4);
  assert.deepEqual(track.tiles, [{ x: 4, y: 4, type: "curve", rotation: 90 }]);
  assert.equal(move(track, 4, 4, 4, 4), track, "dropped where it was: nothing changes");
});

test("live problems, then fix it: a loop with a gap marks the cells beside it until it is filled", () => {
  const gap = SHORT_LOOP.tiles.find((t) => t.x === 5 && t.y === 0);
  assert.ok(gap);
  const broken = remove(SHORT_LOOP, gap.x, gap.y);
  assert.deepEqual(
    marked(broken).sort((a, b) => a.x - b.x),
    [
      { x: 4, y: 0 },
      { x: 6, y: 0 },
    ],
  );
  assert.equal(checkTrack(broken, "laps").ok, false);
  let fixed = place(broken, 5, 0, "straight");
  assert.equal(checkTrack(fixed, "laps").ok, false, "a straight standing the wrong way");
  fixed = turn(fixed, 5, 0);
  assert.deepEqual(marked(fixed), []);
  assert.equal(checkTrack(fixed, "laps").ok, true);
  assert.ok(sameTiles(fixed, SHORT_LOOP), "same tiles, in any order");
});

test("mode matters: a valid A to B track has problems as a lap track", () => {
  assert.equal(checkTrack(A_TO_B, "aToB").ok, true);
  assert.equal(checkTrack(A_TO_B, "laps").ok, false);
});

test("tiles differ when any tile, turn or the grid differs", () => {
  assert.ok(sameTiles(SHORT_LOOP, { ...SHORT_LOOP, tiles: [...SHORT_LOOP.tiles].reverse() }));
  const t = SHORT_LOOP.tiles[0];
  assert.ok(!sameTiles(SHORT_LOOP, turn(SHORT_LOOP, t.x, t.y)));
  assert.ok(!sameTiles(SHORT_LOOP, remove(SHORT_LOOP, t.x, t.y)));
  assert.ok(!sameTiles(SHORT_LOOP, { ...SHORT_LOOP, cols: 9 }));
});

test("names: 1 to 30 characters once outer spaces go, the same ignoring case", () => {
  assert.equal(cleanName("  Kitchen "), "Kitchen");
  assert.equal(cleanName("   "), null);
  assert.equal(cleanName("x".repeat(30)), "x".repeat(30));
  assert.equal(cleanName("x".repeat(31)), null);
  assert.equal(nameKey(" kitchen "), nameKey("Kitchen"));
});

test("a copy takes the next free name, cut to fit 30 characters", () => {
  assert.equal(copyName("Short loop", []), "Short loop copy");
  assert.equal(
    copyName("Short loop", ["short loop copy", "short loop copy 2"]),
    "Short loop copy 3",
  );
  const long = "x".repeat(30);
  assert.equal(copyName(long, []), `${"x".repeat(25)} copy`);
});
