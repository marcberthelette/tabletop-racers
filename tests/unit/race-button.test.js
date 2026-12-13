import assert from "node:assert/strict";
import test from "node:test";
import { RACE_BUTTON, TOY_CAR } from "../../src/game/cars.js";

/** Relative luminance, as WCAG defines it. @param {number} c */
const luminance = (c) => {
  const [r, g, b] = [c >> 16, (c >> 8) & 0xff, c & 0xff].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** @param {number} a @param {number} b */
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("readable: white text on the Race colour has at least 4.5 to 1 contrast", () => {
  assert.ok(contrast(RACE_BUTTON, 0xffffff) >= 4.5, String(contrast(RACE_BUTTON, 0xffffff)));
});

test("the Race colour is the toy car's red, darkened", () => {
  const body = TOY_CAR.parts.find((p) => p.colour === 0xe63946)?.colour ?? 0xe63946;
  assert.ok(luminance(RACE_BUTTON) < luminance(body));
  assert.ok(RACE_BUTTON >> 16 > 0x90, "still clearly red");
});
