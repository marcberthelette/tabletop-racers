// The notice after tracks were given new names at load (spec 10-04): one line for each, "<old> →
// <new>", five to a page with Previous and Next, and OK from any page. Names are set as plain text.
import { onTap } from "../input/tap.js";

/** How many lines fit the card on the narrowest phone. */
export const PAGE_SIZE = 5;

/**
 * @param {{ card: HTMLElement, lines: HTMLElement, page: HTMLElement, prev: HTMLElement, next: HTMLElement, ok: HTMLElement, onOk: () => void }} parts
 */
export function createRenamedNotice({ lines, page, prev, next, ok, onOk }) {
  /** @type {{ old: string, name: string }[]} */
  let items = [];
  let at = 0;
  const last = () => Math.max(0, Math.ceil(items.length / PAGE_SIZE) - 1);
  const draw = () => {
    lines.replaceChildren(
      ...items.slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE).map(({ old, name }) => {
        const li = document.createElement("li");
        li.textContent = `${old} → ${name}`;
        li.title = li.textContent;
        return li;
      }),
    );
    const many = last() > 0;
    for (const button of [prev, next]) button.hidden = !many;
    /** @type {HTMLButtonElement} */ (prev).disabled = at === 0;
    /** @type {HTMLButtonElement} */ (next).disabled = at === last();
    page.hidden = !many;
    page.textContent = `Page ${at + 1} of ${last() + 1}`;
  };
  onTap(prev, () => {
    if (at > 0) {
      at--;
      draw();
    }
  });
  onTap(next, () => {
    if (at < last()) {
      at++;
      draw();
    }
  });
  onTap(ok, onOk);
  /** Names changed since the notice was last shown. @type {{ old: string, name: string }[]} */
  let pending = [];
  return {
    /** Queue a line for the next notice. @param {{ old: string, name: string }} change */
    renamed(change) {
      pending.push(change);
    },
    /** The queued lines, which are then no longer pending. */
    take() {
      const lines = pending;
      pending = [];
      return lines;
    },
    /** The page starts at 1 whenever the notice opens. @param {{ old: string, name: string }[]} changes */
    show(changes) {
      items = changes;
      at = 0;
      draw();
    },
  };
}
