import { WORLD } from "./world.js";

/**
 * Fit the playfield into a view of any shape, centred, keeping its proportions.
 * @param {number} width view width in pixels
 * @param {number} height view height in pixels
 */
export function fit(width, height) {
  const scale = Math.min(width / WORLD.width, height / WORLD.height);
  return {
    scale,
    x: (width - WORLD.width * scale) / 2,
    y: (height - WORLD.height * scale) / 2,
  };
}

/**
 * @param {ReturnType<typeof fit>} view
 * @param {number} px
 * @param {number} py
 */
export function toWorld(view, px, py) {
  return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
}

/**
 * @param {ReturnType<typeof fit>} view
 * @param {number} wx
 * @param {number} wy
 */
export function toScreen(view, wx, wy) {
  return { x: view.x + wx * view.scale, y: view.y + wy * view.scale };
}
