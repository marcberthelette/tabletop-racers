// Spec 22-01: the pieces that are bigger than one cell, the track check over them and the `T2` code.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, flip, place, remove, sameTiles, turn, move } from "../../src/game/builder.js";
import { MAX_CODE, boxOf, readCode, writeCode } from "../../src/game/code.js";
import { borders, centre, footprint, ports } from "../../src/game/pieces.js";
import { trackSeed } from "../../src/game/props.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";
import { WIDE_LAP, mirrored, turned } from "../wide.js";

/** @typedef {import("../../src/game/track.js").Tile} Tile */

/** @param {string} type @param {Partial<Tile>} [more] @returns {any} */
const tile = (type, more) => ({ x: 0, y: 0, type, rotation: 0, ...more });
/** @param {{ x: number, y: number }} p */
const point = (p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000];
/** @param {{ x: number, y: number }[]} list */
const ends = (list) => [point(list[0]), point(list[list.length - 1])];

test("footprints are the sizes on the picture, and turn with the piece", () => {
  assert.equal(footprint(tile("straight")).length, 1);
  assert.deepEqual(footprint(tile("wideStraight")), [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
  ]);
  assert.deepEqual(footprint(tile("wideStraight", { rotation: 90, x: 3, y: 2 })), [
    { x: 3, y: 2 },
    { x: 3, y: 3 },
  ]);
  for (const type of ["wideCurve", "widen", "outerTurn", "innerTurn"]) {
    assert.equal(footprint(tile(type)).length, 4, type);
  }
});

test("ports have a direction, their cells and a width, mirrored before they turn", () => {
  assert.deepEqual(ports(tile("widen")), [
    { dir: 2, cells: [{ x: 0, y: 1 }], width: 1 },
    {
      dir: 0,
      cells: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      width: 2,
    },
  ]);
  assert.deepEqual(ports(tile("innerTurn"))[0], { dir: 2, cells: [{ x: 1, y: 1 }], width: 1 });
  assert.deepEqual(ports(tile("innerTurn", { flip: true }))[0].cells, [{ x: 0, y: 1 }]);
  assert.equal(ports(tile("innerTurn", { flip: true }))[1].dir, 3);
  // A quarter turn after the flip: the south port faces west.
  assert.equal(ports(tile("innerTurn", { flip: true, rotation: 90 }))[0].dir, 3);
});

test("borders run from the south port, left then right, as on the picture", () => {
  const [left, right] = borders(tile("outerTurn"));
  assert.deepEqual(ends(left), [
    [0.25, 2],
    [2, 0.25],
  ]);
  assert.deepEqual(ends(right), [
    [0.75, 2],
    [2, 1.75],
  ]);
  assert.ok(left.length > 16 && right.length > 16);
  const [mirrorLeft, mirrorRight] = borders(tile("outerTurn", { flip: true }));
  assert.deepEqual(ends(mirrorLeft), [
    [1.25, 2],
    [0, 1.75],
  ]);
  assert.deepEqual(ends(mirrorRight), [
    [1.75, 2],
    [0, 0.25],
  ]);
  assert.deepEqual(ends(centre(tile("widen"))), [
    [0.5, 2],
    [1, 0],
  ]);
  assert.deepEqual(ends(centre(tile("wideStraight", { x: 2, y: 3 }))), [
    [3, 4],
    [3, 3],
  ]);
});

test("the five old pieces answer too", () => {
  assert.deepEqual(ends(centre(tile("start"))), [
    [0.5, 0.5],
    [0.5, 0],
  ]);
  assert.deepEqual(ends(centre(tile("finish"))), [
    [0.5, 0.5],
    [0.5, 1],
  ]);
  assert.deepEqual(ends(centre(tile("curve"))), [
    [0.5, 1],
    [1, 0.5],
  ]);
  assert.equal(ports(tile("startFinish"))[0].dir, 0);
});

test("old codes stay: the built-in tracks still write T1", () => {
  for (const t of TRACKS) {
    // The codes themselves are pinned in code.test.js.
    assert.ok(writeCode(t.track, t.mode)?.startsWith("T1"), t.name);
  }
});

