// The game's colours, defined once (style guide §4). Numbers for PixiJS; `css` gives the same for
// the page.
export const TABLE = 0x101820;
export const GROUND = 0x2d4a3a;
export const ROAD = 0x8a8f98;
export const LINE = 0xffffff;
export const CAR = 0xe63946;
export const GLASS = 0x1d3557;

/** @param {number} colour */
export const css = (colour) => `#${colour.toString(16).padStart(6, "0")}`;
