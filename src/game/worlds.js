// Worlds are data, so a later world only adds an entry here. Distances are in tiles; colours are
// read only by src/render. Props are flat decoration made of simple shapes, drawn beneath the car.

/**
 * A shape, centred on (x, y) in tiles from the middle of what it belongs to.
 * @typedef {{ shape: "circle", x: number, y: number, r: number, colour: number, alpha?: number }
 *   | { shape: "ellipse" | "rect" | "roundRect", x: number, y: number, w: number, h: number,
 *       r?: number, colour: number, alpha?: number, lamp?: boolean }} Part
 * lamp: part of a car's lights, which the leaderboard ghost leaves out
 * @typedef {{ kind: string, radius: number, parts: Part[] }} PropKind radius: how far it reaches
 * @typedef {{ grip: number, speed: number, slow?: number }} Surface shares of the car's grip and top
 *   speed. slow: how fast a car too fast for it loses speed, in tiles per second per second; as hard
 *   as its brake when left out
 * @typedef {"honey" | "milk" | "juice" | "crumbs"} SurfaceItem an item that is a surface
 * @typedef {object} World
 * @property {string} id
 * @property {string} name
 * @property {string} art its art folder, under `src/assets/worlds/`
 * @property {{ table: number, grain: number, rim: number, road: number, edge: number,
 *   line: number, shadow: number, floor: number, joint: number }} colours rim: the builder's grid
 *   border; floor and joint: the tiled floor far below the table's edge
 * @property {{ background: number, text: number, muted: number, border: number, accent: number,
 *   radius: number, shadow: { dx: number, dy: number, blur: number, alpha: number } }} panel the
 *   menu's card: colours, corner radius in pixels, and a soft shadow (offset and blur in pixels)
 * @property {{ glass: { colour: number, alpha: number }, rim: { colour: number, alpha: number },
 *   icon: number, iconHeld: number, heldFill: { colour: number, alpha: number }, brake: number,
 *   gas: number }} buttons the driving and pause buttons (spec 07-04): steering keys and pause are
 *   glass with a rim and an icon, lit by `heldFill` and `iconHeld` when held; brake and gas are
 *   solid pedals with the same icon colour
 * @property {{ lit: number, unlit: number, board: number, rim: number }} [startLights] the start
 *   light board (spec 07-08): the lit lamp, the unlit lamp, the board and its rim; a world with none
 *   gets red lamps on a dark board
 * @property {{ colour: number, width: number }} [tableRim] the rim along the table's edge (spec
 *   07-10): a band of this colour and width in tiles, inside the grid's border; a world with none
 *   has no rim
 * @property {{ red: number, cream: number }} [floorTiles] the floor's art (spec 07-10): diamonds of
 *   `red` on `cream`, a tile across; a world with none has the plain tiled floor
 * @property {number[]} [confetti] the colours of the finish confetti (spec 07-09); a world with
 *   none gets white pieces
 * @property {{ edge: number }} track the width of the road's raised edges, in tiles
 * @property {{ road: Surface, offRoad: Surface }} surface
 * @property {Record<SurfaceItem, Surface>} spills what honey, milk, juice and crumbs do, as shares
 *   of the road's (spec 27-02)
 * @property {{ onGrid: number, kinds: PropKind[] }} props how many props go on empty cells, and
 *   which: each fits inside a cell
 */

/** @type {World} */
export const BREAKFAST = {
  id: "breakfast",
  name: "Breakfast table",
  art: "breakfast",
  colours: {
    table: 0xc8935a,
    grain: 0xb98552,
    rim: 0x8a5a30,
    road: 0x40454d,
    edge: 0xe9edf2,
    line: 0xffffff,
    shadow: 0x000000,
    floor: 0x3a3f47,
    joint: 0x2c3036,
  },
  // A cream card like a cereal box or a paper menu (spec 07-01). The accent is the Race red.
  panel: {
    background: 0xfbf3e4,
    text: 0x2b2118,
    muted: 0x7a6a58,
    border: 0xe0cfb1,
    accent: 0xd62828,
    radius: 18,
    shadow: { dx: 0, dy: 8, blur: 24, alpha: 0.35 },
  },
  buttons: {
    glass: { colour: 0x161c26, alpha: 0.82 },
    rim: { colour: 0xffffff, alpha: 0.8 },
    icon: 0xffffff,
    iconHeld: 0x2b2118,
    heldFill: { colour: 0xffffff, alpha: 0.92 },
    brake: 0xcd3a30,
    gas: 0x269655,
  },
  startLights: { lit: 0xff2d20, unlit: 0x2a2f38, board: 0x1b1f27, rim: 0x3a404c },
  tableRim: { colour: 0xedc388, width: 0.05 },
  floorTiles: { red: 0xa3262a, cream: 0xd9cdb0 },
  confetti: [0xd62828, 0x269655, 0xf2c230, 0x4aa3df, 0xf08a24, 0xffffff],
  track: { edge: 0.05 },
  // Off the road the top speed stays at 40% (A-002), so the driving of spec 02-02 is unchanged.
  surface: { road: { grip: 1, speed: 1 }, offRoad: { grip: 1, speed: 0.4 } },
  spills: {
    honey: { grip: 1, speed: 0.55, slow: 4 },
    milk: { grip: 0.35, speed: 1 },
    juice: { grip: 0.35, speed: 1 },
    crumbs: { grip: 1, speed: 0.8 },
  },
  props: {
    onGrid: 6,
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
          // A striped straw and an orange slice on the rim, so it reads as juice.
          { shape: "roundRect", x: 0.08, y: -0.17, w: 0.09, h: 0.44, r: 0.04, colour: 0xd62828 },
          { shape: "rect", x: 0.08, y: -0.28, w: 0.09, h: 0.05, colour: 0xf4f7fa },
          { shape: "rect", x: 0.08, y: -0.14, w: 0.09, h: 0.05, colour: 0xf4f7fa },
          { shape: "circle", x: -0.21, y: 0.18, r: 0.12, colour: 0xe8710a },
          { shape: "circle", x: -0.21, y: 0.18, r: 0.095, colour: 0xfff1d0 },
          { shape: "circle", x: -0.21, y: 0.18, r: 0.07, colour: 0xf58a1f },
          { shape: "rect", x: -0.21, y: 0.18, w: 0.14, h: 0.015, colour: 0xfff1d0 },
          { shape: "rect", x: -0.21, y: 0.18, w: 0.015, h: 0.14, colour: 0xfff1d0 },
        ],
      },
    ],
  },
};

/** Every world that ships. */
export const WORLDS = [BREAKFAST];
