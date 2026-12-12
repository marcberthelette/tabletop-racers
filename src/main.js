// Wires the drive to the browser: the fixed clock, the screen, the controls and pausing.
import { TOY_CAR } from "./game/cars.js";
import { STEP, createDrive, startPose } from "./game/drive.js";
import { SHORT_LOOP } from "./game/tracks.js";
import { readControls } from "./input/controls.js";
import { createScene } from "./render/scene.js";

const params = new URLSearchParams(location.search);
const host = /** @type {HTMLElement} */ (document.getElementById("app"));
const notice = /** @type {HTMLElement} */ (document.getElementById("notice"));

const track = SHORT_LOOP;
const drive = createDrive({ track, car: TOY_CAR, start: startPose(track, "laps") });
const controls = readControls(document);
const scene = await createScene(host, track, TOY_CAR);

// Landscape only. Turning to portrait or hiding the tab pauses; coming back waits for a tap.
let paused = false;
const portrait = () => innerHeight > innerWidth;
/** @param {string} text */
const show = (text) => {
  notice.textContent = text;
  notice.hidden = false;
};
const check = () => {
  if (portrait()) {
    paused = true;
    show("Turn your phone");
  } else if (paused) {
    show("Tap to go on");
  }
};
addEventListener("resize", check);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) paused = true;
  check();
});
notice.addEventListener("pointerdown", () => {
  if (portrait()) return;
  paused = false;
  notice.hidden = true;
});
check();

let last = 0;
let owed = 0;
let frames = 0;
/** @param {number} now */
const frame = (now) => {
  // Nothing is owed for time spent paused, nor on the first frame after it.
  owed += last && !paused ? Math.min((now - last) / 1000, 0.1) : 0;
  last = now;
  for (; owed >= STEP; owed -= STEP) drive.step(controls);
  scene.render(drive.state);
  frames += 1;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// What the browser tests look at. Only with ?test in the address.
if (params.has("test")) {
  Object.assign(window, {
    __game: {
      state: () => structuredClone(drive.state),
      frames: () => frames,
      paused: () => paused,
    },
  });
}
