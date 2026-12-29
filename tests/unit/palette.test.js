// The manual builder's palette (specs 34-05 and 34-07).
import assert from "node:assert/strict";
import { test } from "node:test";
import { FIRST_ORDER, paletteOf, readOff, readOrder, toFront } from "../../src/game/palette.js";
import { OPTIONAL_PIECES } from "../../src/game/pieces.js";

test("the first order holds every piece once", () => {
  const all = ["straight", "curve", "startFinish", ...OPTIONAL_PIECES];
  assert.deepEqual([...FIRST_ORDER].sort(), all.sort());
});

test("a piece used moves to the front", () => {
  const next = toFront(FIRST_ORDER, "junction");
  assert.equal(next[0], "junction");
  assert.equal(next.length, FIRST_ORDER.length);
  assert.equal(paletteOf(next, new Set(), 8).shown.includes("cross"), false);
});

test("a stored order that does not read is replaced by the first one", () => {
  for (const bad of [undefined, "curve", [1], ["curve", "curve"], ["curve", "teleport"]]) {
    assert.deepEqual(readOrder(bad), [...FIRST_ORDER]);
  }
});

test("a piece a stored order lacks comes at the end", () => {
  const short = FIRST_ORDER.filter((p) => p !== "straight").reverse();
  assert.deepEqual(readOrder(short), [...short, "straight"]);
});

test("pieces switched off show nowhere, and the rest fill the palette", () => {
  const { on, shown, more } = paletteOf(FIRST_ORDER, new Set(["jump"]), 8);
  assert.equal(on.includes("jump"), false);
  assert.equal(shown.length, 8);
  assert.equal(more, true);
});

test('with no more on than fit there is no "..."', () => {
  const { shown, more } = paletteOf(FIRST_ORDER, new Set(OPTIONAL_PIECES), 8);
  assert.deepEqual(shown, ["straight", "curve", "startFinish"]);
  assert.equal(more, false);
});

test("only pieces that can be switched off are read as off", () => {
  assert.deepEqual([...readOff(["jump", "straight", "teleport"])], ["jump"]);
  assert.deepEqual([...readOff("jump")], []);
});
