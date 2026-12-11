// Wires the game to the browser: the clock, the screen and the touch input.
import { createGame } from "./game/game.js";
import { fit, toScreen } from "./game/layout.js";
import { trackPointer } from "./input/touch.js";
import { createScene } from "./render/scene.js";

const STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const host = /** @type {HTMLElement} */ (document.getElementById("app"));

const game = createGame(Number(params.get("seed") ?? Date.now()));
const scene = await createScene(host);
const input = trackPointer(host);

const resize = () => scene.resize(host.clientWidth, host.clientHeight);
new ResizeObserver(resize).observe(host);
resize();

let last = 0;
let owed = 0;
/** @param {number} now */
const frame = (now) => {
  // The first frame, and the first after the tab was hidden, has nothing to catch up on.
  owed += last ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  for (; owed >= STEP; owed -= STEP) game.step({ pointer: input.current() }, STEP);
  scene.render(game.state);
  requestAnimationFrame(frame);
};
document.addEventListener("visibilitychange", () => {
  last = 0;
});
requestAnimationFrame(frame);

// What the browser tests look at. Only with ?test in the address.
if (params.has("test")) {
  Object.assign(window, {
    __game: {
      state: () => structuredClone(game.state),
      toScreen: (/** @type {number} */ x, /** @type {number} */ y) =>
        toScreen(fit(host.clientWidth, host.clientHeight), x, y),
    },
  });
}
