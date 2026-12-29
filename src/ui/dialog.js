// A question over the screen with two answers, such as "Discard changes?". Buttons react on
// pointerdown, as the game does, and the keyboard can press them too (see `src/input/tap.js`).
import { onTap } from "../input/tap.js";

/** @param {string} id */
const byId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Answers the open question "no"; nothing when none is open. */
let dismissOpen = () => {};
export const dismiss = () => dismissOpen();

/**
 * Take the builder's screens out of reach, or give them back: a card or question is over them.
 * @param {boolean} on
 */
export function shutBuilder(on) {
  for (const el of document.querySelectorAll(".builder-screen")) {
    /** @type {HTMLElement} */ (el).inert = on;
  }
}

/**
 * @param {string} question
 * @param {string} yes the answer that goes ahead
 * @param {string | null} no the answer that stays, or null for a notice with one button
 * @param {string | null} [field] a read-only text shown under the question, selected when tapped
 * @param {() => boolean} [ignore] taps do nothing while this is true
 * @returns {Promise<boolean>}
 */
export function ask(question, yes, no, field = null, ignore = () => false) {
  const ok = byId("confirm-ok");
  // A text to select and copy by hand, such as a link the phone could not share.
  const copy = /** @type {HTMLInputElement} */ (byId("confirm-field"));
  copy.hidden = field === null;
  copy.value = field ?? "";
  copy.onclick = () => copy.select();
  const cancel = byId("confirm-cancel");
  byId("confirm-text").textContent = question;
  ok.textContent = yes;
  cancel.textContent = no ?? "";
  cancel.hidden = no === null;
  // Nothing is focused when the question opens, and the menu behind it cannot be reached.
  const opener = document.activeElement;
  if (opener instanceof HTMLElement) opener.blur();
  const menu = byId("menu");
  const home = byId("home");
  // The pause panel can be under a question too (spec 09-04).
  const paused = byId("paused");
  menu.inert = true;
  home.inert = true;
  shutBuilder(true);
  paused.inert = true;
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
      home.inert = before !== undefined;
      // A question asked from another panel keeps the pause panel shut; otherwise it is usable again.
      paused.inert = before !== undefined;
      // The builder stays shut a moment longer, so a second tap cannot reach a tile under the dim.
      setTimeout(() => shutBuilder(false), 300);
      // Focus goes back to the button that asked, if it can still be used.
      if (opener instanceof HTMLButtonElement && opener.isConnected && !opener.disabled) {
        opener.focus();
      }
      dismissOpen = () => {};
      resolve(answer);
    };
    const tapped = (/** @type {() => void} */ done) => () => {
      if (!ignore()) done();
    };
    const offOk = onTap(ok, tapped(answer(true)));
    const offCancel = onTap(cancel, tapped(answer(false)));
    dismissOpen = answer(false);
  });
}

/**
 * A notice over the screen with OK, such as "This track already exists". The text is set as
 * plain text, so a track's name is never read as HTML.
 * @param {string} text @param {string | null} [field]
 */
export const tell = (text, field = null) => ask(text, "OK", null, field).then(() => undefined);
