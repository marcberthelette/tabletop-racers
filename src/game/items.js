// What a piece of road may carry (spec 27-01): a spill, cereal or a juice cup. Pure.

/** In the order of their values 1 to 7 in a layers string: append only. */
export const ITEMS = /** @type {const} */ ([
  "honey",
  "milk",
  "juice",
  "crumbs",
  "cereal",
  "cupLeft",
  "cupRight",
]);

/** @typedef {typeof ITEMS[number]} Item */

/** @param {unknown} value @returns {value is Item} */
export const isItem = (value) => ITEMS.includes(/** @type {Item} */ (value));
