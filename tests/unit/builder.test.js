import assert from "node:assert/strict";
import test from "node:test";
import {
  emptyTrack,
  move,
  nameKey,
  place,
  remove,
  saveCase,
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

test("names are the same ignoring case and outer spaces", () => {
  assert.equal(nameKey(" kitchen "), nameKey("Kitchen"));
});

test("the Save case: a new track, a rename of an untouched one, or a change", () => {
  const opened = { id: "a", mode: /** @type {const} */ ("laps"), track: SHORT_LOOP };
  const t = SHORT_LOOP.tiles[0];
  // No id: never saved (a new grid, or an unsaved copy of a built-in track).
  assert.equal(saveCase({ ...opened, id: undefined }, opened), "new");
  assert.equal(saveCase({ ...opened, id: undefined }, { ...opened, id: undefined }), "new");
  // The same tiles and mode, even in another order: only a rename.
  assert.equal(
    saveCase(opened, {
      ...opened,
      track: { ...SHORT_LOOP, tiles: [...SHORT_LOOP.tiles].reverse() },
    }),
    "rename",
  );
  // A tile turned or removed, or the mode switched: changed.
  assert.equal(saveCase(opened, { ...opened, track: turn(SHORT_LOOP, t.x, t.y) }), "changed");
  assert.equal(saveCase(opened, { ...opened, track: remove(SHORT_LOOP, t.x, t.y) }), "changed");
  assert.equal(saveCase(opened, { ...opened, mode: "aToB" }), "changed");
});