test("round trip: a lap with every new piece, turned every way and mirrored", () => {
  const types = new Set(WIDE_LAP.tiles.map((t) => t.type));
  for (const type of ["wideStraight", "wideCurve", "widen", "outerTurn", "innerTurn"]) {
    assert.ok(types.has(type), type);
  }
  const flips = new Set(WIDE_LAP.tiles.map((t) => t.flip === true));
  assert.equal(flips.size, 2);
  let lap = WIDE_LAP;
  for (let side = 0; side < 2; side++) {
    for (let r = 0; r < 4; r++) {
      const check = checkTrack(lap, "laps");
      assert.ok(check.ok, JSON.stringify(check));
      assert.equal(check.links.length, check.path.length);
      const code = writeCode(lap, "laps") ?? "";
      assert.ok(code.startsWith("T2"), code);
      const box = boxOf(lap);
      const read = readCode(code, { cols: 8, rows: 8, x: box.x, y: box.y });
      assert.ok(read.ok, JSON.stringify(read));
      assert.ok(sameTiles(read.track, lap), code);
      const again = readTrack(writeTrack(lap));
      assert.ok(again.ok && sameTiles(again.track, lap));
      lap = turned(lap);
    }
    lap = mirrored(WIDE_LAP);
  }
});

test("width must match: a wide port against a narrow one, or one cell along, is refused", () => {
  const narrow = { cols: 12, rows: 8, tiles: [tile("wideStraight"), tile("straight", { y: 1 })] };
  const check = checkTrack(narrow, "laps");
  assert.ok(!check.ok);
  assert.ok(check.problems.some((p) => p.cell?.x === 0 && p.cell.y === 0));
  const shifted = {
    cols: 12,
    rows: 8,
    tiles: [tile("wideStraight"), tile("wideStraight", { x: 1, y: 1 })],
  };
  const other = checkTrack(shifted, "laps");
  assert.ok(!other.ok);
  assert.ok(other.problems.some((p) => p.cell?.x === 1 && p.cell.y === 1));
});

test("overlap: two footprints on a cell, or one off the grid, do not read", () => {
  const read = (/** @type {any[]} */ tiles) =>
    readTrack(JSON.stringify({ version: 1, cols: 12, rows: 8, tiles }));
  const both = read([tile("wideCurve"), tile("straight", { x: 1, y: 1 })]);
  assert.ok(!both.ok);
  assert.equal(both.problems[0].message, "Two pieces share this cell");
  const off = read([tile("wideCurve", { x: 11 })]);
  assert.ok(!off.ok);
  const flipped = read([tile("wideCurve", { flip: true })]);
  assert.ok(!flipped.ok);
  const odd = read([tile("wideStraight", { rotation: 180, flip: "yes" })]);
  assert.ok(odd.ok);
  assert.deepEqual(odd.track.tiles[0], tile("wideStraight"));
});

test("bad text: a T2 code that is wrong in any way brings back a problem", () => {
  const lap = writeCode(WIDE_LAP, "laps") ?? "";
  assert.ok(lap.length <= MAX_CODE);
  assert.equal(MAX_CODE, 102);
  for (const text of [
    lap.slice(0, 7) + "Z" + lap.slice(8),
    lap.slice(0, -1),
    lap + "A",
    "T2ACCAAAAAAAAAAAAAA",
    "T2Azz",
    "T2" + "A".repeat(200),
    lap.slice(0, 2),
  ]) {
    const read = readCode(text);
    assert.ok(!read.ok && read.problems.length > 0, text);
  }
});

test("a piece is placed, turned, flipped, moved and removed by any of its cells", () => {
  let track = place(emptyTrack(), 11, 7, "wideCurve");
  assert.deepEqual([track.tiles[0].x, track.tiles[0].y], [10, 6]);
  track = place(track, 10, 5, "widen");
  assert.equal(track.tiles.length, 1, "it replaces what it overlaps");
  track = place(emptyTrack(), 0, 0, "wideStraight");
  track = place(track, 0, 1, "straight");
  assert.equal(turn(track, 1, 0), track, "no room to turn");
  track = remove(track, 0, 1);
  const up = turn(track, 1, 0);
  assert.deepEqual([up.tiles[0].rotation, up.tiles[0].x, up.tiles[0].y], [90, 0, 0]);
  assert.equal(turn(up, 0, 1).tiles[0].rotation, 0);
  assert.equal(flip(track, 0, 0), track, "a wide straight cannot be flipped");
  const piece = place(emptyTrack(), 0, 0, "widen");
  const mirror = flip(piece, 1, 1);
  assert.equal(mirror.tiles[0].flip, true);
  assert.ok(!sameTiles(piece, mirror));
  assert.notEqual(trackSeed(piece), trackSeed(mirror));
  assert.deepEqual(flip(mirror, 0, 0).tiles, piece.tiles);
  const moved = move(mirror, 1, 1, 4, 4);
  assert.deepEqual(moved.tiles, [{ x: 4, y: 4, type: "widen", rotation: 0, flip: true }]);
  assert.equal(remove(moved, 5, 5).tiles.length, 0);
});
