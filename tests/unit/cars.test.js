import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_LOOK,
  PATTERNS,
  PRIMARIES,
  SECONDARIES,
  SHADES,
  TOY_CAR,
  makeCar,
} from "../../src/game/cars.js";

const BODY = { shape: "roundRect", x: 0, y: 0, w: 0.18, h: 0.32, r: 0.05 };
const WINDSCREENS = TOY_CAR.parts.slice(-2);
const WHEELS = TOY_CAR.parts.slice(0, 4);
/** The parts of a car between its body and its windscreens: the pattern. */
const pattern = (/** @type {import("../../src/game/cars.js").Car} */ car) => car.parts.slice(5, -2);
const stripes = (/** @type {number} */ colour) => [
  { shape: "rect", x: 0, y: 0, w: 0.04, h: 0.3, colour },
];

test("the words: 4 primaries, 3 secondaries, 4 patterns, each with a shade", () => {
  assert.deepEqual(PRIMARIES, ["red", "green", "blue", "violet"]);
  assert.deepEqual(SECONDARIES, ["black", "white", "yellow"]);
  assert.deepEqual(PATTERNS, ["none", "single", "double", "cross"]);
  for (const word of [...PRIMARIES, ...SECONDARIES])
    assert.equal(typeof SHADES[word], "number", word);
  assert.equal(SHADES.red, 0xe63946);
  assert.equal(SHADES.white, 0xffffff);
});

test("the default look is red, white, single and builds today's car exactly", () => {
  assert.deepEqual(DEFAULT_LOOK, { primary: "red", secondary: "white", pattern: "single" });
  assert.deepEqual(makeCar(DEFAULT_LOOK), TOY_CAR);
  assert.deepEqual(makeCar(), TOY_CAR);
});

test("all 48 looks build a car with the right body colour and pattern parts", () => {
  let count = 0;
  for (const primary of PRIMARIES)
    for (const secondary of SECONDARIES)
      for (const pat of PATTERNS) {
        count++;
        const car = makeCar({ primary, secondary, pattern: pat });
        const colour = SHADES[secondary];
        assert.deepEqual(car.parts.slice(0, 4), WHEELS);
        assert.deepEqual(car.parts[4], { ...BODY, colour: SHADES[primary] });
        assert.deepEqual(car.parts.slice(-2), WINDSCREENS);
        const expected = {
          none: [],
          single: stripes(colour),
          double: [-0.04, 0.04].map((x) => ({ shape: "rect", x, y: 0, w: 0.03, h: 0.3, colour })),
          cross: [...stripes(colour), { shape: "rect", x: 0, y: 0.02, w: 0.16, h: 0.03, colour }],
        }[pat];
        assert.deepEqual(pattern(car), expected, `${primary} ${secondary} ${pat}`);
      }
  assert.equal(count, 48);
});

test("with pattern none the secondary changes nothing", () => {
  assert.deepEqual(
    makeCar({ primary: "blue", secondary: "black", pattern: "none" }),
    makeCar({ primary: "blue", secondary: "yellow", pattern: "none" }),
  );
});

test("a look changes only the drawing: handling and size are the toy car's, whatever the look", () => {
  const withoutParts = (/** @type {import("../../src/game/cars.js").Car} */ car) =>
    Object.fromEntries(Object.entries(car).filter(([key]) => key !== "parts"));
  for (const primary of PRIMARIES) {
    const made = makeCar({ primary, secondary: "black", pattern: "cross" });
    assert.deepEqual(withoutParts(made), withoutParts(TOY_CAR));
  }
  assert.equal(makeCar({ primary: "violet", secondary: "yellow", pattern: "double" }).length, 0.32);
});

test("makeCar does not change TOY_CAR or the look it is given", () => {
  const before = structuredClone(TOY_CAR);
  const look = { primary: "green", secondary: "black", pattern: "cross" };
  const copy = structuredClone(look);
  makeCar(look);
  assert.deepEqual(TOY_CAR, before);
  assert.deepEqual(look, copy);
});

test("the rules never read the look", () => {
  for (const name of ["drive", "race", "check", "ghost", "track", "marks"]) {
    const text = readFileSync(new URL(`../../src/game/${name}.js`, import.meta.url), "utf8");
    const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.ok(!/\blook\b|makeCar|SHADES|PRIMARIES/.test(code), `${name}.js reads the look`);
  }
});
