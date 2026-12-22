// The settings screen: sliders for Button size, Next tile and the computer cars, switches for On-screen controls and the
// other racers' names, and a
// preview of the four driving buttons so a size can be judged. Buttons react on pointerdown, as the
// game does, and the keyboard can press them too.
import { MAX_OPPONENTS, OPPONENT_LEVELS } from "../game/opponents.js";
import { NEXT_TILE_STEPS, SIZES } from "../storage.js";
import { onTap } from "../input/tap.js";
import { makeTicks, setSlider, tapAnywhere } from "./slider.js";

/** What each size is called beside its slider. @type {Record<(typeof SIZES)[number], string>} */
const SIZE_WORDS = { small: "Small", normal: "Normal", large: "Large", xlarge: "Extra large" };
/** The stops of the Opponents slider: none, up to the most there can be. */
const OPPONENT_COUNTS = Array.from({ length: MAX_OPPONENTS + 1 }, (_, i) => i);
/** @param {number} count */
const countWords = (count) => (count === 0 ? "None" : String(count));
/** @type {Record<(typeof OPPONENT_LEVELS)[number], string>} */
const LEVEL_WORDS = { easy: "Easy", medium: "Medium", hard: "Hard" };
/** The value beside Next tile: "Off", "40%" and, with a true minus sign (U+2212), "−40%". @param {number} percent */
const tintText = (percent) =>
  percent === 0 ? "Off" : `${percent < 0 ? "−" : ""}${Math.abs(percent)}%`;
/** What a screen reader says: which way the slider points. @param {number} percent */
const tintSpoken = (percent) =>
  percent === 0 ? "Off" : `${percent < 0 ? "Dim" : "Tint"} ${Math.abs(percent)}%`;

/**
 * A change applies while a slider is dragged (`onChange`); it is saved when the handle is let go
 * (`onCommit`), so what another tab saved in between is read first and not undone.
 * @typedef {import("../storage.js").Settings} Settings
 * @param {{
 *   settings: Settings,
 *   guarded: () => boolean,
 *   onChange: (patch: Partial<Settings>) => void,
 *   onCommit: (patch: Partial<Settings>) => void,
 *   onBack: () => void,
 * }} options
 * @returns {{ show: (settings: Settings) => void }}
 */
export function createSettingsScreen({ settings, guarded, onChange, onCommit, onBack }) {
  const root = /** @type {HTMLElement} */ (document.getElementById("settings"));
  /** @type {HTMLElement[]} */
  const modes = [...root.querySelectorAll("[data-controls]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  /** @type {HTMLElement[]} */
  const sizes = [...root.querySelectorAll("[data-names]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  const sizeLine = /** @type {HTMLInputElement} */ (document.getElementById("slide-size"));
  const tintLine = /** @type {HTMLInputElement} */ (document.getElementById("slide-tint"));
  const sizeValue = /** @type {HTMLElement} */ (document.getElementById("size-value"));
  const tintValue = /** @type {HTMLElement} */ (document.getElementById("tint-value"));
  const [countLine, levelLine] = ["slide-opponents", "slide-level"].map(
    (id) => /** @type {HTMLInputElement} */ (document.getElementById(id)),
  );
  const [countValue, levelValue] = ["opponents-value", "level-value"].map(
    (id) => /** @type {HTMLElement} */ (document.getElementById(id)),
  );
  let current = settings;
  /** What is saved, so a handle put back where it was writes nothing. */
  let kept = settings;

  makeTicks(/** @type {Element} */ (document.querySelector("#row-size .ticks")), SIZES.length);
  makeTicks(
    /** @type {Element} */ (document.querySelector("#row-tint .ticks")),
    NEXT_TILE_STEPS.length,
  );

  makeTicks(
    /** @type {Element} */ (document.querySelector("#row-opponents .ticks")),
    OPPONENT_COUNTS.length,
  );
  makeTicks(
    /** @type {Element} */ (document.querySelector("#row-level .ticks")),
    OPPONENT_LEVELS.length,
  );

  /** Show every setting: the switch's chosen value and both handles with their words. */
  const mark = () => {
    for (const el of modes) {
      el.setAttribute("aria-pressed", String(el.dataset.controls === current.controls));
    }
    for (const el of sizes) {
      el.setAttribute("aria-pressed", String(el.dataset.names === current.names));
    }
    const sizeWords = SIZE_WORDS[current.size];
    setSlider(sizeLine, SIZES.indexOf(current.size), SIZES.length - 1, sizeWords);
    sizeValue.textContent = sizeWords;
    setSlider(
      tintLine,
      NEXT_TILE_STEPS.indexOf(current.nextTile),
      NEXT_TILE_STEPS.length - 1,
      tintSpoken(current.nextTile),
    );
    tintValue.textContent = tintText(current.nextTile);
    const count = countWords(current.opponents);
    setSlider(countLine, current.opponents, MAX_OPPONENTS, count);
    countValue.textContent = count;
    const level = LEVEL_WORDS[current.level];
    setSlider(levelLine, OPPONENT_LEVELS.indexOf(current.level), OPPONENT_LEVELS.length - 1, level);
    levelValue.textContent = level;
  };

  for (const el of modes) {
    onTap(el, () => {
      const controls = /** @type {Settings["controls"]} */ (el.dataset.controls);
      if (controls === current.controls) return;
      current = { ...current, controls };
      kept = { ...kept, controls };
      mark();
      onChange({ controls });
      onCommit({ controls });
    });
  }

  for (const el of sizes) {
    onTap(el, () => {
      const names = /** @type {Settings["names"]} */ (el.dataset.names);
      if (names === current.names) return;
      current = { ...current, names };
      kept = { ...kept, names };
      mark();
      onChange({ names });
      onCommit({ names });
    });
  }

  /**
   * A slider: its position is an index into a shared list of values. While the 300 ms tap guard is
   * up a touch does nothing, and a native handle that moved anyway is put back.
   * @template {"size" | "nextTile" | "opponents" | "level"} K
   * @param {HTMLInputElement} line
   * @param {K} key
   * @param {readonly Settings[K][]} values
   */
  const slider = (line, key, values) => {
    tapAnywhere(line);
    line.addEventListener("input", () => {
      const value = values[Number(line.value)];
      if (guarded() || value === undefined) return mark();
      if (value === current[key]) return;
      current = { ...current, [key]: value };
      mark();
      onChange({ [key]: value });
    });
    line.addEventListener("change", () => {
      if (guarded() || current[key] === kept[key]) return mark();
      kept = { ...kept, [key]: current[key] };
      onCommit({ [key]: current[key] });
    });
  };
  slider(sizeLine, "size", SIZES);
  slider(tintLine, "nextTile", NEXT_TILE_STEPS);
  slider(countLine, "opponents", OPPONENT_COUNTS);
  slider(levelLine, "level", OPPONENT_LEVELS);

  onTap(/** @type {HTMLElement} */ (document.getElementById("settings-back")), onBack);

  // The preview buttons light up under a finger and do nothing else.
  for (const button of root.querySelectorAll(".pad button")) {
    button.addEventListener("pointerdown", () => button.classList.add("held"));
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
      button.addEventListener(type, () => button.classList.remove("held"));
    }
  }

  mark();
  return {
    /** @param {Settings} now */
    show(now) {
      current = now;
      kept = now;
      mark();
    },
  };
}
