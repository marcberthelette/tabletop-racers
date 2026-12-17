// A question over the screen with two answers, such as "Discard changes?". Buttons react on
// pointerdown, as the game does, and the keyboard can press them too (see `src/input/tap.js`).
import { onTap } from "../input/tap.js?v=b14f514";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/**
 * @param {string} question
 * @param {string} yes the answer that goes ahead
 * @param {string | null} no the answer that stays, or null for a notice with one button
 * @returns {Promise<boolean>}
 */
export function ask(question, yes, no) {
  const ok = byId("confirm-ok");
  const cancel = byId("confirm-cancel");
  byId("confirm-text").textContent = question;
  ok.textContent = yes;
  cancel.textContent = no ?? "";
  cancel.hidden = no === null;
  // Nothing is focused when the question opens, and the menu behind it cannot be reached.
  const opener = document.activeElement;
  if (opener instanceof HTMLElement) opener.blur();
  const menu = byId("menu");
  const builder = byId("builder");
  // The pause panel and the board can be under a question too (spec 09-04).
  const paused = byId("paused");
  const board = byId("board");
  menu.inert = true;
  builder.inert = true;
  paused.inert = true;
  board.inert = true;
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
      // A question asked from another panel keeps the pause panel shut; otherwise it is usable again.
      paused.inert = before !== undefined;
      board.inert = false;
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

/**
 * A notice over the screen with OK, such as "This track already exists". The text is set as
 * plain text, so a track's name is never read as HTML.
 * @param {string} text
 */
export const tell = (text) => ask(text, "OK", null).then(() => undefined);
