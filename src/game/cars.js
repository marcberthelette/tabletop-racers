// Cars are data, handling and shape, so a later car only adds an entry here. Distances are in tiles, time in seconds.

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
 * @property {import("./worlds.js").Part[]} parts its shape seen from above, nose up, in tiles
 */

/**
 * A lamp on its dark rim, which keeps it apart from any body colour.
 * @param {number} x @param {number} y @param {number} colour
 * @returns {import("./worlds.js").Part[]}
 */
function lamp(x, y, colour) {
  const at = { shape: /** @type {const} */ ("roundRect"), x, y, lamp: true };
  return [
    { ...at, w: 0.062, h: 0.047, r: 0.016, colour: 0x111111 },
    { ...at, w: 0.05, h: 0.035, r: 0.01, colour },
  ];
}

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
 * Where a car's lamps are, at the nose or the tail: none for a car without lamps.
 * @param {import("./worlds.js").Part[]} parts @param {"front" | "rear"} end
 */
export const lampsAt = (parts, end) =>
  parts
    // Each lamp lies on a wider rim, which is near black.
    .filter((p) => "lamp" in p && p.colour !== 0x111111)
    .filter((p) => (end === "front" ? p.y < 0 : p.y > 0));

/**
 * A soft glow round each rear lamp, and the lamp again in its lit colour.
 * @param {import("./worlds.js").Part[]} parts the car's
 * @param {number} glow @param {number} lit @param {number} [strength] of the glow
 * @returns {import("./worlds.js").Part[]}
 */
function litRear(parts, glow, lit, strength = 1) {
  const rear = lampsAt(parts, "rear");
  return [
    ...rear.flatMap(({ x, y }) =>
      GLOW.map(([r, alpha]) => ({
        shape: /** @type {const} */ ("circle"),
        x,
        y,
        r,
        colour: glow,
        alpha: alpha * strength,
      })),
    ),
    ...rear.map((p) => ({ ...p, colour: lit })),
  ];
}

/**
 * What is drawn over a car while it brakes (spec 29-02): the rear lamps lit brighter red.
 * @param {import("./worlds.js").Part[]} parts the car's
 */
export const brakeParts = (parts) => litRear(parts, 0xff1f1f, BRAKE_LIT);

/**
 * What is drawn over a car while it backs up: the rear lamps lit white.
 * @param {import("./worlds.js").Part[]} parts the car's
 */
export const reverseParts = (parts) => litRear(parts, 0xffffff, REVERSE_LIT, REVERSE_GLOW);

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
  parts: [
    { shape: "roundRect", x: -0.09, y: -0.1, w: 0.05, h: 0.07, r: 0.015, colour: 0x111111 },
    { shape: "roundRect", x: 0.09, y: -0.1, w: 0.05, h: 0.07, r: 0.015, colour: 0x111111 },
    { shape: "roundRect", x: -0.09, y: 0.1, w: 0.05, h: 0.07, r: 0.015, colour: 0x111111 },
    { shape: "roundRect", x: 0.09, y: 0.1, w: 0.05, h: 0.07, r: 0.015, colour: 0x111111 },
    { shape: "roundRect", x: 0, y: 0, w: 0.18, h: 0.32, r: 0.05, colour: 0xe63946 },
    { shape: "rect", x: 0, y: 0, w: 0.04, h: 0.3, colour: 0xffffff },
    { shape: "roundRect", x: 0, y: -0.06, w: 0.14, h: 0.06, r: 0.015, colour: 0x1d3557 },
    { shape: "roundRect", x: 0, y: 0.09, w: 0.14, h: 0.04, r: 0.015, colour: 0x1d3557 },
    // Lights (spec 24-01), last so they draw on top: white at the nose, red at the tail.
    ...lamp(-0.05, -0.132, 0xffffff),
    ...lamp(0.05, -0.132, 0xffffff),
    ...lamp(-0.05, 0.132, 0xff1f1f),
    ...lamp(0.05, 0.132, 0xff1f1f),
  ],
};

/** The words of a look: a body colour, the colour of the pattern, and the pattern (spec 13-01). */
export const PRIMARIES = /** @type {const} */ (["red", "green", "blue", "violet"]);
export const SECONDARIES = /** @type {const} */ (["black", "white", "yellow"]);
export const PATTERNS = /** @type {const} */ (["none", "single", "double", "cross"]);
/** @typedef {{ primary: (typeof PRIMARIES)[number], secondary: (typeof SECONDARIES)[number], pattern: (typeof PATTERNS)[number] }} Look */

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

/**
 * Today's car: red, white, single.
 * @type {Look}
 */
export const DEFAULT_LOOK = { primary: "red", secondary: "white", pattern: "single" };

/**
 * A look that is exactly three known words, or null: for what comes from outside (the server's
 * answer, a call to the server). Only the known words match, whatever else the value holds.
 * @param {unknown} value
 * @returns {Look | null}
 */
export function strictLook(value) {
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

/** The pattern's parts on the body, nose up, in tiles, for one colour. @param {Look["pattern"]} pattern @param {number} colour @returns {import("./worlds.js").Part[]} */
function patternParts(pattern, colour) {
  const stripe = (/** @type {number} */ x, /** @type {number} */ w) =>
    /** @type {import("./worlds.js").Part} */ ({ shape: "rect", x, y: 0, w, h: 0.3, colour });
  if (pattern === "single") return [stripe(0, 0.04)];
  if (pattern === "double") return [stripe(-0.04, 0.03), stripe(0.04, 0.03)];
  if (pattern === "cross")
    return [stripe(0, 0.04), { shape: "rect", x: 0, y: 0.02, w: 0.16, h: 0.03, colour }];
  return [];
}

/**
 * The toy car in a look: the body and the pattern change, every other part and number is the toy car's, so
 * the look is drawing only. Pure; the toy car itself is not changed.
 * @param {Look} [look]
 * @returns {Car}
 */
export function makeCar(look = DEFAULT_LOOK) {
  const [wheels, body, windscreens] = [
    TOY_CAR.parts.slice(0, 4),
    TOY_CAR.parts[4],
    TOY_CAR.parts.slice(6),
  ];
  return {
    ...TOY_CAR,
    parts: [
      ...wheels,
      { ...body, colour: SHADES[look.primary] },
      ...patternParts(look.pattern, SHADES[look.secondary]),
      ...windscreens,
    ],
  };
}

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
