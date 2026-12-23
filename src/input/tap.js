// Buttons act on pointerdown, as the game always has. Each button's action is kept as well, so the
// keyboard can run the same action directly, never through a made-up pointer event.

/** @type {WeakMap<Element, () => void>} */
const actions = new WeakMap();

/**
 * @param {Element} el
 * @param {() => unknown} action
 * @returns {() => void} takes the button off again
 */
export function onTap(el, action) {
  const run = () => void action();
  el.addEventListener("pointerdown", run);
  actions.set(el, run);
  return () => {
    el.removeEventListener("pointerdown", run);
    actions.delete(el);
  };
}

/** Run a button's action, as a tap on it does. @param {Element} el */
export function press(el) {
  actions.get(el)?.();
}

/**
 * A button that acts on the click, for one in a list that scrolls under a finger. The keyboard runs
 * it as it runs the others.
 * @param {Element} el
 * @param {() => unknown} action
 */
export function onClick(el, action) {
  const run = () => void action();
  el.addEventListener("click", run);
  actions.set(el, run);
}
