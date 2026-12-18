// The car seen from above, nose up, as a small SVG built from its parts: the Car screen's large
// preview and the pattern buttons. Pure, so a unit test holds it; the game's own car is drawn by
// src/render. Every number and colour comes from the car's data, so the markup holds no player text.

/** The part of the car's world that shows: x, y, width and height in tiles, the wheels included. */
export const VIEW = /** @type {const} */ ([-0.14, -0.18, 0.28, 0.36]);

/** Tiles to at most four decimals, so a sum such as 0.1 + 0.2 never prints its error. @param {number} n */
const num = (n) => String(Math.round(n * 10000) / 10000);
/** @param {number} colour */
const hex = (colour) => `#${colour.toString(16).padStart(6, "0")}`;

/**
 * @param {import("../game/worlds.js?v=c996fa5").Part[]} parts
 * @param {string} [label] what a screen reader says; none leaves the picture to its button's name
 * @returns {string}
 */
export function carSvg(parts, label) {
  const shapes = parts.map((p) => {
    const fill = `fill="${hex(p.colour)}"`;
    if (p.shape === "circle")
      return `<circle cx="${num(p.x)}" cy="${num(p.y)}" r="${num(p.r)}" ${fill}/>`;
    if (p.shape === "ellipse")
      return `<ellipse cx="${num(p.x)}" cy="${num(p.y)}" rx="${num(p.w / 2)}" ry="${num(p.h / 2)}" ${fill}/>`;
    const at = `x="${num(p.x - p.w / 2)}" y="${num(p.y - p.h / 2)}" width="${num(p.w)}" height="${num(p.h)}"`;
    return p.shape === "roundRect"
      ? `<rect ${at} rx="${num(p.r ?? 0)}" ${fill}/>`
      : `<rect ${at} ${fill}/>`;
  });
  const name = label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"';
  return `<svg viewBox="${VIEW.join(" ")}" ${name}>${shapes.join("")}</svg>`;
}
