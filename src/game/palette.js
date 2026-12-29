// The manual builder's palette (specs 34-05 and 34-07): the pieces used last come first, the rest
// are behind "...", and pieces switched off show nowhere. Pure.
import { OPTIONAL_PIECES } from "./pieces.js";

/** @typedef {import("./track.js").TileType} TileType */

/** The order before any piece is used. */
export const FIRST_ORDER = /** @type {readonly TileType[]} */ ([
  "straight",
  "curve",
  "startFinish",
  "wideStraight",
  "wideCurve",
  "widen",
  "jump",
  "cross",
  "wideStartFinish",
  "outerTurn",
  "innerTurn",
  "junction",
]);

/**
 * The stored order, or the first one when it does not read or names a piece unknown or twice. A
 * piece it lacks comes at the end.
 * @param {unknown} stored @returns {TileType[]}
 */
export function readOrder(stored) {
  const known = (/** @type {unknown} */ p) => FIRST_ORDER.includes(/** @type {TileType} */ (p));
  if (!Array.isArray(stored) || !stored.every(known) || new Set(stored).size !== stored.length) {
    return [...FIRST_ORDER];
  }
  return [...stored, ...FIRST_ORDER.filter((p) => !stored.includes(p))];
}

/** The order with a piece just used in front. @param {readonly TileType[]} order @param {TileType} type */
export const toFront = (order, type) => [type, ...order.filter((p) => p !== type)];

/**
 * The stored pieces switched off: those that can be, of the ones named.
 * @param {unknown} stored @returns {Set<string>}
 */
export const readOff = (stored) =>
  new Set(Array.isArray(stored) ? OPTIONAL_PIECES.filter((p) => stored.includes(p)) : []);

/**
 * What the palette shows: the first `fit` pieces that are on, and whether others wait behind "...".
 * @param {readonly TileType[]} order @param {ReadonlySet<string>} off @param {number} fit
 */
export function paletteOf(order, off, fit) {
  const on = order.filter((p) => !off.has(p));
  return { on, shown: on.slice(0, fit), more: on.length > fit };
}
