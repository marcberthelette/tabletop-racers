// Spec 32-01: the jump piece, the track check over it and the `T4` code.
import assert from "node:assert/strict";
import test from "node:test";
import { move, place, remove, tileAt, toggleWaypoint, turn } from "../../src/game/builder.js";
import { MAX_CODE, readCode, writeCode } from "../../src/game/code.js";
import { readLayers, writeLayers } from "../../src/game/layers.js";
import { readLink } from "../../src/game/link.js";
import { borders, footprint, jumpParts, ports, sizeOf } from "../../src/game/pieces.js";
import { checkTrack, readTrack, writeTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";
import { BARE_GAP_LAP, GAP_ROAD_LAP, WIDE_START_JUMP_LAP } from "../jumps.js";
import { WIDE_LAP } from "../wide.js";

/** @param {string} type @param {object} [more] @returns {any} */
const tile = (type, more) => ({ x: 0, y: 0, type, rotation: 0, ...more });

/** @param {any} track @param {"laps" | "aToB"} mode */
const roundTrip = (track, mode) => {
  const code = writeCode(track, mode);
  assert.ok(code, "the track is valid");
  const read = readCode(code, {
    cols: track.cols,
    rows: track.rows,
    x: boxX(track),
    y: boxY(track),
  });
  assert.ok(read.ok, code);
  assert.equal(read.mode, mode);
  assert.deepEqual(sorted(read.track.tiles), sorted(track.tiles));
  return code;
};
/** @param {any} t */
const boxX = (t) => Math.min(...t.tiles.flatMap(footprint).map((c) => c.x));
/** @param {any} t */
const boxY = (t) => Math.min(...t.tiles.flatMap(footprint).map((c) => c.y));
/** @param {any[]} tiles */
const sorted = (tiles) => [...tiles].sort((a, b) => a.y - b.y || a.x - b.x);

test("a jump covers its two ramps, not its gap, and is 1 by 3", () => {
  assert.deepEqual(footprint(tile("jump")), [
    { x: 0, y: 0 },
    { x: 0, y: 2 },
  ]);
  assert.deepEqual(footprint(tile("jump", { rotation: 90, x: 2, y: 1 })), [
    { x: 2, y: 1 },
    { x: 4, y: 1 },
  ]);
  assert.deepEqual(sizeOf(tile("jump")), { cols: 1, rows: 3 });
  assert.deepEqual(sizeOf(tile("jump", { rotation: 90 })), { cols: 3, rows: 1 });
});

test("its ports are the outer sides of the ramps, south first; its parts, north or west first", () => {
  assert.deepEqual(ports(tile("jump")), [
    { dir: 2, cells: [{ x: 0, y: 2 }], width: 1 },
    { dir: 0, cells: [{ x: 0, y: 0 }], width: 1 },
  ]);
  assert.deepEqual(jumpParts(tile("jump")), {
    ramps: [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
    ],
    gap: { x: 0, y: 1 },
  });
  assert.deepEqual(jumpParts(tile("jump", { rotation: 90 })), {
    ramps: [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ],
    gap: { x: 1, y: 0 },
  });
  const [left, right] = borders(tile("jump"));
  assert.deepEqual(
    [left[0], left.at(-1)],
    [
      { x: 0.25, y: 3 },
      { x: 0.25, y: 0 },
    ],
  );
  assert.deepEqual(
    [right[0], right.at(-1)],
    [
      { x: 0.75, y: 3 },
      { x: 0.75, y: 0 },
    ],
  );
});

test("old codes stay: the built-in and the wide tracks write as they did", () => {
  for (const { track, mode } of TRACKS) assert.match(writeCode(track, mode) ?? "", /^T[123]/);
  assert.match(writeCode(WIDE_LAP, "laps") ?? "", /^T[23]/);
});

test("road in the gap: the lap is valid and comes back from a T4 code", () => {
  const check = checkTrack(GAP_ROAD_LAP, "laps");
  assert.ok(check.ok);
  assert.equal(check.path.filter((t) => t.type === "jump").length, 1);
  assert.equal(check.path.length, GAP_ROAD_LAP.tiles.length);
  assert.match(roundTrip(GAP_ROAD_LAP, "laps"), /^T4/);
});

test("empty gap: a jump over bare table is valid, as is a level one", () => {
  assert.ok(checkTrack(BARE_GAP_LAP, "laps").ok);
  roundTrip(BARE_GAP_LAP, "laps");
  const level = {
    cols: 12,
    rows: 8,
    tiles: [
      tile("start", { x: 0, y: 0, rotation: 90 }),
      tile("jump", { x: 1, y: 0, rotation: 90 }),
      tile("finish", { x: 4, y: 0, rotation: 90 }),
    ],
  };
  assert.ok(checkTrack(level, "aToB").ok);
  assert.match(roundTrip(level, "aToB"), /^T4/);
});

test("a T4 lap may start on the wide road; A to B may not", () => {
  const code = roundTrip(WIDE_START_JUMP_LAP, "laps");
  assert.match(code, /^T4/);
  // The same header as an A to B track.
  const kind = "ABCDEFGHIJKLMNOP".indexOf(code[2]);
  assert.ok(kind >= 8 && kind < 12);
  assert.equal(readCode(`T4${"ABCDEFGHIJKLMNOP"[kind + 4]}${code.slice(3)}`).ok, false);
});

test("gap is not a join: a road ending at a ramp's gap side leads nowhere", () => {
  const track = {
    cols: 12,
    rows: 8,
    tiles: [...BARE_GAP_LAP.tiles, tile("straight", { x: 3, y: 2 })],
  };
  const check = checkTrack(track, "laps");
  assert.ok(!check.ok);
  assert.ok(check.problems.some((p) => p.message === "This piece has an end that leads nowhere"));
});

test("always a waypoint: it cannot be toggled, and layers that mark it gone read as bad", () => {
  const toggled = toggleWaypoint(GAP_ROAD_LAP, "laps", 2, 1);
  assert.deepEqual(toggled, { ok: false, reason: "locked" });
  const skipped = {
    ...GAP_ROAD_LAP,
    tiles: GAP_ROAD_LAP.tiles.map((t) => (t.type === "jump" ? { ...t, skip: true } : t)),
  };
  assert.equal(writeLayers(skipped, "laps"), "");
  const check = checkTrack(GAP_ROAD_LAP, "laps");
  assert.ok(check.ok);
  const place = check.path.findIndex((t) => t.type === "jump") - 1;
  const bits = 32 >> (place % 6);
  const body = "A".repeat(Math.floor(place / 6)) + "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefg"[bits];
  assert.deepEqual(readLayers(GAP_ROAD_LAP, "laps", `W1${body}`), { ok: false, reason: "bad" });
});

test("a jump holds no boost pad: not written, bad in layers, dropped from JSON", () => {
  const padded = {
    ...GAP_ROAD_LAP,
    tiles: GAP_ROAD_LAP.tiles.map((t) =>
      t.type === "jump" ? { ...t, item: /** @type {any} */ ("boost"), skip: true } : t,
    ),
  };
  assert.equal(writeLayers(padded, "laps"), "");
  assert.ok(!writeTrack(padded).includes("boost"));
  assert.ok(!writeTrack(padded).includes("skip"));
  const check = checkTrack(GAP_ROAD_LAP, "laps");
  assert.ok(check.ok);
  const place = check.path.findIndex((t) => t.type === "jump") - 1;
  const read = readLayers(GAP_ROAD_LAP, "laps", `S1${"A".repeat(place)}I`);
  assert.deepEqual(read, { ok: false, reason: "bad" });
  const json = JSON.parse(writeTrack(GAP_ROAD_LAP));
  for (const t of json.tiles)
    if (t.type === "jump") Object.assign(t, { item: "boost", skip: true });
  json.tiles = json.tiles.map((/** @type {any} */ t) =>
    t.type === "jump" ? { ...t, rotation: 180 } : t,
  );
  const back = readTrack(JSON.stringify(json));
  assert.ok(back.ok);
  assert.deepEqual(back.track.tiles, GAP_ROAD_LAP.tiles);
});

test("saved JSON keeps the jump; 270 reads as 90; it cannot be flipped or leave the grid", () => {
  const read = readTrack(writeTrack(GAP_ROAD_LAP));
  assert.ok(read.ok);
  assert.deepEqual(read.track.tiles, GAP_ROAD_LAP.tiles);
  const json = (/** @type {object} */ t) =>
    JSON.stringify({ version: 1, cols: 3, rows: 3, tiles: [t] });
  const level = readTrack(json(tile("jump", { rotation: 270 })));
  assert.ok(level.ok);
  assert.equal(level.track.tiles[0].rotation, 90);
  assert.equal(readTrack(json(tile("jump", { flip: true }))).ok, false);
  assert.equal(readTrack(json(tile("jump", { y: 1 }))).ok, false);
});

test("builder: the two ramps are the piece and the gap is whatever lies there", () => {
  let track = place({ cols: 12, rows: 8, tiles: [] }, 2, 2, "jump");
  track = place(track, 2, 3, "straight");
  assert.equal(track.tiles.length, 2);
  assert.equal(tileAt(track, 2, 2)?.type, "jump");
  assert.equal(tileAt(track, 2, 3)?.type, "straight");
  assert.equal(tileAt(track, 2, 4)?.type, "jump");
  assert.equal(remove(track, 2, 3).tiles.length, 1);
  assert.equal(remove(track, 2, 4).tiles.length, 1);
  // Moved, it removes only what lies under a ramp: the straight under its new gap stays.
  const moved = move(place(track, 6, 3, "curve"), 2, 2, 6, 2);
  assert.equal(moved.tiles.length, 3);
  // A new piece on a ramp cell takes the whole jump away.
  assert.equal(place(track, 2, 4, "curve").tiles.length, 2);
  // Placed near the edge it is shifted inside.
  assert.deepEqual(place({ cols: 12, rows: 8, tiles: [] }, 0, 7, "jump").tiles[0], {
    x: 0,
    y: 5,
    type: "jump",
    rotation: 0,
  });
});

test("builder: turning a jump wraps at 180 degrees", () => {
  const one = turn(place({ cols: 12, rows: 8, tiles: [] }, 2, 2, "jump"), 2, 2);
  assert.equal(one.tiles[0].rotation, 90);
  assert.equal(turn(one, one.tiles[0].x, one.tiles[0].y).tiles[0].rotation, 0);
});

test("bad text: an unknown character or a jump leaving the grid comes back as a problem", () => {
  const code = /** @type {string} */ (writeCode(BARE_GAP_LAP, "laps"));
  assert.ok(code.includes("J"));
  for (const text of [
    `${code.slice(0, -1)}k`,
    `${code.slice(0, -1)}!`,
    // A box too short for the jump's far ramp.
    "T4AABAAJ",
    // A jump in a T2 code.
    `T2${code.slice(2)}`,
    // A T4 with no jump.
    `T4${/** @type {string} */ (writeCode(WIDE_LAP, "laps")).slice(2)}`,
  ]) {
    const read = readCode(text);
    assert.equal(read.ok, false, text);
    assert.ok(read.problems[0].message);
  }
  assert.ok(code.length <= MAX_CODE);
});

test("a bad T4 link reads as bad, a later version as newer", () => {
  assert.deepEqual(readLink("#t=T4AAAAAAA"), { ok: false, reason: "bad" });
  assert.deepEqual(readLink("#t=T5AAAAAAA"), { ok: false, reason: "newer" });
  const code = /** @type {string} */ (writeCode(GAP_ROAD_LAP, "laps"));
  assert.equal(readLink(`#t=${code}`)?.ok, true);
});
