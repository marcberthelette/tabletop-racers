import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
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
  STYLES,
  carLayers,
  makeCar,
  reverseParts,
} from "../../src/game/cars.js";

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

test("all 48 looks are drawn from the car's files, each file in its colour", () => {
  let count = 0;
  for (const primary of PRIMARIES)
    for (const secondary of SECONDARIES)
      for (const pattern of PATTERNS) {
        count++;
        const look = { primary, secondary, pattern };
        assert.deepEqual(makeCar(look).look, look);
        const stripes =
          pattern === "none" ? [] : [{ file: `pattern-${pattern}`, colour: SHADES[secondary] }];
        assert.deepEqual(carLayers(look), [
          { file: "wheels" },
          { file: "body", colour: SHADES[primary] },
          ...stripes,
          { file: "top" },
        ]);
      }
  assert.equal(count, 48);
});

test("with pattern none the secondary changes nothing", () => {
  assert.deepEqual(
    carLayers({ primary: "blue", secondary: "black", pattern: "none" }),
    carLayers({ primary: "blue", secondary: "yellow", pattern: "none" }),
  );
});

test("a look changes only the drawing: handling and size are the toy car's, whatever the look", () => {
  const withoutLook = (/** @type {import("../../src/game/cars.js").Car} */ car) =>
    Object.fromEntries(Object.entries(car).filter(([key]) => key !== "look"));
  for (const primary of PRIMARIES) {
    const made = makeCar({ primary, secondary: "black", pattern: "cross" });
    assert.deepEqual(withoutLook(made), withoutLook(TOY_CAR));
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

test("front and back: two lamps at the nose and two at the tail, inside the car", () => {
  const { lamps, width, length } = TOY_CAR;
  // Nose up: the front is -y.
  assert.deepEqual(
    lamps.front.map(([x]) => x),
    [-0.05, 0.05],
  );
  assert.ok(lamps.front.every(([, y]) => y < 0));
  assert.ok(lamps.rear.every(([, y]) => y > 0));
  assert.equal(lamps.rear.length, 2);
  for (const [x, y] of [...lamps.front, ...lamps.rear]) {
    assert.ok(Math.abs(x) + lamps.w / 2 <= width / 2, "inside the width");
    assert.ok(Math.abs(y) + lamps.h / 2 <= length / 2, "inside the length");
  }
});

test("the computer's cars have the lamps too", () => {
  for (const car of OPPONENT_CARS) assert.deepEqual(car.lamps, TOY_CAR.lamps);
});

test("the lamps leave the car's size and handling as they were", () => {
  const { length, width, topSpeed, acceleration, turnRate, grip } = TOY_CAR;
  assert.deepEqual(
    { length, width, topSpeed, acceleration, turnRate, grip },
    { length: 0.32, width: 0.18, topSpeed: 3, acceleration: 3, turnRate: 3, grip: 8 },
  );
});

const NO_LAMPS = { front: [], rear: [], w: 0, h: 0, r: 0 };

test("brake lights: a glow and a brighter lamp over each rear lamp", () => {
  const parts = brakeParts(TOY_CAR.lamps);
  const lit = parts.filter((p) => p.shape === "roundRect");
  assert.deepEqual(
    lit.map((p) => [p.x, p.y]),
    TOY_CAR.lamps.rear,
  );
  assert.equal(lit.length, 2);
  const glow = parts.filter((p) => p.shape === "circle");
  assert.ok(glow.length >= 2 && glow.every((p) => p.y > 0 && (p.alpha ?? 1) < 0.5));
  assert.deepEqual(brakeParts(NO_LAMPS), []);
});

test("reversing lights: the brake lights' shapes over each rear lamp, white and half as strong", () => {
  const parts = reverseParts(TOY_CAR.lamps);
  const brake = brakeParts(TOY_CAR.lamps);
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
  assert.deepEqual(reverseParts(NO_LAMPS), []);
});

test("the themes are today's car and one per art folder, and the API takes exactly these", () => {
  const at = (/** @type {string} */ path) => new URL(`../../${path}`, import.meta.url);
  const folders = readdirSync(at("src/assets/cars")).filter((f) => f !== "toy");
  assert.deepEqual(
    STYLES.map((s) => s.id),
    ["classic", ...folders.sort()],
  );
  const api = JSON.parse(readFileSync(at("api/openapi.json"), "utf8"));
  assert.deepEqual(
    api.components.schemas.Look.properties.style.enum,
    STYLES.map((s) => s.id),
  );
});

test("a themed look is drawn from its folder, with one livery for every pattern", () => {
  const look = { primary: "red", secondary: "white", pattern: "double", style: "pixel" };
  const files = (/** @type {object} */ over) =>
    carLayers(/** @type {any} */ ({ ...look, ...over })).map((l) => l.file);
  assert.equal(makeCar(/** @type {any} */ (look)).art, "pixel");
  assert.deepEqual(files({}), ["wheels", "body", "livery", "top"]);
  assert.deepEqual(files({ pattern: "none" }), ["wheels", "body", "top"]);
  assert.deepEqual(files({ style: "classic" }), ["wheels", "body", "pattern-double", "top"]);
});
