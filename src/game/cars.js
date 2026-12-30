// Cars are data, handling and the art they are drawn from, so a later car only adds an entry here. Distances are in tiles, time in seconds.

/**
 * @typedef {object} Car
 * @property {number} topSpeed tiles per second on the road
 * @property {number} acceleration tiles per second per second with gas held
 * @property {number} braking slowing down with brake held while moving forward
 * @property {number} coasting slowing down with nothing held
 * @property {number} turnRate radians per second at full steering speed
 * @property {number} grip how fast a sideways slide dies away, per second
 * @property {number} driftGrip the share of grip left in a drift: a hard turn held at speed
 * @property {number} driftTurn how much faster it turns in a drift, as a multiple of turnRate
 * @property {number} driftDrag speed lost in a drift, in tiles per second per second at a 90 degree
 *   slide: sliding tyres scrub speed, so a drift is never a shortcut
 * @property {number} boostAfter steps of sliding in a row that earn a boost when the slide ends
 * @property {number} boostSteps how long a boost lasts, in steps; 0 turns it off
 * @property {number} boostSpeed top speed while boosted, as a multiple of normal, on and off road
 * @property {number} length from nose to tail, in tiles
 * @property {number} width side to side, in tiles
 * @property {string} art its art folder, under `src/assets/cars/`
 * @property {Look} look its colours and pattern
 * @property {Lamps} lamps
 */

/** @typedef {{ front: number[][], rear: number[][], w: number, h: number, r: number }} Lamps
 *   the lamps' middles in tiles from the car's, nose up, and their size */

/** The glow round a lit rear lamp, widest first: radius and strength. */
const GLOW = [
  [0.095, 0.22],
  [0.064, 0.32],
  [0.04, 0.45],
];
/** A lit brake lamp, brighter than the unlit red. */
const BRAKE_LIT = 0xff6a4d;
/** A lit reversing lamp, a soft white, and how strong its glow is next to a brake lamp's. */
const REVERSE_LIT = 0xd8d8d8;
const REVERSE_GLOW = 0.5;

/**
 * A soft glow round each rear lamp, and the lamp again in its lit colour.
 * @param {Lamps} lamps the car's
 * @param {number} glow @param {number} lit @param {number} [strength] of the glow
 * @returns {import("./worlds.js").Part[]}
 */
function litRear({ rear, w, h, r }, glow, lit, strength = 1) {
  return [
    ...rear.flatMap(([x, y]) =>
      GLOW.map(([radius, alpha]) => ({
        shape: /** @type {const} */ ("circle"),
        x,
        y,
        r: radius,
        colour: glow,
        alpha: alpha * strength,
      })),
    ),
    ...rear.map(([x, y]) => ({
      shape: /** @type {const} */ ("roundRect"),
      x,
      y,
      w,
      h,
      r,
      colour: lit,
    })),
  ];
}

/**
 * What is drawn over a car while it brakes (spec 29-02): the rear lamps lit brighter red.
 * @param {Lamps} lamps the car's
 */
export const brakeParts = (lamps) => litRear(lamps, 0xff1f1f, BRAKE_LIT);

/**
 * What is drawn over a car while it backs up: the rear lamps lit white.
 * @param {Lamps} lamps the car's
 */
export const reverseParts = (lamps) => litRear(lamps, 0xffffff, REVERSE_LIT, REVERSE_GLOW);

/**
 * Today's car: red, white, single.
 * @type {Look}
 */
export const DEFAULT_LOOK = { primary: "red", secondary: "white", pattern: "single" };

/** @type {Car} */
export const TOY_CAR = {
  topSpeed: 3,
  acceleration: 3,
  braking: 6,
  coasting: 1.5,
  turnRate: 3,
  grip: 8,
  driftGrip: 0.25,
  driftTurn: 1,
  driftDrag: 2,
  boostAfter: 36,
  boostSteps: 60,
  boostSpeed: 1.25,
  length: 0.32,
  width: 0.18,
  art: "toy",
  look: DEFAULT_LOOK,
  // Where the lamps are painted in the art's `top.svg`; the glow and the beams come from here.
  lamps: {
    front: [
      [-0.05, -0.132],
      [0.05, -0.132],
    ],
    rear: [
      [-0.05, 0.132],
      [0.05, 0.132],
    ],
    w: 0.05,
    h: 0.035,
    r: 0.01,
  },
};

/** The words of a look: a body colour, the colour of the pattern, and the pattern (spec 13-01). */
export const PRIMARIES = /** @type {const} */ (["red", "green", "blue", "violet"]);
export const SECONDARIES = /** @type {const} */ (["black", "white", "yellow"]);
export const PATTERNS = /** @type {const} */ (["none", "single", "double", "cross"]);

