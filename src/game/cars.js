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
 * @property {number} length from nose to tail, in tiles
 * @property {number} width side to side, in tiles
 * @property {import("./worlds.js?v=37dba83").Part[]} parts its shape seen from above, nose up, in tiles
 */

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
  ],
};

/** The toy car's red, darkened until white text on it reads at 4.5 to 1: the colour of the Race buttons. */
export const RACE_BUTTON = 0xd62828;

/** Every car that ships. */
export const CARS = [TOY_CAR];
