import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_LOOK,
  PATTERNS,
  PRIMARIES,
  SECONDARIES,
  OPPONENT_CARS,
  SHADES,
  TOY_CAR,
  brakeParts,
  lampsAt,
  makeCar,
  reverseParts,
} from "../../src/game/cars.js";

const BODY = { shape: "roundRect", x: 0, y: 0, w: 0.18, h: 0.32, r: 0.05 };
// The last parts are the four lamps, each a rim then its lamp; the windscreens come just before them.
const WINDSCREENS = TOY_CAR.parts.slice(-10, -8);
const LAMPS = TOY_CAR.parts.slice(-8);
const WHEELS = TOY_CAR.parts.slice(0, 4);
/** The parts of a car between its body and its windscreens: the pattern. */
const pattern = (/** @type {import("../../src/game/cars.js").Car} */ car) =>
  car.parts.slice(5, -10);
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
        assert.deepEqual(car.parts.slice(-10, -8), WINDSCREENS);
        assert.deepEqual(car.parts.slice(-8), LAMPS);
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

test("front and back: two white lamps at the nose, two red at the tail, each on a dark rim", () => {
  const rim = (/** @type {number} */ x, /** @type {number} */ y) => ({
    shape: "roundRect",
    x,
    y,
    w: 0.062,
    h: 0.047,
    r: 0.016,
    colour: 0x111111,
    lamp: true,
  });
  const lamp = (
    /** @type {number} */ x,
    /** @type {number} */ y,
    /** @type {number} */ colour,
  ) => ({ shape: "roundRect", x, y, w: 0.05, h: 0.035, r: 0.01, colour, lamp: true });
  // Nose up: the front is -y.
  assert.deepEqual(LAMPS, [
    rim(-0.05, -0.132),
    lamp(-0.05, -0.132, 0xffffff),
    rim(0.05, -0.132),
    lamp(0.05, -0.132, 0xffffff),
    rim(-0.05, 0.132),
    lamp(-0.05, 0.132, 0xff1f1f),
    rim(0.05, 0.132),
    lamp(0.05, 0.132, 0xff1f1f),
  ]);
  for (const p of LAMPS) {
    assert.ok(p.shape === "roundRect");
    assert.ok(Math.abs(p.x) + p.w / 2 <= TOY_CAR.width / 2, "inside the width");
    assert.ok(Math.abs(p.y) + p.h / 2 <= TOY_CAR.length / 2, "inside the length");
  }
  assert.equal(TOY_CAR.parts.filter((p) => p.lamp).length, 8);
});

test("the computer's cars have the lamps too", () => {
  for (const car of OPPONENT_CARS) assert.deepEqual(car.parts.slice(-8), LAMPS);
});

test("the lamps leave the car's size and handling as they were", () => {
  const { length, width, topSpeed, acceleration, turnRate, grip } = TOY_CAR;
  assert.deepEqual(
    { length, width, topSpeed, acceleration, turnRate, grip },
    { length: 0.32, width: 0.18, topSpeed: 3, acceleration: 3, turnRate: 3, grip: 8 },
  );
});

test("brake lights: a glow and a brighter lamp over each rear lamp", () => {
  const parts = brakeParts(TOY_CAR.parts);
  const lit = parts.filter((p) => p.shape === "roundRect");
  assert.deepEqual(
    lit.map((p) => [p.x, p.y]),
    lampsAt(TOY_CAR.parts, "rear").map((p) => [p.x, p.y]),
  );
  assert.equal(lit.length, 2);
  const glow = parts.filter((p) => p.shape === "circle");
  assert.ok(glow.length >= 2 && glow.every((p) => p.y > 0 && (p.alpha ?? 1) < 0.5));
  assert.deepEqual(brakeParts([]), []);
});

test("reversing lights: the brake lights' shapes over each rear lamp, white and half as strong", () => {
  const parts = reverseParts(TOY_CAR.parts);
  const brake = brakeParts(TOY_CAR.parts);
  const shape = (/** @type {import("../../src/game/worlds.js").Part} */ p) => ({
    ...p,
    colour: 0,
    alpha: 0,
  });
  assert.deepEqual(parts.map(shape), brake.map(shape));
  const glow = (/** @type {typeof parts} */ list) => list.filter((p) => p.shape === "circle");
  assert.deepEqual(
    glow(parts).map((p) => p.alpha),
    glow(brake).map((p) => (p.alpha ?? 1) / 2),
  );
  assert.ok(glow(parts).every((p) => p.colour === 0xffffff));
  // The lamps are a soft white, not the headlights' pure one.
  assert.ok(parts.filter((p) => p.shape === "roundRect").every((p) => p.colour === 0xd8d8d8));
  assert.deepEqual(reverseParts([]), []);
});

test("lamps: two at the nose and two at the tail", () => {
  assert.deepEqual(
    lampsAt(TOY_CAR.parts, "front").map((p) => p.x),
    [-0.05, 0.05],
  );
  assert.ok(lampsAt(TOY_CAR.parts, "front").every((p) => p.y < 0));
  assert.ok(lampsAt(TOY_CAR.parts, "rear").every((p) => p.y > 0));
});
