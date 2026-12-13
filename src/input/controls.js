// The four driving controls: on-screen buttons, each held by its own finger, and the keyboard.

/** @typedef {import("../game/drive.js?v=33b95e5").Controls} Controls */
/** @typedef {keyof Controls} Control */

/** The driving keys, by where they sit on the keyboard, so ZQSD works on a French layout. @type {Record<string, Control>} */
const KEYS = {
  KeyW: "gas",
  ArrowUp: "gas",
  KeyZ: "gas",
  KeyS: "brake",
  ArrowDown: "brake",
  KeyX: "brake",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};

/** @param {string} code a key's `KeyboardEvent.code` @returns {Control | undefined} what it drives */
export const driveControl = (code) => KEYS[code];

/**
 * @param {ParentNode} root holds the buttons, each with a `data-control` of left, right, gas or brake
 * @returns {{ controls: Controls, keyDown: (key: { code: string }) => boolean, keyUp: (key: { code: string }) => boolean, releaseKeys: () => void, releaseAll: () => void }}
 *   the controls, kept up to date as buttons and keys go down and up; the page's one key handler
 *   passes the keys that drive here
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

  const elements = [...root.querySelectorAll("[data-control]")];
  for (const button of elements) {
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
  const key = (down) => (/** @type {{ code: string }} */ event) => {
    const name = driveControl(event.code);
    if (!name) return false;
    set(name, `key${event.code}`, down);
    return true;
  };
  const releaseKeys = () => {
    for (const name of /** @type {Control[]} */ (Object.keys(holders))) {
      for (const who of [...holders[name]]) if (who.startsWith("key")) set(name, who, false);
    }
  };
  /** Let go of every key and every finger, as when settings opens or closes. */
  const releaseAll = () => {
    for (const name of /** @type {Control[]} */ (Object.keys(holders))) {
      holders[name].clear();
      controls[name] = false;
    }
    for (const element of elements) element.classList.remove("held");
  };
  return { controls, keyDown: key(true), keyUp: key(false), releaseKeys, releaseAll };
}
