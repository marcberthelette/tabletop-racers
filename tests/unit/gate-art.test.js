// The gate's art files (spec 36-05).
import assert from "node:assert/strict";
import { test } from "node:test";
import { ART_FILES } from "../../src/render/art.js";
import { artSize, artText, assertPlain, elements, frame } from "../art.js";

const FOLDER = "worlds/breakfast";
const [WHITE, DARK] = ["#ffffff", "#1d2129"];
const FILES = {
  "gate-bar": { viewBox: "0 0 1 1", width: 256, height: 256 },
  "gate-post": { viewBox: "0 0 0.13 1", width: 33.28, height: 256 },
  "gate-foot": { viewBox: "-0.09 -0.09 0.18 0.18", width: 46.08, height: 46.08 },
};
/** A file's shapes, without its root. @param {string} name */
const shapes = (name) => elements(artText(FOLDER, `${name}.svg`)).slice(1);

test("the three files are in the folder's list, plain and small, with their view boxes", () => {
  for (const [name, want] of Object.entries(FILES)) {
    assert.ok(ART_FILES[FOLDER].includes(name), name);
    const text = artText(FOLDER, `${name}.svg`);
    assertPlain(text, name);
    assert.deepEqual(frame(text), want, name);
    assert.ok(artSize(FOLDER, `${name}.svg`) <= 10 * 1024, name);
  }
});

test("the bar is 24 squares in 2 rows, white and dark in turn, dark at the top left", () => {
  const squares = shapes("gate-bar").map(({ name, attributes: a }) => {
    assert.equal(name, "rect");
    return { x: Number(a.x), y: Number(a.y), w: Number(a.width), h: Number(a.height), f: a.fill };
  });
  assert.equal(squares.length, 24);
  for (const s of squares) {
    const column = Math.round(s.x * 12);
    const row = Math.round(s.y * 2);
    assert.ok(Math.abs(s.x - column / 12) < 0.001 && Math.abs(s.w - 1 / 12) < 0.001);
    assert.equal(s.h, 0.5);
    assert.equal(s.f, (column + row) % 2 === 0 ? DARK : WHITE, `${column},${row}`);
  }
  assert.equal(new Set(squares.map((s) => `${s.x},${s.y}`)).size, 24);
});

test("the post is dark with a band along it, and the foot a circle", () => {
  assert.deepEqual(
    shapes("gate-post").map((s) => s.attributes),
    [
      { x: "0", y: "0", width: "0.13", height: "1", fill: DARK },
      { x: "0.02", y: "0", width: "0.09", height: "1", fill: "#3b414d" },
    ],
  );
  assert.deepEqual(shapes("gate-foot"), [
    { name: "circle", attributes: { cx: "0", cy: "0", r: "0.085", fill: "#2c3036" } },
  ]);
});
