// A question over the screen with two answers, such as "Discard changes?". Buttons react on
// pointerdown, as the game does, and the keyboard can press them too (see `src/input/tap.js`).
import { onTap } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {string} question
 * @param {string} yes the answer that goes ahead
 * @param {string} no the answer that stays
 * @returns {Promise<boolean>}
 */
export function ask(question, yes, no) {
  const ok = byId("confirm-ok");
  const cancel = byId("confirm-cancel");
  byId("confirm-text").textContent = question;
  ok.textContent = yes;
  cancel.textContent = no;
  // Nothing is focused when the question opens, and the menu behind it cannot be reached.
  const opener = document.activeElement;
  if (opener instanceof HTMLElement) opener.blur();
  const menu = byId("menu");
  const builder = byId("builder");
  menu.inert = true;
  builder.inert = true;
  // A question asked from another panel (Racer name) goes back to it once answered.
  const before = document.body.dataset.dialog;
  document.body.dataset.dialog = "confirm";
  return new Promise((resolve) => {
    /** @param {boolean} answer */
    const answer = (answer) => () => {
      offOk();
      offCancel();
      if (before) document.body.dataset.dialog = before;
      else delete document.body.dataset.dialog;
      menu.inert = before !== undefined;
      // The builder stays shut a moment longer, so a second tap cannot reach a tile under the dim.
      setTimeout(() => (builder.inert = false), 300);
      // Focus goes back to the button that asked, if it can still be used.
      if (opener instanceof HTMLButtonElement && opener.isConnected && !opener.disabled) {
        opener.focus();
      }
      resolve(answer);
    };
    const offOk = onTap(ok, answer(true));
    const offCancel = onTap(cancel, answer(false));
  });
}
