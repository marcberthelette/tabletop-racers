// Places for the objects of spec 39-01.
import { spotBar } from "../src/game/placing.js";
import { onRoad } from "../src/game/drive.js";
import { shapeOf, toShape } from "../src/game/shapes.js";

/** @typedef {import("../src/game/track.js").Track} Track */

export const OBJECTS = /** @type {const} */ (["mug", "bowl", "plate", "box-across", "box-down"]);

/** How many places of each are raced, spread round the loop. */
const PLACES = 4;

/** Whether any point of the road lies under the shape. */
function reaches(/** @type {Track} */ track, /** @type {any} */ spot) {
  const shape = shapeOf(spot.type);
  for (let y = spot.y - 1; y <= spot.y + 1; y += 0.02) {
    for (let x = spot.x - 1; x <= spot.x + 1; x += 0.02) {
      if (toShape(shape, x - spot.x, y - spot.y).far < 0 && onRoad(track, x, y)) return true;
    }
  }
  return false;
}

/**
 * Allowed places for a type where its shape lies partly on a loop's road, spread round it.
 * @param {Track} track @param {import("../src/game/spots.js").SpotName} type
 */
export function partlyOnRoad(track, type) {
  const found = [];
  for (let y = 0; y <= track.rows; y += 0.5) {
    for (let x = 0; x <= track.cols; x += 0.5) {
      const spot = { type, x, y };
      if (!spotBar(track, "laps", spot) && reaches(track, spot)) found.push(spot);
    }
  }
  const step = Math.max(1, Math.floor(found.length / PLACES));
  return found.filter((_, i) => i % step === 0).slice(0, PLACES);
}

/** The flat cereal box of spec 39-06, open to each side. */
export const FLAT_BOXES = /** @type {const} */ ([
  "flatbox-up",
  "flatbox-right",
  "flatbox-down",
  "flatbox-left",
]);
