// Worlds are data, so a later world only adds an entry here. Distances are in tiles; colours are
// read only by src/render. What a world looks like is in its art folder; props are flat decoration,
// drawn beneath the car.

/**
 * A shape, centred on (x, y) in tiles from the middle of what it belongs to.
 * @typedef {{ shape: "circle", x: number, y: number, r: number, colour: number, alpha?: number }
 *   | { shape: "ellipse" | "rect" | "roundRect", x: number, y: number, w: number, h: number,
 *       r?: number, colour: number, alpha?: number, lamp?: boolean }} Part
 * lamp: part of a car's lights, which the leaderboard ghost leaves out
 * @typedef {{ kind: string, radius: number }} PropKind drawn from `prop-<kind>.svg`; radius: how
 *   far it reaches
 * @typedef {{ grip: number, speed: number, slow?: number }} Surface shares of the car's grip and top
 *   speed. slow: how fast a car too fast for it loses speed, in tiles per second per second; as hard
 *   as its brake when left out
 * @typedef {"honey" | "milk" | "juice" | "crumbs"} SurfaceItem an item that is a surface
 * @typedef {object} World
 * @property {string} id
 * @property {string} name
 * @property {string} art its art folder, under `src/assets/worlds/`
 * @property {{ table: number, rim: number, edge: number, shadow: number, floor: number }} colours
 *   table and rim: the flat table of the pictures and the builder, and its border; edge: an open
 *   table's course dots; shadow: the menu card's; floor: under the floor art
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
 * @property {number[]} [confetti] the colours of the finish confetti (spec 07-09); a world with
 *   none gets white pieces
 * @property {{ edge: number }} track the width of the road's raised edges, in tiles
 * @property {{ next: number, other: number, finish: number }} [gate] the colours of the
 *   checkpoint gates (spec 36-06); a world with none uses the breakfast ones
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
    rim: 0x8a5a30,
    edge: 0xe9edf2,
    shadow: 0x000000,
    floor: 0xd9cdb0,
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
  confetti: [0xd62828, 0x269655, 0xf2c230, 0x4aa3df, 0xf08a24, 0xffffff],
  track: { edge: 0.05 },
  // The next gate, every other one, and the finish banner while it is not next (spec 36-06).
  gate: { next: 0xffb224, other: 0x4aa3df, finish: 0xffffff },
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
      { kind: "crumbs", radius: 0.3 },
      { kind: "spoon", radius: 0.45 },
      { kind: "juice", radius: 0.4 },
    ],
  },
};

/** Every world that ships. */
export const WORLDS = [BREAKFAST];

/** The track themes, today's kitchen first (spec 37-03). An ID is its art folder's name. */
export const THEMES = Object.freeze([
  { id: "classic", name: "Classic" },
  { id: "cartoon", name: "Cartoon kitchen" },
  { id: "clay", name: "Modelling clay kitchen" },
  { id: "comic", name: "Comic book kitchen" },
  { id: "cyberpunk", name: "Cyberpunk kitchen" },
  { id: "pixel", name: "Pixel kitchen" },
  { id: "realistic", name: "Realistic kitchen" },
  { id: "retro", name: "Seventies kitchen" },
  { id: "sketch", name: "Pencil sketch kitchen" },
  { id: "watercolour", name: "Watercolour kitchen" },
  { id: "wood", name: "Wooden toy kitchen" },
]);

/**
 * What each theme colours: the flat table and its border, the open table's course dots (dark where
 * the table is light) and what is under the floor art.
 * @type {Record<string, { table: number, rim: number, edge: number, floor: number }>}
 */
const THEME_COLOURS = {
  cartoon: { table: 0xffc36b, rim: 0xffe29a, edge: 0x4b4f66, floor: 0xfff0b8 },
  clay: { table: 0xf0a868, rim: 0xffd08a, edge: 0x57506a, floor: 0xffe6b0 },
  comic: { table: 0xffd24a, rim: 0xfff06a, edge: 0x2c2f55, floor: 0xfff6c8 },
  cyberpunk: { table: 0x1a1430, rim: 0xb9c6ff, edge: 0x38f0ff, floor: 0xff3fd0 },
  pixel: { table: 0xc98f52, rim: 0xf0c080, edge: 0xe8ecf4, floor: 0xffe0a3 },
  realistic: { table: 0xb07a48, rim: 0xd9b084, edge: 0xcfd3d6, floor: 0xe8dcc0 },
  retro: { table: 0xe6c47e, rim: 0xf2d9a0, edge: 0x4a2c1c, floor: 0xf0b544 },
  sketch: { table: 0xf1ead8, rim: 0xf6f0de, edge: 0x5d5b66, floor: 0xf6f0de },
  watercolour: { table: 0xf7efe2, rim: 0xf6dfbd, edge: 0x55678a, floor: 0xfbeede },
  wood: { table: 0xe9c995, rim: 0xf0d3a0, edge: 0x6b4322, floor: 0xf3dcae },
};

/**
 * The world of a theme: the breakfast table drawn from the theme's files, in its colours. Nothing
 * about driving changes. Classic, and an unknown ID, give the breakfast table itself.
 * @param {string | undefined} id
 * @returns {World}
 */
export function themedWorld(id) {
  const colours = Object.hasOwn(THEME_COLOURS, id ?? "") ? THEME_COLOURS[String(id)] : null;
  return colours
    ? { ...BREAKFAST, art: String(id), colours: { ...BREAKFAST.colours, ...colours } }
    : BREAKFAST;
}
