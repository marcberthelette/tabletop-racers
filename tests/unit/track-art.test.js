// The track's art files (spec 35-03).
import assert from "node:assert/strict";
import { test } from "node:test";
import { borders, isWide, ports, sizeOf } from "../../src/game/pieces.js";
import { edges } from "../../src/game/track.js";
import { BREAKFAST } from "../../src/game/worlds.js";
import { artSize, artText, assertPlain, elements, frame } from "../art.js";

const FOLDER = "worlds/breakfast";
const TYPES = /** @type {import("../../src/game/track.js").TileType[]} */ (
  (
    "straight curve startFinish start finish wideStraight wideCurve widen outerTurn innerTurn " +
    "wideStartFinish jump cross junction"
  ).split(" ")
);
const LINES = { "line-start": "start", "line-finish": "finish", "line-wide": "wideStartFinish" };
const MARGIN = 0.125;
const PAST = 0.01;
const road = `#${BREAKFAST.colours.road.toString(16).padStart(6, "0")}`;
const piece = (/** @type {import("../../src/game/track.js").TileType} */ type) => ({
  x: 0,
  y: 0,
  type,
  rotation: /** @type {const} */ (0),
});

test("there is a file for every piece and line, with its piece's view box", () => {
  const files = [
    ...TYPES.map((t) => [`piece-${t}.svg`, t]),
    ...Object.entries(LINES).map(([name, t]) => [`${name}.svg`, t]),
  ];
  for (const [name, type] of /** @type {[string, typeof TYPES[number]][]} */ (files)) {
    const { cols, rows } = sizeOf(piece(type));
    const [w, h] = [cols + 2 * MARGIN, rows + 2 * MARGIN];
    assert.deepEqual(
      frame(artText(FOLDER, name)),
      { viewBox: `-${MARGIN} -${MARGIN} ${w} ${h}`, width: w * 256, height: h * 256 },
      name,
    );
    assertPlain(artText(FOLDER, name), name);
    assert.ok(artSize(FOLDER, name) <= 10 * 1024, `${name}: ${artSize(FOLDER, name)}`);
  }
});

/**
 * Where a piece's road reaches its sides, as `[side, at, from, to]`: the side's direction, where it
 * lies, and the road's extent along it.
 * @param {typeof TYPES[number]} type @returns {[number, number, number, number][]}
 */
function sides(type) {
  const tile = piece(type);
  const { cols, rows } = sizeOf(tile);
  if (isWide(type)) {
    const [left, right] = borders(tile);
    return ports(tile).map((port) => {
      const [across, along] = port.dir % 2 === 0 ? ["x", "y"] : ["y", "x"];
      const at = [0, cols, rows, 0][port.dir];
      const end = (/** @type {{ x: number, y: number }[]} */ list) =>
        [list[0], list[list.length - 1]].sort(
          (a, b) => Math.abs(a[along] - at) - Math.abs(b[along] - at),
        )[0][across];
      const [from, to] = [end(left), end(right)].sort((a, b) => a - b);
      return [port.dir, at, from, to];
    });
  }
  // A jump's road at its ends is as wide as its ramps: the road and its raised edges' width.
  const half = type === "jump" ? 0.25 + BREAKFAST.track.edge : 0.25;
  const open = type === "jump" ? [0, 2] : edges(tile);
  return open.map((dir) => [dir, [0, cols, rows, 0][dir], 0.5 - half, 0.5 + half]);
}

test("joins: the road runs a little past every open side, at the joining road's width", () => {
  const n = (/** @type {number} */ v) => +v.toFixed(3);
  for (const type of TYPES) {
    const rects = elements(artText(FOLDER, `piece-${type}.svg`))
      .filter((e) => e.name === "rect" && e.attributes.fill === road)
      .map(({ attributes: a }) => [+a.x, +a.y, +a.x + +a.width, +a.y + +a.height].map(n));
    for (const [dir, at, from, to] of sides(type)) {
      const [lo, hi] = dir === 0 ? [at - PAST, at] : dir === 3 ? [at - PAST, at] : [at, at + PAST];
      const want = (dir % 2 === 0 ? [from, lo, to, hi] : [lo, from, hi, to]).map(n);
      assert.ok(
        rects.some((r) => r.every((v, i) => Math.abs(v - want[i]) < 0.002)),
        `${type} side ${dir}: ${want}`,
      );
    }
  }
});
