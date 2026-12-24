// The Race screen (spec 19-02): one track's drawing, times and options. What the buttons do is in
// src/main.js.
import { MAX_LAPS, MIN_LAPS } from "../game/race-screen.js";
import { formatTime } from "../game/race.js";
import { trackSvg } from "../render/tiles.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** @param {HTMLElement} el @param {string} text */
const write = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};

export function createRaceScreen() {
  const drawing = byId("race-drawing");
  const less = /** @type {HTMLButtonElement} */ (byId("laps-less"));
  const more = /** @type {HTMLButtonElement} */ (byId("laps-more"));
  let drawn = "";
  return {
    /**
     * @param {{ name: string, track: import("../game/track.js").Track,
     *   mode: import("../game/track.js").Mode, laps: number,
     *   best: number | null, world: import("../game/worlds.js").World }} shown
     */
    show({ name, track, mode, laps, best, world }) {
      // Names are data, so they go in as text.
      write(byId("name-value"), name);
      write(byId("race-best"), best === null ? "–" : formatTime(best));
      write(byId("laps-value"), String(laps));
      less.disabled = laps <= MIN_LAPS;
      more.disabled = laps >= MAX_LAPS;
      byId("go").setAttribute(
        "aria-label",
        `Race, ${name}, ${laps} ${laps === 1 ? "lap" : "laps"}`,
      );
      const svg = trackSvg(track, world, mode);
      if (svg !== drawn) drawing.innerHTML = drawn = svg;
    },
    /** @param {import("../game/race-screen.js").RecordLine} line */
    record({ time, holder }) {
      write(byId("race-record"), time);
      write(byId("race-holder"), holder);
    },
  };
}
