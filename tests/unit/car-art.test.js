import assert from "node:assert/strict";
import { test } from "node:test";
import { artNames, artSize, artText, assertPlain, elements, frame } from "../art.js";

const FOLDER = "cars/toy";
const CAR = { viewBox: "-0.14 -0.18 0.28 0.36", width: 143.36, height: 184.32 };
const FRAMES = {
  "body.svg": CAR,
  "flame.svg": { viewBox: "-0.03 -0.04 0.06 0.08", width: 30.72, height: 40.96 },
  "pattern-cross.svg": CAR,
  "pattern-double.svg": CAR,
  "pattern-single.svg": CAR,
  "shadow.svg": CAR,
  "silhouette.svg": CAR,
  "top.svg": CAR,
  "wheels.svg": CAR,
};
const RECOLOURED = [
  "body.svg",
  "pattern-cross.svg",
  "pattern-double.svg",
  "pattern-single.svg",
  "silhouette.svg",
];

test("the toy car has every file, with its view box and size", () => {
  assert.deepEqual(artNames(FOLDER), Object.keys(FRAMES).sort());
  for (const [name, expected] of Object.entries(FRAMES)) {
    assert.deepEqual(frame(artText(FOLDER, name)), expected, name);
  }
});

test("every car file is plain shapes and small", () => {
  for (const name of artNames(FOLDER)) {
    assertPlain(artText(FOLDER, name), name);
    assert.ok(artSize(FOLDER, name) <= 20 * 1024, name);
  }
});

test("a recoloured file is white wherever it draws", () => {
  for (const name of RECOLOURED) {
    for (const { name: element, attributes } of elements(artText(FOLDER, name)).slice(1)) {
      assert.ok(["#ffffff", "none"].includes(attributes.fill), `${name} <${element}> fill`);
      assert.ok([undefined, "#ffffff"].includes(attributes.stroke), `${name} <${element}> stroke`);
    }
  }
});

test("a script, an id, a link or loose text is refused, and the file named", () => {
  const svg = (/** @type {string} */ body) => `<svg viewBox="0 0 1 1">${body}</svg>`;
  for (const bad of [
    "<script></script>",
    '<rect id="a"/>',
    '<rect fill="url(#a)"/>',
    '<image href="http://x"/>',
    '<rect onload="x()"/>',
    "<!-- a comment -->",
    "words",
  ]) {
    assert.throws(() => assertPlain(svg(bad), "bad.svg"), /bad\.svg/, bad);
  }
});
