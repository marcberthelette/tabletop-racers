// What a piece of road may carry (specs 27-01 and 28-01): a spill, cereal, a juice cup or a speed
// boost. Pure.

/** In the order of their values 1 to 8 in a layers string: append only. */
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

/** @param {unknown} value @returns {value is Item} */
export const isItem = (value) => ITEMS.includes(/** @type {Item} */ (value));
