// What a piece of road may carry (specs 27-01 and 28-01): a spill, cereal, a juice cup or a speed
// boost. Pure.

/**
 * In the order of their values 1 to 8 in a layers string: append only. Every one but `boost` is
 * retired (spec 30-01): spills and objects are placed as spots, and their values stay reserved.
 */
export const ITEMS = /** @type {const} */ ([
  "honey",
  "milk",
  "juice",
  "crumbs",
  "cereal",
  "cupLeft",
  "cupRight",
  "boost",
]);

/** @typedef {typeof ITEMS[number]} Item */

/** Whether a piece keeps this: the boost pad alone. @param {unknown} value @returns {value is "boost"} */
export const isItem = (value) => value === "boost";

/** Whether this is an item that tracks no longer keep. @param {unknown} value */
export const isRetired = (value) =>
  value !== "boost" && ITEMS.includes(/** @type {Item} */ (value));
