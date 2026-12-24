import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack, sameTiles } from "../../src/game/builder.js";
import { MAX_CODE, boxOf, readCode, writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { mulberry32 } from "../../src/game/rng.js";
import { checkTrack } from "../../src/game/track.js";
import { SHORT_LOOP, TRACKS } from "../../src/game/tracks.js";

/** @typedef {import("../../src/game/track.js").Track} Track */
/** @typedef {import("../../src/game/track.js").Tile} Tile */
/** @typedef {import("../../src/game/track.js").Mode} Mode */

/** The same tiles, moved so their box starts at x, y on a grid of cols by rows. @param {Track} track @param {number} x @param {number} y @param {number} [cols] @param {number} [rows] */
const moved = (track, x, y, cols = 12, rows = 8) => {
  const box = boxOf(track);
  return {
    cols,
    rows,
    tiles: track.tiles.map((t) => ({ ...t, x: t.x - box.x + x, y: t.y - box.y + y })),
  };
};

/** The path walked in race order, as cells relative to the box: what the code must keep. @param {Track} track @param {Mode} mode */
const route = (track, mode) => {
  const check = checkTrack(track, mode);
  assert.ok(check.ok);
  const box = boxOf(track);
  return check.path.map((t) => [t.x - box.x, t.y - box.y, t.type]);
};

/** @param {string} text */
const refused = (text) => {
  const read = readCode(text);
  assert.equal(read.ok, false, `${JSON.stringify(text)} should be refused`);
  assert.ok(read.problems.length > 0 && typeof read.problems[0].message === "string");
};

// Whole-layout moves: turned a quarter clockwise, and mirrored left to right.
const STRAIGHT = /** @type {const} */ ([0, 90, 180, 270]);
/** @param {Track} track @returns {Track} */
const turned = (track) => ({
  cols: track.rows,
  rows: track.cols,
  tiles: track.tiles.map((t) => ({
    ...t,
    x: track.rows - 1 - t.y,
    y: t.x,
    rotation: STRAIGHT[(t.rotation / 90 + 1) % 4],
  })),
});
/** Mirrored: a curve's open ends swap east and west; a start/finish keeps its way along the axis. @param {Track} track @returns {Track} */
const mirrored = (track) => ({
  ...track,
  tiles: track.tiles.map((t) => {
    // Curve at rotation r opens S,E turned by r; mirrored left to right it opens the mirror pair.
    const curve = /** @type {Record<number, 0 | 90 | 180 | 270>} */ ({
      0: 90,
      90: 0,
      180: 270,
      270: 180,
    });
    const flip = /** @type {Record<number, 0 | 90 | 180 | 270>} */ ({
      0: 0,
      90: 270,
      180: 180,
      270: 90,
    });
    return {
      ...t,
      x: track.cols - 1 - t.x,
      rotation: t.type === "curve" ? curve[t.rotation] : flip[t.rotation],
    };
  }),
});
/** The start/finish turned round: the same layout raced the other way. @param {Track} track */
const backward = (track) => ({
  ...track,
  tiles: track.tiles.map((t) =>
    t.type === "startFinish" ? { ...t, rotation: STRAIGHT[(t.rotation / 90 + 2) % 4] } : t,
  ),
});

/** A lopsided loop: an L shape, so no turn or mirror of it gives the same tiles. */
const L_LOOP = /** @type {Track} */ ({
  cols: 4,
  rows: 4,
  tiles: [
    { x: 0, y: 0, type: "curve", rotation: 0 },
    { x: 1, y: 0, type: "curve", rotation: 90 },
    { x: 0, y: 1, type: "startFinish", rotation: 0 },
    { x: 1, y: 1, type: "straight", rotation: 0 },
    { x: 0, y: 2, type: "straight", rotation: 0 },
    { x: 1, y: 2, type: "curve", rotation: 270 },
    { x: 2, y: 2, type: "straight", rotation: 90 },
    { x: 3, y: 2, type: "curve", rotation: 90 },
    { x: 0, y: 3, type: "curve", rotation: 270 },
    { x: 1, y: 3, type: "straight", rotation: 90 },
    { x: 2, y: 3, type: "straight", rotation: 90 },
    { x: 3, y: 3, type: "curve", rotation: 180 },
  ],
});

test("the built-in tracks' codes never change (owner answer #16)", () => {
  assert.deepEqual(Object.fromEntries(TRACKS.map((t) => [t.id, writeCode(t.track, t.mode)])), {
    "short-loop": "T1LIFDECAgAICA",
    "long-loop": "T1KKHFGAIAIIEEIIAIA",
    "egg-cup": "T1EGFDAIIGmCA",
    "butter-dish": "T1FIFDEAQEAGQQ",
    "jam-jar": "T1DKEEDAEEAGkQQ",
    "toast-rack": "T1CHGGDElpZBJShY",
    "cereal-bowl": "T1DLHGAAgCaQAJpCA",
    teapot: "T1FKGHAIChQplgoUKGlg",
    "a-to-b": "T1PKGAFBAIIEI",
  });
});

test("round trip: every built-in track and 1,000 generated tracks come back the same", () => {
  const random = mulberry32(111);
  const generated = Array.from({ length: 1000 }, () =>
    generateLap(Math.floor(random() * 2 ** 32), emptyTrack(), { road: "skinny" }),
  );
  for (const [track, mode] of [
    ...TRACKS.map((t) => /** @type {const} */ ([t.track, t.mode])),
    ...generated.map((t) => /** @type {const} */ ([t, "laps"])),
  ]) {
    const code = /** @type {string} */ (writeCode(track, mode));
    assert.match(code, /^T1[A-Za-z0-9_-]+$/);
    assert.ok(code.length <= MAX_CODE);
    const read = readCode(code);
    assert.ok(read.ok, code);
    assert.equal(read.mode, mode);
    assert.deepEqual(route(read.track, mode), route(track, mode));
    assert.equal(writeCode(read.track, read.mode), code);
  }
});

test("read back: turned the way the builder places pieces, in the middle of the full grid", () => {
  const read = readCode(/** @type {string} */ (writeCode(SHORT_LOOP, "laps")));
  assert.ok(read.ok);
  assert.deepEqual([read.track.cols, read.track.rows], [12, 8]);
  assert.deepEqual(boxOf(read.track), { x: 2, y: 1, cols: 8, rows: 5 });
  assert.ok(sameTiles(read.track, moved(SHORT_LOOP, 2, 1)));
  // At a given place on a given grid.
  const at = readCode(/** @type {string} */ (writeCode(SHORT_LOOP, "laps")), {
    cols: 8,
    rows: 5,
    x: 0,
    y: 0,
  });
  assert.ok(at.ok);
  assert.ok(sameTiles(at.track, SHORT_LOOP));
  const off = readCode(/** @type {string} */ (writeCode(SHORT_LOOP, "laps")), {
    cols: 12,
    rows: 8,
    x: 5,
    y: 0,
  });
  assert.equal(off.ok, false, "does not fit its grid there");
});

test("one code each: a turn, a cell, the mode, turned, mirrored or backward all differ", () => {
  const base = /** @type {string} */ (writeCode(L_LOOP, "laps"));
  // One turn: the bottom-right corner pushed out by one.
  const longer = {
    cols: 5,
    rows: 4,
    tiles: L_LOOP.tiles
      .map((t) => (t.x === 3 ? { ...t, x: 4 } : t))
      .concat([
        { x: 3, y: 2, type: "straight", rotation: 90 },
        { x: 3, y: 3, type: "straight", rotation: 90 },
      ]),
  };
  const aToB = {
    cols: 1,
    rows: 3,
    tiles: [
      { x: 0, y: 2, type: "start", rotation: 0 },
      { x: 0, y: 1, type: "straight", rotation: 0 },
      { x: 0, y: 0, type: "finish", rotation: 0 },
    ],
  };
  const codes = [
    base,
    writeCode(longer, "laps"),
    writeCode(turned(L_LOOP), "laps"),
    writeCode(turned(turned(L_LOOP)), "laps"),
    writeCode(turned(turned(turned(L_LOOP))), "laps"),
    writeCode(mirrored(L_LOOP), "laps"),
    writeCode(backward(L_LOOP), "laps"),
    writeCode(backward(mirrored(L_LOOP)), "laps"),
    writeCode(aToB, "aToB"),
    writeCode(turned(aToB), "aToB"),
  ];
  assert.ok(codes.every((c) => typeof c === "string"));
  assert.equal(new Set(codes).size, codes.length, codes.join("\n"));
  // The same track: tiles in another order, moved, on another grid, a straight turned 180.
  const same = [
    { ...L_LOOP, tiles: [...L_LOOP.tiles].reverse() },
    moved(L_LOOP, 3, 2),
    moved(L_LOOP, 8, 4, 12, 8),
    {
      ...L_LOOP,
      tiles: L_LOOP.tiles.map((t) =>
        t.type === "straight" ? { ...t, rotation: STRAIGHT[(t.rotation / 90 + 2) % 4] } : t,
      ),
    },
  ];
  for (const track of same) assert.equal(writeCode(/** @type {Track} */ (track), "laps"), base);
});

test("every track can be written: the whole 12 by 8 border, and a one-row A to B", () => {
  /** @type {Tile[]} */
  const border = [];
  for (let x = 0; x < 12; x++) {
    for (let y = 0; y < 8; y++) {
      const edge = x === 0 || y === 0 || x === 11 || y === 7;
      if (!edge) continue;
      const corner = (x === 0 || x === 11) && (y === 0 || y === 7);
      /** @type {Tile} */
      const tile = corner
        ? {
            x,
            y,
            type: "curve",
            rotation: x === 0 ? (y === 0 ? 0 : 270) : y === 0 ? 90 : 180,
          }
        : { x, y, type: "straight", rotation: x === 0 || x === 11 ? 0 : 90 };
      border.push(x === 0 && y === 4 ? { ...tile, type: "startFinish" } : tile);
    }
  }
  const row = {
    cols: 12,
    rows: 1,
    tiles: Array.from({ length: 12 }, (_, x) => ({
      x,
      y: 0,
      type: /** @type {const} */ (x === 0 ? "start" : x === 11 ? "finish" : "straight"),
      rotation: /** @type {const} */ (90),
    })),
  };
  // A to B over every cell: a snake down the columns.
  /** @type {[number, number][]} */
  const cells = [];
  for (let x = 0; x < 12; x++) {
    for (let i = 0; i < 8; i++) cells.push([x, x % 2 === 0 ? i : 7 - i]);
  }
  for (const [track, mode] of /** @type {[Track, Mode][]} */ ([
    [{ cols: 12, rows: 8, tiles: border }, "laps"],
    [row, "aToB"],
    [snake(cells), "aToB"],
  ])) {
    assert.ok(checkTrack(track, mode).ok);
    const code = /** @type {string} */ (writeCode(track, mode));
    assert.ok(code.length <= MAX_CODE, `${code.length}`);
    const read = readCode(code);
    assert.ok(read.ok);
    assert.deepEqual(route(read.track, mode), route(track, mode));
  }
});

/** An A to B track along cells, each next to the one before. @param {[number, number][]} cells @returns {Track} */
function snake(cells) {
  const dir = (/** @type {number[]} */ a, /** @type {number[]} */ b) =>
    b[1] < a[1] ? 0 : b[0] > a[0] ? 1 : b[1] > a[1] ? 2 : 3;
  /** @type {Tile[]} */
  const tiles = cells.map(([x, y], i) => {
    const out = i < cells.length - 1 ? dir(cells[i], cells[i + 1]) : null;
    const into = i > 0 ? dir(cells[i - 1], cells[i]) : null;
    if (into === null)
      return { x, y, type: "start", rotation: STRAIGHT[/** @type {number} */ (out)] };
    if (out === null) return { x, y, type: "finish", rotation: STRAIGHT[into] };
    if (into === out) return { x, y, type: "straight", rotation: STRAIGHT[into % 2] };
    // A curve opens S and E at 0; find the turn that opens back the way it came and on out.
    const back = (into + 2) % 4;
    const r = /** @type {0 | 90 | 180 | 270} */ (
      STRAIGHT.find((rot) => {
        const e = [(2 + rot / 90) % 4, (1 + rot / 90) % 4];
        return e.includes(back) && e.includes(out);
      })
    );
    return { x, y, type: "curve", rotation: r };
  });
  return { cols: 12, rows: 8, tiles };
}

test("bad codes refused, never thrown", () => {
  const good = /** @type {string} */ (writeCode(SHORT_LOOP, "laps"));
  const line = /** @type {string} */ (
    writeCode(
      {
        cols: 1,
        rows: 2,
        tiles: [
          { x: 0, y: 1, type: "start", rotation: 0 },
          { x: 0, y: 0, type: "finish", rotation: 0 },
        ],
      },
      "aToB",
    )
  );
  assert.equal(readCode(line).ok, true);
  for (const bad of [
    "",
    "T",
    "X1" + good.slice(2),
    "T2" + good.slice(2),
    good + "A",
    good.slice(0, -1),
    good.slice(0, -1) + "!",
    "T1" + "A".repeat(MAX_CODE),
    good.replace(/^T1/, "t1"),
  ])
    refused(bad);
  // Non-zero unused bits: the last route character with its spare low bits set.
  const B = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const last = B.indexOf(good.at(-1) ?? "");
  for (let v = 0; v < 64; v++) {
    const text = good.slice(0, -1) + B[v];
    if (v !== last) refused(text);
  }
  // A route that leaves the grid, crosses itself, or does not close: every one-character change
  // of a lap code that is not another valid track's code is refused, and nothing throws.
  for (let i = 2; i < good.length; i++) {
    for (const ch of B) {
      const text = good.slice(0, i) + ch + good.slice(i + 1);
      const read = readCode(text);
      if (read.ok) assert.equal(writeCode(read.track, read.mode), text);
    }
  }
  // An A to B route that runs off its box, and a lap that never comes back.
  assert.equal(readCode(line.slice(0, 4) + "A" + line.slice(5)).ok, false);
});

test("unfinished has no code", () => {
  const half = { ...SHORT_LOOP, tiles: SHORT_LOOP.tiles.slice(1) };
  assert.equal(writeCode(half, "laps"), null);
  assert.equal(writeCode(SHORT_LOOP, "aToB"), null);
  assert.equal(writeCode(emptyTrack(), "laps"), null);
});
