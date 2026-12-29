import assert from "node:assert/strict";
import test from "node:test";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";

/** @typedef {import("../../src/game/track.js").Track} Track */

/** The smallest loop: 2 by 3, four curves, a start/finish line on the left, a straight on the right. */
function smallestLoop(startRotation = 0) {
  return {
    cols: 2,
    rows: 3,
    tiles: [
      { x: 0, y: 0, type: "curve", rotation: 0 },
      { x: 1, y: 0, type: "curve", rotation: 90 },
      { x: 0, y: 1, type: "startFinish", rotation: startRotation },
      { x: 1, y: 1, type: "straight", rotation: 0 },
      { x: 0, y: 2, type: "curve", rotation: 270 },
      { x: 1, y: 2, type: "curve", rotation: 180 },
    ],
  };
}

/** start, three straights and finish in a column, run northwards. */
function line() {
  return {
    cols: 1,
    rows: 5,
    tiles: [
      { x: 0, y: 4, type: "start", rotation: 0 },
      { x: 0, y: 3, type: "straight", rotation: 0 },
      { x: 0, y: 2, type: "straight", rotation: 0 },
      { x: 0, y: 1, type: "straight", rotation: 0 },
      { x: 0, y: 0, type: "finish", rotation: 0 },
    ],
  };
}

/** @param {{ path?: { x: number, y: number }[] }} result */
const cellsOf = (result) => (result.path ?? []).map(({ x, y }) => [x, y]);
/** @param {{ problems?: { cell: { x: number, y: number } | null }[] }} result */
const problemCells = (result) =>
  (result.problems ?? []).map((p) => (p.cell ? `${p.cell.x},${p.cell.y}` : "track"));

test("smallest loop: valid for laps, six tiles in race order from the start/finish", () => {
  const result = checkTrack(smallestLoop(), "laps");
  assert.equal(result.ok, true);
  assert.deepEqual(cellsOf(result), [
    [0, 1],
    [0, 0],
    [1, 0],
    [1, 1],
    [1, 2],
    [0, 2],
  ]);
});

test("direction: the start/finish turned 180 degrees runs the other way round", () => {
  const result = checkTrack(smallestLoop(180), "laps");
  assert.equal(result.ok, true);
  assert.deepEqual(cellsOf(result), [
    [0, 1],
    [0, 2],
    [1, 2],
    [1, 1],
    [1, 0],
    [0, 0],
  ]);
});

test("gap: a removed tile makes it invalid, naming the cells whose edges lead nowhere", () => {
  const track = smallestLoop();
  track.tiles = track.tiles.filter((t) => !(t.x === 1 && t.y === 1));
  const result = checkTrack(track, "laps");
  assert.equal(result.ok, false);
  assert.deepEqual(problemCells(result).sort(), ["1,0", "1,2"]);
});

test("turned wrong: a curve turned 90 degrees is named", () => {
  const track = smallestLoop();
  track.tiles[0] = { ...track.tiles[0], rotation: 90 };
  const result = checkTrack(track, "laps");
  assert.equal(result.ok, false);
  assert.ok(problemCells(result).includes("0,0"));
});

test("stray tile: a valid loop plus one tile elsewhere names the stray cell", () => {
  const track = smallestLoop();
  track.cols = 4;
  track.tiles.push({ x: 3, y: 1, type: "straight", rotation: 0 });
  const result = checkTrack(track, "laps");
  assert.equal(result.ok, false);
  assert.deepEqual(problemCells(result), ["3,1"]);
});

test("stray loop: a second closed loop is not on the track", () => {
  const track = smallestLoop();
  track.cols = 4;
  for (const t of smallestLoop().tiles) {
    track.tiles.push({ ...t, x: t.x + 2, type: t.type === "startFinish" ? "straight" : t.type });
  }
  const result = checkTrack(track, "laps");
  assert.equal(result.ok, false);
  assert.deepEqual(problemCells(result).sort(), ["2,0", "2,1", "2,2", "3,0", "3,1", "3,2"]);
  assert.match(result.problems?.[0].message ?? "", /not on the track/);
});

