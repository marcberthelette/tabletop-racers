// The settings screen: rows of choices, and a preview of the four driving buttons so a size can be
// judged. Buttons react on pointerdown, as the game does, and the keyboard can press them too.
import { onTap } from "../input/tap.js?v=33b95e5";

/**
 * @typedef {import("../storage.js?v=33b95e5").Settings} Settings
 * @param {{ settings: Settings, onChange: (patch: Partial<Settings>) => void, onBack: () => void }} options
 * @returns {{ show: (settings: Settings) => void }}
 */
export function createSettingsScreen({ settings, onChange, onBack }) {
  const root = /** @type {HTMLElement} */ (document.getElementById("settings"));
  /** @type {HTMLElement[]} */
  const sizes = [...root.querySelectorAll("[data-size]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  /** @type {HTMLElement[]} */
  const modes = [...root.querySelectorAll("[data-controls]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  /** @type {HTMLElement[]} */
  const tints = [...root.querySelectorAll("[data-next-tile]")].map(
    (el) => /** @type {HTMLElement} */ (el),
  );
  let current = settings;

  /** Mark the chosen value in each row, as the laps row on the menu does. */
  const mark = () => {
    for (const el of sizes)
      el.setAttribute("aria-pressed", String(el.dataset.size === current.size));
    for (const el of modes) {
      el.setAttribute("aria-pressed", String(el.dataset.controls === current.controls));
    }
    for (const el of tints) {
      el.setAttribute("aria-pressed", String(Number(el.dataset.nextTile) === current.nextTile));
    }
  };
  for (const el of sizes) {
    onTap(el, () => {
      const size = /** @type {Settings["size"]} */ (el.dataset.size);
      if (size === current.size) return;
      current = { ...current, size };
      mark();
      onChange({ size });
    });
  }
  for (const el of modes) {
    onTap(el, () => {
      const controls = /** @type {Settings["controls"]} */ (el.dataset.controls);
      if (controls === current.controls) return;
      current = { ...current, controls };
      mark();
      onChange({ controls });
    });
  }
  for (const el of tints) {
    onTap(el, () => {
      const nextTile = /** @type {Settings["nextTile"]} */ (Number(el.dataset.nextTile));
      if (nextTile === current.nextTile) return;
      current = { ...current, nextTile };
      mark();
      onChange({ nextTile });
    });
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
      mark();
    },
  };
}