/** The car themes, today's car first. An ID is its art folder's name under `src/assets/cars/`. */
export const STYLES = Object.freeze([
  { id: "classic", name: "Classic" },
  { id: "army", name: "Army" },
  { id: "blueprint", name: "Blueprint" },
  { id: "brick", name: "Building bricks" },
  { id: "candy", name: "Candy" },
  { id: "cartoon", name: "Cartoon" },
  { id: "clay", name: "Modelling clay" },
  { id: "comic", name: "Comic book" },
  { id: "cyberpunk", name: "Cyberpunk" },
  { id: "galaxy", name: "Galaxy" },
  { id: "lowpoly", name: "Low poly" },
  { id: "luxury", name: "Gold trim" },
  { id: "pixel", name: "Pixel art" },
  { id: "realistic", name: "Realistic" },
  { id: "retro", name: "Seventies" },
  { id: "sketch", name: "Hand drawn" },
  { id: "steampunk", name: "Steampunk" },
  { id: "synthwave", name: "Sunset eighties" },
  { id: "wasteland", name: "Wasteland" },
  { id: "watercolour", name: "Watercolour" },
  { id: "wood", name: "Wooden toy" },
]);
/** Today's car. A look with no `style` is this one. */
export const CLASSIC = "classic";
/** Is this a theme other than today's car? @param {string | undefined} style */
export const isThemed = (style) => style !== undefined && style !== CLASSIC;

/** @typedef {{ primary: (typeof PRIMARIES)[number], secondary: (typeof SECONDARIES)[number], pattern: (typeof PATTERNS)[number], style?: string }} Look */

/** Looks are stored as words, so a shade can be retuned without moving saved looks. */
export const SHADES = {
  red: 0xe63946,
  green: 0x2a9d44,
  blue: 0x2f7de1,
  violet: 0x7b3fc4,
  black: 0x1a1a1a,
  white: 0xffffff,
  yellow: 0xffd60a,
};

/** The three words of a look, or null. Only the known words match. @param {unknown} value */
function readWords(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { primary, secondary, pattern } = /** @type {Record<string, unknown>} */ (value);
  const found = {
    primary: PRIMARIES.find((w) => w === primary),
    secondary: SECONDARIES.find((w) => w === secondary),
    pattern: PATTERNS.find((w) => w === pattern),
  };
  return found.primary && found.secondary && found.pattern
    ? { primary: found.primary, secondary: found.secondary, pattern: found.pattern }
    : null;
}

/** A known theme's ID, or undefined. @param {unknown} value */
export const readStyle = (value) => STYLES.find((s) => s.id === value)?.id;

/**
 * A look as it is kept or sent by others: three known words, and the theme when it is a known one;
 * an unknown theme is dropped and the colours kept. Null without the three words.
 * @param {unknown} value
 * @returns {Look | null}
 */
export function keptLook(value) {
  const words = readWords(value);
  const style = readStyle(/** @type {{ style?: unknown }} */ (value)?.style);
  return words && style ? { ...words, style } : words;
}

/**
 * The same, for a call that sets a look: a theme it names must be a known one, else null.
 * @param {unknown} value
 * @returns {Look | null}
 */
export function strictLook(value) {
  const look = keptLook(value);
  const named = /** @type {{ style?: unknown }} */ (value)?.style;
  return look && (named === undefined || look.style !== undefined) ? look : null;
}

/**
 * The files of a car in a look, in drawing order, each with the colour its white takes; a file with
 * none keeps its own colours.
 * @param {Look} look
 * @returns {{ file: string, colour?: number }[]}
 */
export function carLayers({ primary, secondary, pattern, style }) {
  // A theme draws one design, its livery, for every pattern (spec 37-02).
  const design = isThemed(style) ? "livery" : `pattern-${pattern}`;
  return [
    { file: "wheels" },
    { file: "body", colour: SHADES[primary] },
    ...(pattern === "none" ? [] : [{ file: design, colour: SHADES[secondary] }]),
    { file: "top" },
  ];
}

/**
 * The toy car in a look: its theme picks the art folder, and nothing else changes, so it is drawing
 * only. Pure; the toy car itself is not changed.
 * @param {Look} [look]
 * @returns {Car}
 */
export const makeCar = (look = DEFAULT_LOOK) => ({
  ...TOY_CAR,
  art: isThemed(look.style) ? /** @type {string} */ (look.style) : TOY_CAR.art,
  look: { ...look },
});

/**
 * The computer's cars (spec 16-02): the toy car in three other body colours, in start-slot order.
 * Yellow is not a body colour a look accepts, so this is not a look anyone can pick.
 */
export const OPPONENT_CARS = ["blue", "yellow", "green"].map((shade) =>
  makeCar({ ...DEFAULT_LOOK, primary: /** @type {Look["primary"]} */ (shade) }),
);

/** The toy car's red, darkened until white text on it reads at 4.5 to 1: the colour of the Race buttons. */
export const RACE_BUTTON = 0xd62828;

/** Every car that ships. */
export const CARS = [TOY_CAR];
