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
  panel: {
    background: 0xe4eefb,
    text: 0x10243d,
    muted: 0x4a5d75,
    border: 0xa9c0de,
    accent: 0x1d5fb4,
    radius: 6,
    shadow: { dx: 2, dy: 4, blur: 10, alpha: 0.5 },
  },
  surface: { road: { grip: 0.5, speed: 1 }, offRoad: { grip: 0.25, speed: 0.2 } },
  props: { ...BREAKFAST.props, onGrid: 2 },
};

/** @type {import("../src/game/cars.js").Car} */
export const TEST_CAR = { ...TOY_CAR, topSpeed: 1.5 };
