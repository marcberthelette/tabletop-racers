import assert from "node:assert/strict";
import test from "node:test";
import { makeCar } from "../../src/game/cars.js";
import { VIEW, carSvg } from "../../src/ui/car-svg.js";
import { loadTestArt } from "../art.js";

await loadTestArt("cars/toy");
const look = /** @type {const} */ ({ primary: "violet", secondary: "yellow", pattern: "cross" });

test("the preview holds the car's files in drawing order, each in its colour", () => {
  const svg = carSvg(makeCar(look));
  assert.match(svg, /^<svg viewBox="-0.14 -0.18 0.28 0.36" aria-hidden="true">/);
  assert.equal((svg.match(/<svg x=/g) ?? []).length, 4);
  assert.ok(svg.indexOf("#7b3fc4") < svg.indexOf("#ffd60a"), "the body is under the pattern");
  assert.ok(svg.indexOf("#ffd60a") < svg.lastIndexOf("#1d3557"), "the windscreens are over it");
});

test("no pattern draws no pattern file", () => {
  const svg = carSvg(makeCar({ ...look, pattern: "none" }));
  assert.equal((svg.match(/<svg x=/g) ?? []).length, 3);
  assert.ok(!svg.includes("#ffd60a"));
});

test("a label names the picture for a screen reader", () => {
  assert.match(carSvg(makeCar(look), "Your car"), /role="img" aria-label="Your car"/);
});

test("the view is the files' own", () => {
  assert.equal(VIEW.join(" "), "-0.14 -0.18 0.28 0.36");
});
