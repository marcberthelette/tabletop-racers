import assert from "node:assert/strict";
import test from "node:test";
import { MARGIN, MENU_CARD, menuLayout, view, fit } from "../../src/game/camera.js";

/** What the car measures on screen for a phone this tall: 0.32 tiles, 4 tiles to the screen. */
const carOn = (/** @type {number} */ height) => (0.32 * height) / 4;

test("a wide screen centres the card and leaves the car in the open space on its right", () => {
  const car = carOn(412);
  const l = menuLayout(915, car);
  assert.equal(l.cardWidth, MENU_CARD);
  assert.equal(l.cardLeft, (915 - MENU_CARD) / 2);
  const right = l.cardLeft + l.cardWidth;
  assert.ok(l.carX - car / 2 >= right + MARGIN, "clear of the card");
  assert.ok(l.carX + car / 2 <= 915 - MARGIN, "clear of the screen edge");
});

test("where a centred card leaves no room for the car, the card moves left and the car sits on its right", () => {
  for (const [width, height] of [
    [664, 390],
    [640, 320],
    [568, 320],
  ]) {
    const car = carOn(height);
    const l = menuLayout(width, car);
    assert.equal(l.cardLeft, MARGIN, `${width}: card at the left`);
    assert.ok(l.cardWidth <= MENU_CARD);
    const right = l.cardLeft + l.cardWidth;
    assert.ok(l.carX - car / 2 >= right + MARGIN - 0.001, `${width}: car clear of the card`);
    assert.ok(l.carX + car / 2 <= width - MARGIN + 0.001, `${width}: car on the screen`);
  }
});

test("the car is always on the card's right, at every width", () => {
  for (let width = 560; width <= 1100; width += 20) {
    const car = carOn(320);
    const l = menuLayout(width, car);
    assert.ok(l.carX - car / 2 >= l.cardLeft + l.cardWidth, `${width}`);
    assert.ok(l.cardLeft >= MARGIN, `${width}`);
  }
});

test("a notch on either side is kept clear", () => {
  const car = carOn(390);
  const l = menuLayout(844, car, { left: 47, right: 47 });
  assert.ok(l.cardLeft >= 47 + MARGIN);
  assert.ok(l.carX + car / 2 <= 844 - 47 - MARGIN + 0.001);
  const tight = menuLayout(664, car, { left: 47, right: 47 });
  assert.equal(tight.cardLeft, 47 + MARGIN);
  assert.ok(tight.carX + car / 2 <= 664 - 47 - MARGIN + 0.001);
});

test("the view can hold the car away from the middle of the screen", () => {
  const plain = view(800, 400, 3, 2);
  assert.equal(3 * plain.scale + plain.x, 400);
  const shifted = view(800, 400, 3, 2, 620);
  assert.equal(shifted.scale, plain.scale);
  assert.equal(3 * shifted.scale + shifted.x, 620);
  assert.equal(shifted.y, plain.y);
});

test("a narrower panel, such as the finish panel, shifts by the same rule with its own width", () => {
  const car = carOn(390);
  const wide = menuLayout(915, car, { left: 0, right: 0 }, 360);
  assert.equal(wide.cardWidth, 360);
  assert.equal(wide.cardLeft, (915 - 360) / 2);
  const tight = menuLayout(420, car, { left: 0, right: 0 }, 360);
  assert.equal(tight.cardLeft, MARGIN);
  assert.ok(tight.carX - car / 2 >= tight.cardLeft + tight.cardWidth - 0.001);
  assert.ok(tight.carX + car / 2 <= 420 - MARGIN + 0.001);
});

// The spectator's view (spec 15-09): the whole track with a margin of one tile on each side.
test("fit: the whole box with a tile each side is centred and as large as the screen allows", () => {
  const box = { x: 2, y: 3, cols: 6, rows: 2 };
  // Wide screen for this box: the width decides.
  assert.deepEqual(fit(800, 600, box), { scale: 100, x: -100, y: -100 });
  // Short and wide: the height decides.
  assert.deepEqual(fit(1600, 400, box), { scale: 100, x: 300, y: -200 });
});
