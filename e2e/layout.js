// The layout check of the full-screen menus (spec 19-01): later specs add their screens to the list
// in e2e/layout.spec.js.
import { expect } from "@playwright/test";

export const SIZES = [
  [568, 320],
  [750, 340],
  [863, 360],
];

/** No button, input or select is partly or wholly outside the window, unless it can be scrolled to. */
export async function expectFits(page) {
  const bad = await page.evaluate(() => {
    const scrolls = (/** @type {Element} */ el) => {
      for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(at);
        const box = at.getBoundingClientRect();
        const inside =
          box.left >= -0.5 &&
          box.top >= -0.5 &&
          box.right <= innerWidth + 0.5 &&
          box.bottom <= innerHeight + 0.5;
        if (inside && /auto|scroll/.test(overflowX + overflowY)) return true;
      }
      return false;
    };
    return (
      [...document.querySelectorAll("button, input, select")]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }) && !el.closest("[inert]"))
        // PixiJS's own button, kept off the screen for screen readers.
        .filter((el) => !el.getAttribute("title")?.includes("enable accessibility"))
        .filter((el) => {
          const r = el.getBoundingClientRect();
          const out =
            r.left < -0.5 ||
            r.top < -0.5 ||
            r.right > innerWidth + 0.5 ||
            r.bottom > innerHeight + 0.5;
          return out && !scrolls(el);
        })
        .map((el) => el.id || el.textContent)
    );
  });
  expect(bad).toEqual([]);
}
