// Wires the race to the browser: the screens, the fixed clock, the controls, pausing and saving.
import { TOY_CAR } from "./game/cars.js";
import { STEP, startPose } from "./game/drive.js";
import { createRace, formatTime, hud } from "./game/race.js";
import { TRACKS } from "./game/tracks.js";
import { readControls } from "./input/controls.js";
import { createScene } from "./render/scene.js";
import { bestKey, createBests } from "./storage.js";

const params = new URLSearchParams(location.search);
/** @param {string} selector */
const $ = (selector) => /** @type {HTMLElement} */ (document.querySelector(selector));
const host = $("#app");
const notice = $("#notice");
const lapChoice = $("#laps");
const shown = { timer: $("#timer"), lap: $("#lap"), banner: $("#banner") };

const controls = readControls(document);
const scene = await createScene(host, TOY_CAR);
const bests = createBests(() => localStorage);

/** The game reacts on pointerdown, not when the finger lifts. @param {Element} el @param {() => void} fn */
const onTap = (el, fn) => el.addEventListener("pointerdown", fn);

// The menu: a track, and laps for a lap track.
const choice = { track: TRACKS[0], laps: 3 };
const trackButtons = TRACKS.map((t) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = t.name;
  onTap(button, () => {
    choice.track = t;
    showChoice();
  });
  $("#tracks").append(button);
  return button;
});
const lapButtons = [...lapChoice.querySelectorAll("button")];
for (const button of lapButtons) {
  onTap(button, () => {
    choice.laps = Number(button.dataset.laps);
    showChoice();
  });
}
const showChoice = () => {
  trackButtons.forEach((b, i) =>
    b.setAttribute("aria-pressed", String(TRACKS[i] === choice.track)),
  );
  lapButtons.forEach((b) =>
    b.setAttribute("aria-pressed", String(Number(b.dataset.laps) === choice.laps)),
  );
  lapChoice.hidden = choice.track.mode !== "laps";
  scene.setTrack(choice.track.track);
  pose = startPose(choice.track.track, choice.track.mode);
};

/** @type {ReturnType<typeof createRace> | null} */
let race = null;
/** Where the car is drawn on the menu, before a race. */
let pose = startPose(choice.track.track, choice.track.mode);
let paused = false;
/** @param {"menu" | "race" | "finish"} name */
const screen = (name) => {
  document.body.dataset.screen = name;
};
/** @param {boolean} on */
const setPaused = (on) => {
  paused = on;
  document.body.toggleAttribute("data-paused", on);
};

const start = () => {
  const { track, mode } = choice.track;
  race = createRace({ track, mode, laps: choice.laps, car: TOY_CAR });
  setPaused(false);
  screen("race");
};
const toMenu = () => {
  race = null;
  setPaused(false);
  showChoice();
  screen("menu");
};
/** @param {NonNullable<typeof race>} done */
const finish = (done) => {
  const { time, lapTimes, mode, laps } = done.state;
  const { best, isNew } = bests.finish(bestKey(choice.track.id, mode, laps), time);
  $("#finish-time").textContent = formatTime(time);
  const lap = $("#finish-lap");
  lap.hidden = mode !== "laps";
  $("#finish-lap dd").textContent = formatTime(Math.min(...lapTimes));
  const bestRow = $("#finish-best");
  bestRow.hidden = best === null;
  $("#finish-best dd").textContent = best === null ? "" : formatTime(best);
  $("#new-best").hidden = !isNew;
  screen("finish");
};

onTap($("#go"), start);
onTap($("#again"), start);
onTap($("#restart"), start);
onTap($("#pause"), () => setPaused(true));
onTap($("#resume"), () => setPaused(false));
for (const el of document.querySelectorAll("[data-to-menu]")) onTap(el, toMenu);

// Landscape only. Turning to portrait or hiding the tab pauses a race; it waits on the pause menu.
const portrait = () => innerHeight > innerWidth;
const pauseRace = () => {
  if (document.body.dataset.screen === "race") setPaused(true);
};
const check = () => {
  notice.hidden = !portrait();
  if (portrait()) pauseRace();
};
addEventListener("resize", check);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseRace();
});
showChoice();
check();

/** @param {HTMLElement} el @param {string} text */
const write = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

let last = 0;
let owed = 0;
let frames = 0;
/** @param {number} now */
const frame = (now) => {
  const running = race && document.body.dataset.screen === "race" && !paused && !portrait();
  // Nothing is owed for time spent paused, nor on the first frame after it.
  owed += last && running ? Math.min((now - last) / 1000, 0.1) : 0;
  last = running ? now : 0;
  if (race) {
    for (; owed >= STEP && race.state.phase !== "finished"; owed -= STEP) race.step(controls);
    if (race.state.phase === "finished" && document.body.dataset.screen === "race") {
      owed = 0;
      finish(race);
    }
    const text = hud(race.state);
    write(shown.timer, text.time);
    write(shown.lap, text.lap);
    write(shown.banner, text.message);
  }
  scene.render(race ? race.state.car : pose);
  frames += 1;
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);

// What the browser tests look at. Only with ?test in the address.
if (params.has("test")) {
  Object.assign(window, {
    __game: {
      state: () => (race ? structuredClone(race.state.car) : null),
      race: () => race,
      screen: () => document.body.dataset.screen,
      frames: () => frames,
      paused: () => paused,
    },
  });
}
