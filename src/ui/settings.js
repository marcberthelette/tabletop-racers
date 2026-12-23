// The settings screen: a row of choices for Button size, On-screen controls, the other racers' names
// and Next tile, and the four driving buttons at their real size so a size can be judged (spec
// 19-06). Buttons react on pointerdown, as the game does, and the keyboard can press them too.
import { onTap } from "../input/tap.js";

/**
 * A choice applies at once and is saved (`onChange`, then `onCommit`).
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
  /** Each setting, the attribute its buttons carry, and what that attribute's text means. */
  const rows = /** @type {const} */ ([
    ["size", "buttonSize", String],
    ["controls", "controls", String],
    ["names", "names", String],
    ["nextTile", "tint", Number],
  ]);
  let current = settings;

  const choices = rows.flatMap(([key, attribute, read]) =>
    [
      ...root.querySelectorAll(
        `[data-${attribute.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}]`,
      ),
    ].map((node) => {
      const el = /** @type {HTMLElement} */ (node);
      return { key, el, value: read(el.dataset[attribute]) };
    }),
  );

  const mark = () => {
    for (const { key, el, value } of choices) {
      el.setAttribute("aria-pressed", String(current[key] === value));
    }
  };

  for (const { key, el, value } of choices) {
    onTap(el, () => {
      if (guarded() || value === current[key]) return;
      current = { ...current, [key]: value };
      mark();
      onChange({ [key]: value });
      onCommit({ [key]: value });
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
