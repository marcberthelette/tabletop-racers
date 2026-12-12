// The four driving controls: on-screen buttons, each held by its own finger, and the keyboard.

/** @typedef {import("../game/drive.js").Controls} Controls */
/** @typedef {keyof Controls} Control */

/** @type {Record<string, Control>} */
const KEYS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "gas",
  z: "gas",
  Z: "gas",
  ArrowDown: "brake",
  x: "brake",
  X: "brake",
};

/**
 * @param {ParentNode} root holds the buttons, each with a `data-control` of left, right, gas or brake
 * @returns {Controls} kept up to date as buttons and keys go down and up
 */
export function readControls(root) {
  /** @type {Controls} */
  const controls = { left: false, right: false, gas: false, brake: false };
  /** Which fingers hold each button, and which keys. @type {Record<Control, Set<string>>} */
  const holders = { left: new Set(), right: new Set(), gas: new Set(), brake: new Set() };
  /** @param {Control} name @param {string} who @param {boolean} down */
  const set = (name, who, down) => {
    if (down) holders[name].add(who);
    else holders[name].delete(who);
    controls[name] = holders[name].size > 0;
  };

  for (const button of root.querySelectorAll("[data-control]")) {
    const element = /** @type {HTMLElement} */ (button);
    const name = /** @type {Control} */ (element.dataset.control);
    /** @param {boolean} down */
    const on = (down) => (/** @type {Event} */ event) => {
      event.preventDefault();
      set(name, `pointer${/** @type {PointerEvent} */ (event).pointerId}`, down);
      element.classList.toggle("held", controls[name]);
    };
    element.addEventListener("pointerdown", on(true));
    for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
      element.addEventListener(type, on(false));
    }
    element.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  /** @param {boolean} down */
  const key = (down) => (/** @type {KeyboardEvent} */ event) => {
    const name = KEYS[event.key];
    if (!name) return;
    event.preventDefault();
    set(name, `key${event.key.toLowerCase()}`, down);
  };
  addEventListener("keydown", key(true));
  addEventListener("keyup", key(false));
  return controls;
}
