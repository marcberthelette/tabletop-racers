// A question over the screen with two answers, such as "Discard changes?". Buttons react on
// pointerdown, as the game does.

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
  document.body.dataset.dialog = "confirm";
  return new Promise((resolve) => {
    /** @param {boolean} answer */
    const answer = (answer) => () => {
      ok.removeEventListener("pointerdown", go);
      cancel.removeEventListener("pointerdown", stay);
      delete document.body.dataset.dialog;
      resolve(answer);
    };
    const go = answer(true);
    const stay = answer(false);
    ok.addEventListener("pointerdown", go);
    cancel.addEventListener("pointerdown", stay);
  });
}
