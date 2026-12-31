// The table, floor and item art files (spec 35-05).
import assert from "node:assert/strict";
import { test } from "node:test";
import { SPOT_TYPES } from "../../src/game/spots.js";
import { THEMES } from "../../src/game/worlds.js";
import { artNames, artSize, artText, assertPlain, elements, frame } from "../art.js";

const FOLDER = "worlds/breakfast";
const SPILLS = SPOT_TYPES.filter((t) => !t.retired && !["cup", "cereal"].includes(t.kind));
const n = (/** @type {number} */ v) => +v.toFixed(3);

/** Classic's honey and milk are drawn past their circles (spec 38-03). */
const loose = (/** @type {string} */ kind) => kind === "honey" || kind === "milk";

/** A spill's view box: the box of its circles, from the spot's point, grown by `by`. */
function box(/** @type {typeof SPILLS[number]} */ { circles }, by = 0) {
  const x = Math.min(...circles.map(([x, , r]) => x - r)) - by;
  const y = Math.min(...circles.map(([, y, r]) => y - r)) - by;
  const w = Math.max(...circles.map(([x, , r]) => x + r)) + by - x;
  const h = Math.max(...circles.map(([, y, r]) => y + r)) + by - y;
  return [x, y, w, h].map(n);
}

/** Every file of the spec's table and its view box. */
const FILES = {
  table: [0, 0, 1, 1.15],
  floor: [0, 0, 1, 1],
  "table-rim": [0, 0, 1, 0.05],
  "table-shadow": [0, 0, 2, 2],
  cup: [-0.34, -0.34, 0.68, 0.68],
  loop: [-0.05, -0.05, 0.1, 0.1],
  "boost-arrow": [-0.25, -0.2, 0.5, 0.4],
  "boost-arrow-wide": [-0.5, -0.2, 1, 0.4],
  pickup: [-0.15, -0.15, 0.3, 0.3],
  "prop-crumbs": [-0.5, -0.5, 1, 1],
  "prop-spoon": [-0.5, -0.5, 1, 1],
  "prop-juice": [-0.5, -0.5, 1, 1],
  ...Object.fromEntries(SPILLS.map((t) => [`spill-${t.type}`, box(t, loose(t.kind) ? 0.25 : 0)])),
};

test("complete: every table, floor and item file, plain, at its view box and size", () => {
  for (const [name, viewBox] of Object.entries(FILES)) {
    const file = `${name}.svg`;
    const found = frame(artText(FOLDER, file));
    assert.deepEqual(found.viewBox.split(" ").map(Number), viewBox, file);
    assert.deepEqual(
      [found.width, found.height].map(n),
      [viewBox[2] * 256, viewBox[3] * 256].map(n),
      file,
    );
    assertPlain(artText(FOLDER, file), file);
    assert.ok(artSize(FOLDER, file) <= 20 * 1024, `${file}: ${artSize(FOLDER, file)}`);
  }
  const total = artNames(FOLDER).reduce((sum, name) => sum + artSize(FOLDER, name), 0);
  assert.ok(total <= 300 * 1024, `${total}`);
});

/** The distance from a point to a closed line through `points`. */
const toLine = (/** @type {number[]} */ [x, y], /** @type {number[][]} */ points) =>
  Math.min(
    ...points.map(([ax, ay], i) => {
      const [bx, by] = points[(i + 1) % points.length];
      const [dx, dy] = [bx - ax, by - ay];
      const t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)),
      );
      return Math.hypot(x - ax - t * dx, y - ay - t * dy);
    }),
  );

/**
 * Check a file's first shape, a path of straight segments, against the union of its type's circles.
 * @param {string} folder @param {typeof SPILLS[number]} type @param {number} within in tiles
 */
function matches(folder, type, within) {
  const label = `${folder} ${type.type}`;
  const first = elements(artText(folder, `spill-${type.type}.svg`))[1];
  assert.equal(first.name, "path", label);
  assert.match(first.attributes.d, /^M[-\d. L]+Z$/);
  const points = [...first.attributes.d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [
    +m[1],
    +m[2],
  ]);
  /** How far a point is outside (positive) or inside the union. */
  const off = (/** @type {number[]} */ [x, y]) =>
    Math.min(...type.circles.map(([cx, cy, r]) => Math.hypot(x - cx, y - cy) - r));
  // The outline against the union: each point of it, and between two, lies near the edge.
  for (const [i, [ax, ay]] of points.entries()) {
    const [bx, by] = points[(i + 1) % points.length];
    for (const t of [0, 0.25, 0.5, 0.75]) {
      const at = [ax + (bx - ax) * t, ay + (by - ay) * t];
      assert.ok(Math.abs(off(at)) <= within, `${label} outline at ${at}: ${off(at)}`);
    }
  }
  // The union against the outline: each point of its edge lies near the outline.
  for (const [cx, cy, r] of type.circles) {
    for (let i = 0; i < 360; i++) {
      const a = (i * Math.PI) / 180;
      const at = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      if (off(at) > -1e-9) assert.ok(toLine(at, points) <= within, `${label} edge at ${at}`);
    }
  }
}

test("spill shape: Classic's honey and milk within 0.15 of their circles, crumbs within 0.02", () => {
  for (const type of SPILLS) matches(FOLDER, type, loose(type.kind) ? 0.15 : 0.02);
});

test("spill shape: every other theme's spills stay within 0.02 of the circles", () => {
  for (const { id } of THEMES.filter((t) => t.id !== "classic")) {
    for (const type of SPILLS) matches(`worlds/${id}`, type, 0.02);
  }
});

test("classic honey and milk: the outline is unpainted, the liquid is painted over it", () => {
  for (const type of SPILLS.filter((t) => loose(t.kind))) {
    const [, outline, ...rest] = elements(artText(FOLDER, `spill-${type.type}.svg`));
    assert.equal(outline.attributes.fill, "none", type.type);
    assert.ok(rest.some((e) => e.name === "path" && e.attributes.fill !== "none"));
  }
});

test("every dot of a crumbs spill lies inside its view box", () => {
  for (const { type } of SPILLS.filter((t) => t.kind === "crumbs")) {
    const [x, y, w, h] = FILES[`spill-${type}`];
    const dots = elements(artText(FOLDER, `spill-${type}.svg`)).filter((e) => e.name === "circle");
    assert.ok(dots.length > 10);
    for (const { attributes: a } of dots) {
      const [cx, cy, r] = [+a.cx, +a.cy, +a.r];
      assert.ok(
        cx - r >= x && cx + r <= x + w && cy - r >= y && cy + r <= y + h,
        `${type} ${cx},${cy}`,
      );
    }
  }
});
