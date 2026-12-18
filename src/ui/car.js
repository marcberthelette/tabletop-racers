// The Car screen (spec 13-03): the large car and three rows to pick its look. A tap sets the look at
// once (no Save); the screen only chooses, and the rules never read the look.
import { PATTERNS, PRIMARIES, SECONDARIES, SHADES, makeCar } from "../game/cars.js?v=c996fa5";
import { onTap } from "../input/tap.js?v=c996fa5";
import { carSvg } from "./car-svg.js?v=c996fa5";

/** What a colour or pattern is called, for a screen reader and for the tests. @param {string} word */
const named = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * @typedef {import("../game/cars.js?v=c996fa5").Look} Look
 * @param {{ look: Look, onChange: (look: Look) => void, onBack: () => void }} options
 * @returns {{ show: (look: Look) => void }}
 */
export function createCarScreen({ look, onChange, onBack }) {
  const byId = (/** @type {string} */ id) =>
    /** @type {HTMLElement} */ (document.getElementById(id));
  const preview = byId("car-preview");
  const mini = byId("car-mini");
  const secondaryRow = byId("car-secondary");
  let current = look;

  /**
   * One button per word in a row; a tap that changes the look reports it.
   * @param {string} id the row
   * @param {readonly string[]} words
   * @param {"primary" | "secondary" | "pattern"} part
   * @param {(button: HTMLButtonElement, word: string) => void} dress
   */
  const row = (id, words, part, dress) => {
    for (const word of words) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.part = part;
      button.dataset.word = word;
      button.setAttribute("aria-label", named(word));
      dress(button, word);
      onTap(button, () => {
        if (current[part] === word) return;
        current = { ...current, [part]: word };
        mark();
        onChange(current);
      });
      byId(id).append(button);
    }
  };
  /** @param {HTMLButtonElement} button @param {string} word */
  const swatch = (button, word) => {
    const dot = document.createElement("span");
    dot.className = "swatch";
    dot.style.setProperty(
      "--shade",
      `#${SHADES[/** @type {keyof typeof SHADES} */ (word)].toString(16).padStart(6, "0")}`,
    );
    button.append(dot);
  };
  row("car-primary", PRIMARIES, "primary", swatch);
  row("car-secondary-buttons", SECONDARIES, "secondary", swatch);
  row("car-pattern", PATTERNS, "pattern", () => {});

  /** Show the look: the marked buttons, the large car, each pattern drawn in it, the small car in Settings. */
  const mark = () => {
    for (const button of byId("car").querySelectorAll("button[data-part]")) {
      const el = /** @type {HTMLElement} */ (button);
      const part = /** @type {keyof Look} */ (el.dataset.part);
      el.setAttribute("aria-pressed", String(current[part] === el.dataset.word));
      if (part === "pattern")
        el.innerHTML = carSvg(
          makeCar({ ...current, pattern: /** @type {Look["pattern"]} */ (el.dataset.word) }).parts,
        );
    }
    const car = carSvg(makeCar(current).parts);
    preview.innerHTML = car
      .replace("<svg ", '<svg role="img" aria-label="Your car" ')
      .replace(' aria-hidden="true"', "");
    mini.innerHTML = car;
    // With no pattern the secondary colour is kept but changes nothing.
    secondaryRow.dataset.unused = String(current.pattern === "none");
  };

  onTap(byId("car-back"), onBack);
  mark();
  return {
    /** @param {Look} now */
    show(now) {
      current = now;
      mark();
    },
  };
}
