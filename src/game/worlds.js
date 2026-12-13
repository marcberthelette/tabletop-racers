// Worlds are data, so a later world only adds an entry here. Distances are in tiles; colours are
// read only by src/render. Props are flat decoration made of simple shapes, drawn beneath the car.

/**
 * A shape, centred on (x, y) in tiles from the middle of what it belongs to.
 * @typedef {{ shape: "circle", x: number, y: number, r: number, colour: number, alpha?: number }
 *   | { shape: "ellipse" | "rect" | "roundRect", x: number, y: number, w: number, h: number,
 *       r?: number, colour: number, alpha?: number }} Part
 * @typedef {{ kind: string, radius: number, parts: Part[] }} PropKind radius: how far it reaches
 * @typedef {{ grip: number, speed: number }} Surface shares of the car's grip and top speed
 * @typedef {object} World
 * @property {string} id
 * @property {string} name
 * @property {{ table: number, grain: number, rim: number, road: number, edge: number,
 *   line: number, shadow: number }} colours
 * @property {{ edge: number }} track the width of the road's raised edges, in tiles
 * @property {{ road: Surface, offRoad: Surface }} surface
 * @property {{ onGrid: number, offGrid: number, margin: number, kinds: PropKind[] }} props how
 *   many props go on empty cells and on the table around the grid, within `margin` tiles of it
 */

/** @type {World} */
export const BREAKFAST = {
  id: "breakfast",
  name: "Breakfast table",
  colours: {
    table: 0xc8935a,
    grain: 0xb98552,
    rim: 0x8a5a30,
    road: 0x40454d,
    edge: 0xe9edf2,
    line: 0xffffff,
    shadow: 0x000000,
  },
  track: { edge: 0.05 },
  // Off the road the top speed stays at 40% (A-002), so the driving of spec 02-02 is unchanged.
  surface: { road: { grip: 1, speed: 1 }, offRoad: { grip: 1, speed: 0.4 } },
  props: {
    onGrid: 6,
    offGrid: 8,
    margin: 2,
    kinds: [
      {
        kind: "crumbs",
        radius: 0.3,
        parts: [
          { shape: "circle", x: -0.15, y: -0.1, r: 0.05, colour: 0xe3b778 },
          { shape: "circle", x: 0.1, y: -0.18, r: 0.035, colour: 0xd9a35f },
          { shape: "circle", x: 0.02, y: 0.08, r: 0.06, colour: 0xe3b778 },
          { shape: "circle", x: 0.2, y: 0.15, r: 0.03, colour: 0xd9a35f },
          { shape: "circle", x: -0.12, y: 0.2, r: 0.04, colour: 0xe8c48a },
        ],
      },
      {
        kind: "spoon",
        radius: 0.45,
        parts: [
          { shape: "roundRect", x: 0, y: 0.14, w: 0.07, h: 0.5, r: 0.035, colour: 0xc3c9d0 },
          { shape: "ellipse", x: 0, y: -0.22, w: 0.22, h: 0.3, colour: 0xc3c9d0 },
          { shape: "ellipse", x: 0, y: -0.22, w: 0.14, h: 0.21, colour: 0xa9b1ba },
        ],
      },
      {
        kind: "juice",
        radius: 0.4,
        parts: [
          { shape: "circle", x: 0.04, y: 0.04, r: 0.36, colour: 0x000000, alpha: 0.15 },
          { shape: "circle", x: 0, y: 0, r: 0.36, colour: 0xf4f7fa, alpha: 0.8 },
          { shape: "circle", x: 0, y: 0, r: 0.29, colour: 0xffa62b },
          { shape: "circle", x: -0.1, y: -0.1, r: 0.07, colour: 0xffd08a },
        ],
      },
      {
        kind: "bowl",
        radius: 0.9,
        parts: [
          { shape: "circle", x: 0.06, y: 0.06, r: 0.85, colour: 0x000000, alpha: 0.15 },
          { shape: "circle", x: 0, y: 0, r: 0.85, colour: 0xf3efe6 },
          { shape: "circle", x: 0, y: 0, r: 0.7, colour: 0xf7f1e1 },
          { shape: "circle", x: -0.25, y: -0.15, r: 0.12, colour: 0xd4943a },
          { shape: "circle", x: 0.2, y: -0.25, r: 0.11, colour: 0xc9862f },
          { shape: "circle", x: 0.05, y: 0.2, r: 0.12, colour: 0xd4943a },
          { shape: "circle", x: 0.32, y: 0.12, r: 0.1, colour: 0xc9862f },
          { shape: "circle", x: -0.3, y: 0.25, r: 0.1, colour: 0xd4943a },
        ],
      },
    ],
  },
};

/** Every world that ships. */
export const WORLDS = [BREAKFAST];
