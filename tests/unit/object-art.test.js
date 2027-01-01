// Specs 39-02 and 39-07: every theme's drawings of the mug, bowl, plate and cereal boxes.
import assert from "node:assert/strict";
import test from "node:test";
import { ART_FILES } from "../../src/render/art.js";
import { shapeOf } from "../../src/game/shapes.js";
import { THEMES } from "../../src/game/worlds.js";
import { artSize, artText, assertPlain, elements, frame } from "../art.js";
import { FLAT_BOXES, OBJECTS } from "../objects.js";

const FOLDERS = THEMES.map((t) => `worlds/${t.id === "classic" ? "breakfast" : t.id}`);
/** How far a drawing's edge may be from the solid shape's, in tiles; the pixel theme, a square. */
const EXACT = 0.01;
const SQUARE = 0.05;

/** Half the width and depth of a shape. */
const halves = (/** @type {import("../../src/game/spots.js").SpotName} */ type) => {
  const shape = shapeOf(type);
  return "r" in shape ? [shape.r, shape.r] : [shape.hx, shape.hy];
};

test("complete: every theme holds the nine files, plain, at their view box and size", () => {
  for (const folder of FOLDERS) {
    for (const type of [...OBJECTS, ...FLAT_BOXES]) {
      const name = `object-${type}`;
      assert.ok(ART_FILES[folder].includes(name), `${folder} ${name}`);
      const text = artText(folder, `${name}.svg`);
      const [hx, hy] = halves(type).map((h) => h + 0.25);
      const found = frame(text);
      assert.deepEqual(found.viewBox.split(" ").map(Number), [-hx, -hy, 2 * hx, 2 * hy]);
      assert.deepEqual([found.width, found.height], [512 * hx, 512 * hy], `${folder} ${name}`);
      assertPlain(text, `${folder} ${name}`);
      assert.ok(artSize(folder, `${name}.svg`) <= 20 * 1024, `${folder} ${name}`);
    }
  }
});

/** The box round the squares of a path of the pixel theme. @param {string} d */
function squares(d) {
  const xs = [];
  const ys = [];
  for (const m of d.matchAll(/M(-?[\d.]+) (-?[\d.]+)h([\d.]+)v([\d.]+)/g)) {
    const [x, y, w, h] = m.slice(1).map(Number);
    xs.push(x, x + w);
    ys.push(y, y + h);
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

test("to scale: the drawn body of each is the solid shape", () => {
  for (const folder of FOLDERS) {
    for (const type of [...OBJECTS, ...FLAT_BOXES]) {
      const label = `${folder} ${type}`;
      const found = elements(artText(folder, `object-${type}.svg`));
      const [hx, hy] = halves(type);
      const solid = found.filter((e) => e.attributes.opacity === undefined);
      if (folder === "worlds/pixel") {
        const box = squares(solid[1].attributes.d);
        for (const [i, edge] of [-hx, -hy, hx, hy].entries()) {
          assert.ok(Math.abs(box[i] - edge) <= SQUARE + 1e-9, `${label}: ${box}`);
        }
        continue;
      }
      const near = (/** @type {string} */ v, /** @type {number} */ want) =>
        Math.abs(Number(v) - want) <= EXACT;
      const body = solid.find(({ name, attributes: a }) =>
        type.includes("box")
          ? name === "rect" && near(a.width, 2 * hx) && near(a.height, 2 * hy) && !a.stroke
          : name === "circle" && near(a.r, hx) && !a.stroke,
      );
      assert.ok(body, `${label} has no body of the shape's size`);
    }
  }
});
