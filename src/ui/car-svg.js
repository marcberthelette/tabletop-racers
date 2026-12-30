// The car seen from above, nose up, as a small SVG of its art files: the Car screen's large preview,
// the pattern buttons and the builder's marker. The game's own car is drawn by src/render from the
// same files.
import { carLayers } from "../game/cars.js";
import { artNested, drawableCar } from "../render/art.js";

/** The part of the car's world that shows: x, y, width and height in tiles, the wheels included. */
export const VIEW = /** @type {const} */ ([-0.14, -0.18, 0.28, 0.36]);

/**
 * @param {import("../game/cars.js").Car} car
 * @param {string} [label] what a screen reader says; none leaves the picture to its button's name
 * @returns {string}
 */
export function carSvg(car, label) {
  const { art, look } = drawableCar(car);
  const layers = carLayers(look).map((l) => artNested(`cars/${art}`, l.file, l.colour));
  const name = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg viewBox="${VIEW.join(" ")}" ${name}>${layers.join("")}</svg>`;
}
