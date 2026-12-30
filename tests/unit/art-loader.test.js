import assert from "node:assert/strict";
import { test } from "node:test";
import { STYLES, TOY_CAR, makeCar } from "../../src/game/cars.js";
import { ART_FILES, artNested, artSvg, loadArt } from "../../src/render/art.js";
import { artNames, artSize, artText, elements } from "../art.js";

const read = (/** @type {string} */ key) =>
  artText(key.slice(0, key.lastIndexOf("/")), key.slice(key.lastIndexOf("/") + 1));

test("each art folder holds the files the loader lists, within 300 KB", () => {
  for (const [folder, names] of Object.entries(ART_FILES)) {
    assert.deepEqual(artNames(folder), names.map((n) => `${n}.svg`).sort(), folder);
    const total = artNames(folder).reduce((sum, name) => sum + artSize(folder, name), 0);
    assert.ok(total <= 300 * 1024, `${folder}: ${total}`);
  }
});

test("a file that fails is named, and a second load fetches only that one", async () => {
  /** @type {string[]} */
  const asked = [];
  const folder = `cars/${TOY_CAR.art}`;
  const failing = (/** @type {string} */ key) => {
    if (key.endsWith("top.svg")) throw new Error("no network");
    return read(key);
  };
  await assert.rejects(loadArt([folder], failing), /^Error: cars\/toy\/top\.svg$/);
  assert.throws(() => artSvg(folder, "top"), /not loaded/);
  await loadArt([folder], (key) => (asked.push(key), read(key)));
  assert.deepEqual(asked, ["cars/toy/top.svg"]);
  assert.match(artSvg(folder, "top"), /<svg/);
});

test("in a picture a file sits at its view box, and its white takes the colour", () => {
  const nested = artNested("cars/toy", "body", 0x2a9d44);
  assert.match(nested, /^<svg x="-0.14" y="-0.18" width="0.28" height="0.36" viewBox=/);
  assert.match(nested, /fill="#2a9d44"/);
  assert.ok(!nested.includes("#ffffff"));
});

/** Where a shape's middle is, in tiles; null for one this cannot tell (turned, or with arcs). */
function middle(/** @type {ReturnType<typeof elements>[number]} */ { name, attributes: a }) {
  if (a.transform || (name === "path" && /[aAhHvV]/.test(a.d))) return null;
  if (name === "rect") return [+a.x + +a.width / 2, +a.y + +a.height / 2];
  if (a.cx !== undefined) return [+a.cx, +a.cy];
  const n = (a.d ?? a.points)?.match(/-?\d*\.?\d+/g)?.map(Number);
  if (!n) return null;
  return [0, 1].map((axis) => {
    const along = n.filter((_, i) => i % 2 === axis);
    return (Math.min(...along) + Math.max(...along)) / 2;
  });
}

test("every theme's lamps are painted where the glow and beams come from", () => {
  const { lamps } = TOY_CAR;
  for (const { id } of STYLES) {
    const folder = `cars/${makeCar({ ...TOY_CAR.look, style: id }).art}`;
    const middles = elements(artText(folder, "top.svg")).slice(1).map(middle);
    for (const [x, y] of [...lamps.front, ...lamps.rear]) {
      const near = middles.some((m) => m && Math.hypot(m[0] - x, m[1] - y) < 0.002);
      assert.ok(near, `${folder}: no lamp at ${x}, ${y}`);
    }
  }
});
