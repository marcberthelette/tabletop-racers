// Cars are data, so a later car only adds an entry here. Distances are in tiles, time in seconds.

/**
 * @typedef {object} Car
 * @property {number} topSpeed tiles per second on the road
 * @property {number} acceleration tiles per second per second with gas held
 * @property {number} braking slowing down with brake held while moving forward
 * @property {number} coasting slowing down with nothing held
 * @property {number} turnRate radians per second at full steering speed
 * @property {number} grip how fast a sideways slide dies away, per second
 * @property {number} length from nose to tail, in tiles
 * @property {number} width side to side, in tiles
 */

/** @type {Car} */
export const TOY_CAR = {
  topSpeed: 3,
  acceleration: 3,
  braking: 6,
  coasting: 1.5,
  turnRate: 3,
  grip: 8,
  length: 0.32,
  width: 0.18,
};
