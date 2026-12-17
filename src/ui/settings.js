// The settings screen: sliders for Button size and Next tile, a switch for On-screen controls, and a
// preview of the four driving buttons so a size can be judged. Buttons react on pointerdown, as the
// game does, and the keyboard can press them too.
import { NEXT_TILE_STEPS, SIZES } from "../storage.js?v=06c0ce3";
import { onTap } from "../input/tap.js?v=06c0ce3";
import { makeTicks, setSlider, tapAnywhere } from "./slider.js?v=06c0ce3";

/** What each size is called beside its slider. @type {Record<(typeof SIZES)[number], string>} */
const SIZE_WORDS = { small: "Small", normal: "Normal", large: "Large", xlarge: "Extra large" };
/** The value beside Next tile: "Off", "40%" and, with a true minus sign (U+2212), "−40%". @param {number} percent */
const tintText = (percent) =>
  percent === 0 ? "Off" : `${percent < 0 ? "−" : ""}${Math.abs(percent)}%`;
/** What a screen reader says: which way the slider points. @param {number} percent */
const tintSpoken = (percent) =>
  percent === 0 ? "Off" : `${percent < 0 ? "Dim" : "Tint"} ${Math.abs(percent)}%`;

/**
 * A change applies while a slider is dragged (`onChange`); it is saved when the handle is let go
 * (`onCommit`), so what another tab saved in between is read first and not undone.
 * @typedef {import("../storage.js?v=06c0ce3").Settings} Settings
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
  const sizeLine = /** @type {HTMLInputElement} */ (document.getElementById("slide-size"));
  const tintLine = /** @type {HTMLInputElement} */ (document.getElementById("slide-tint"));
  const sizeValue = /** @type {HTMLElement} */ (document.getElementById("size-value"));
  const tintValue = /** @type {HTMLElement} */ (document.getElementById("tint-value"));
  let current = settings;
  /** What is saved, so a handle put back where it was writes nothing. */
  let kept = settings;

  makeTicks(/** @type {Element} */ (document.querySelector("#row-size .ticks")), SIZES.length);
  makeTicks(
    /** @type {Element} */ (document.querySelector("#row-tint .ticks")),
    NEXT_TILE_STEPS.length,
  );

  /** Show every setting: the switch's chosen value and both handles with their words. */
  const mark = () => {
    for (const el of modes) {
      el.setAttribute("aria-pressed", String(el.dataset.controls === current.controls));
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

  /**
   * A slider: its position is an index into a shared list of values. While the 300 ms tap guard is
   * up a touch does nothing, and a native handle that moved anyway is put back.
   * @template {"size" | "nextTile"} K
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

  // While Button size is dragged the room kept for the preview stays as it was, so the sliders do
  // not move under the finger as the preview grows; it follows once the handle is let go.
  const hold = () => {
    root.style.paddingBottom = getComputedStyle(root).paddingBottom;
  };
  const free = () => root.style.removeProperty("padding-bottom");
  // Before the tap-anywhere handler, which can move the handle on the same touch.
  sizeLine.addEventListener("pointerdown", hold, true);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    sizeLine.addEventListener(type, free);
  }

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
      free();
      mark();
    },
  };
}
