// Safari on iPhone ignores `user-scalable=no` (issue #247): the page itself has to refuse the zoom.
// No emulated phone can pinch, so these hold what stops one.
import { expect, test } from "@playwright/test";
import { open, tap } from "./helpers.js";

/** The elements that would let a double tap or a pinch zoom the page. */
const zoomable = (page) =>
  page.evaluate(() =>
    [document.documentElement, document.body, ...document.body.querySelectorAll("*")]
      .filter((el) => !["none", "pan-x pan-y", "pan-y"].includes(getComputedStyle(el).touchAction))
      .map((el) => el.id || el.tagName),
  );

test("zoom: no element on any screen lets a double tap or a pinch zoom the page", async ({
  page,
}) => {
  await open(page);
  expect(await zoomable(page)).toEqual([]);
});

test("zoom: a Safari pinch gesture is refused, on the menu, in a race and in the builder", async ({
  page,
}) => {
  await open(page);
  const refused = () =>
    page.evaluate(() =>
      ["gesturestart", "gesturechange"].map((type) => {
        const event = new Event(type, { bubbles: true, cancelable: true });
        document.body.dispatchEvent(event);
        return event.defaultPrevented;
      }),
    );
  expect(await refused()).toEqual([true, true]);
  await tap(page, "Race");
  expect(await refused()).toEqual([true, true]);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await tap(page, "Leave");
  await tap(page, "Track Builder");
  expect(await refused()).toEqual([true, true]);
});

test("zoom: no field is small enough for iPhone Safari to zoom in on it", async ({ page }) => {
  await open(page);
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("input:not([type=range]), select, textarea")]
      .filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
      .map((el) => el.id),
  );
  expect(small).toEqual([]);
});

test("portrait: Turn your phone covers the menu and the builder", async ({ page }) => {
  await open(page);
  const covered = () =>
    page.evaluate(() => {
      const points = [0.1, 0.5, 0.9];
      return points.every((x) =>
        points.every(
          (y) => document.elementFromPoint(x * innerWidth, y * innerHeight)?.id === "notice",
        ),
      );
    });
  const turn = () => {
    const { width, height } = page.viewportSize();
    return page.setViewportSize({ width: height, height: width });
  };
  await turn();
  await expect(page.getByText("Turn your phone")).toBeVisible();
  expect(await covered()).toBe(true);
  await turn();
  await tap(page, "Track Builder");
  await turn();
  await expect(page.getByText("Turn your phone")).toBeVisible();
  expect(await covered()).toBe(true);
});
