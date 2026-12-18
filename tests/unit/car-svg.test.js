import assert from "node:assert/strict";
import test from "node:test";
import { makeCar } from "../../src/game/cars.js";
import { VIEW, carSvg } from "../../src/ui/car-svg.js";

const look = { primary: "violet", secondary: "yellow", pattern: "cross" };

test("the preview holds one shape per part of the car, in drawing order", () => {
  const car = makeCar(look);
  const svg = carSvg(car.parts);
  assert.match(svg, /^<svg [^>]*viewBox="/);
  assert.equal((svg.match(/<(rect|ellipse|circle)\b/g) ?? []).length, car.parts.length);
  assert.ok(svg.indexOf("#7b3fc4") < svg.indexOf("#ffd60a"), "the body is under the pattern");
  assert.ok(svg.indexOf("#ffd60a") < svg.lastIndexOf("#1d3557"), "the windscreens are over it");
});

test("a rounded rectangle is a rect with a radius, a plain one has none", () => {
  const svg = carSvg([
    { shape: "roundRect", x: 0, y: 0, w: 0.18, h: 0.32, r: 0.05, colour: 0xe63946 },
    { shape: "rect", x: 0, y: 0, w: 0.04, h: 0.3, colour: 0xffffff },
    { shape: "ellipse", x: 0, y: 0, w: 0.1, h: 0.2, colour: 0x000000 },
  ]);
  assert.match(
    svg,
    /<rect x="-0.09" y="-0.16" width="0.18" height="0.32" rx="0.05" fill="#e63946"\/>/,
  );
  assert.match(svg, /<rect x="-0.02" y="-0.15" width="0.04" height="0.3" fill="#ffffff"\/>/);
  assert.match(svg, /<ellipse cx="0" cy="0" rx="0.05" ry="0.1" fill="#000000"\/>/);
});

test("the view holds the whole car, wheels included", () => {
  const [x, y, w, h] = VIEW;
  for (const p of makeCar().parts) {
    assert.ok(x <= p.x - p.w / 2 && p.x + p.w / 2 <= x + w, "across");
    assert.ok(y <= p.y - p.h / 2 && p.y + p.h / 2 <= y + h, "along");
  }
});

test("a colour is six hex digits, padded", () => {
  assert.match(
    carSvg([{ shape: "rect", x: 0, y: 0, w: 1, h: 1, colour: 0x0000ff }]),
    /fill="#0000ff"/,
  );
});