test("two starts: a loop with two start/finish lines says there must be exactly one", () => {
  const track = smallestLoop();
  track.tiles[3] = { ...track.tiles[3], type: "startFinish" };
  const result = checkTrack(track, "laps");
  assert.equal(result.ok, false);
  assert.deepEqual(problemCells(result).sort(), ["0,1", "1,1"]);
  assert.match(result.problems?.[0].message ?? "", /exactly one/);
});

test("no start: an empty grid needs a start/finish line for laps, a start and a finish for A to B", () => {
  const empty = { cols: 3, rows: 3, tiles: [] };
  assert.deepEqual(problemCells(checkTrack(empty, "laps")), ["track"]);
  assert.deepEqual(problemCells(checkTrack(empty, "aToB")), ["track", "track"]);
});

test("A to B: start, three straights and finish are five tiles in order; not a lap track", () => {
  const result = checkTrack(line(), "aToB");
  assert.equal(result.ok, true);
  assert.deepEqual(cellsOf(result), [
    [0, 4],
    [0, 3],
    [0, 2],
    [0, 1],
    [0, 0],
  ]);
  assert.equal(checkTrack(line(), "laps").ok, false);
});

test("wrong mode tiles: a start tile in a loop is invalid for laps, a start/finish invalid for A to B", () => {
  const track = smallestLoop();
  track.tiles[3] = { ...track.tiles[3], type: "start" };
  const laps = checkTrack(track, "laps");
  assert.equal(laps.ok, false);
  assert.ok(problemCells(laps).includes("1,1"));

  const ab = line();
  ab.tiles[2] = { ...ab.tiles[2], type: "startFinish" };
  const result = checkTrack(ab, "aToB");
  assert.equal(result.ok, false);
  assert.deepEqual(problemCells(result), ["0,2"]);
});

test("too big: a grid of 17 columns is rejected with a problem", () => {
  const result = readTrack(JSON.stringify({ version: 1, cols: 17, rows: 8, tiles: [] }));
  assert.equal(result.ok, false);
  assert.equal(result.problems?.length, 1);
});

test("round trip: a valid track written to JSON reads back equal and checks the same", () => {
  for (const [track, mode] of /** @type {[Track, "laps" | "aToB"][]} */ ([
    [smallestLoop(), "laps"],
    [smallestLoop(180), "laps"],
    [line(), "aToB"],
  ])) {
    const back = readTrack(writeTrack(track));
    assert.equal(back.ok, true);
    assert.deepEqual(back.track, track);
    assert.deepEqual(checkTrack(/** @type {Track} */ (back.track), mode), checkTrack(track, mode));
  }
});

test("bad JSON: unknown versions, types and rotations, bad sizes and cells are problems, never thrown", () => {
  const tile = { x: 0, y: 0, type: "straight", rotation: 0 };
  const cases = [
    "not json",
    "null",
    "[]",
    JSON.stringify({ version: 2, cols: 2, rows: 2, tiles: [] }),
    JSON.stringify({ version: 1, cols: 0, rows: 2, tiles: [] }),
    JSON.stringify({ version: 1, cols: 2, rows: 11, tiles: [] }),
    JSON.stringify({ version: 1, cols: 2.5, rows: 2, tiles: [] }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: {} }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: [null] }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: [{ ...tile, type: "bridge" }] }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: [{ ...tile, rotation: 45 }] }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: [{ ...tile, x: 2 }] }),
    JSON.stringify({ version: 1, cols: 2, rows: 2, tiles: [tile, tile] }),
  ];
  for (const text of cases) {
    const result = readTrack(text);
    assert.equal(result.ok, false, text);
    assert.ok((result.problems?.length ?? 0) > 0, text);
    for (const p of result.problems ?? []) assert.equal(typeof p.message, "string");
  }
});
