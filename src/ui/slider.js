// What the menu's and Settings' sliders share: tick marks, the handle and its words, and a tap
// anywhere on a line (specs 07-05 and 07-06).

/** Tick marks along a slider's line, one per stop. @param {Element} where @param {number} count */
export const makeTicks = (where, count) =>
  where.replaceChildren(
    ...Array.from({ length: count }, (_, i) => {
      const tick = document.createElement("i");
      // A line with one stop shows its tick at the far end, as in the approved picture.
      tick.style.setProperty("--p", String(count > 1 ? i / (count - 1) : 1));
      return tick;
    }),
  );

/** Put a slider's handle at a value, with the words a screen reader says. */
export const setSlider = (
  /** @type {HTMLInputElement} */ input,
  /** @type {number} */ index,
  /** @type {number} */ last,
  /** @type {string} */ words,
) => {
  input.max = String(last);
  input.value = String(index);
  input.setAttribute("aria-valuetext", words);
  input.parentElement?.style.setProperty("--f", String(last > 0 ? index / last : 0));
};

const THUMB = 30;

/**
 * A tap anywhere on a line moves the handle there, on iOS too (its native slider only drags).
 * A touch on the handle itself is a drag, left to the slider. A tap is a whole change: `input`,
 * then `change`, as a drag's release gives.
 * @param {HTMLInputElement} input
 */
export function tapAnywhere(input) {
  input.addEventListener("pointerdown", (event) => {
    const box = input.getBoundingClientRect();
    const [min, max] = [Number(input.min), Number(input.max)];
    const room = box.width - THUMB;
    const now = (Number(input.value) - min) / Math.max(1, max - min);
    if (Math.abs(event.clientX - (box.left + THUMB / 2 + now * room)) <= THUMB / 2) return;
    const along = Math.min(1, Math.max(0, (event.clientX - box.left - THUMB / 2) / room));
    const next = String(Math.round(min + along * (max - min)));
    if (next === input.value) return;
    input.value = next;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}
