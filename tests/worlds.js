// A second world and car, made only of data, to prove a new one needs no code. Test-only: they
// never ship, and the browser tests inject them through `window.__game` under `?test`.
import { TOY_CAR } from "../src/game/cars.js";
import { BREAKFAST } from "../src/game/worlds.js";

/** @type {import("../src/game/worlds.js").World} */
export const TEST_WORLD = {
  ...BREAKFAST,
  id: "test",
  name: "Test world",
  colours: { ...BREAKFAST.colours, table: 0x1b3a5c, grain: 0x234a72, rim: 0x0f2238 },
  surface: { road: { grip: 0.5, speed: 1 }, offRoad: { grip: 0.25, speed: 0.2 } },
  props: { ...BREAKFAST.props, onGrid: 2, offGrid: 1 },
};

/** @type {import("../src/game/cars.js").Car} */
export const TEST_CAR = { ...TOY_CAR, topSpeed: 1.5 };
