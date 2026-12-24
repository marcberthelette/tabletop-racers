// The start lights (spec 07-08): five lamps on a board under the timer, one more lit every half
// second of the countdown, the whole board gone at the start; no numbers and no "Go".
import { expect, test } from "@playwright/test";
import { NONE, open, race, sure, tap, timer } from "./helpers.js";

const lit = (page) => page.locator("#lights .lamp.on");

/** Pause the countdown where it is, so the lights can be read without the clock moving on. */
async function frozen(page) {
  await open(page);
  await race(page);
  await tap(page, "Pause");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
}

/** Run the paused countdown on to its next half second. */
const nextLight = (page) =>
  page.evaluate((none) => {
    const r = window.__game.race();
    do r.step(none);
    while (r.state.phase === "countdown" && r.state.countdown % 30 !== 0);
    return r.state.countdown;
  }, NONE);

test("lights: a board of five lamps shows, with no numbers and no Go", async ({ page }) => {
  await open(page);
  await race(page);
  const board = page.locator("#lights");
  await expect(board).toBeVisible();
  await expect(board.locator(".lamp")).toHaveCount(5);
  await expect(page.locator("#banner")).toHaveText("");
});

test("lights: one more lamp is lit at each half second, left to right", async ({ page }) => {
  await frozen(page);
  for (let step = 0; step < 5; step++) {
    const countdown = await nextLight(page);
    const lamps = (180 - countdown) / 30;
    await expect(lit(page)).toHaveCount(lamps);
    // The lit ones are the first ones: left to right.
    const classes = await page
      .locator("#lights .lamp")
      .evaluateAll((all) => all.map((lamp) => lamp.classList.contains("on")));
    expect(classes).toEqual([0, 1, 2, 3, 4].map((i) => i < lamps));
  }
});

test("lights: at the start the whole board is gone, the timer starts, and nothing says Go", async ({
  page,
}) => {
  await frozen(page);
  await page.evaluate((none) => {
    const r = window.__game.race();
    while (r.state.countdown > 1) r.step(none);
  }, NONE);
  await expect(lit(page)).toHaveCount(5);
  await tap(page, "Resume");
  await expect(page.locator("#lights")).toBeHidden();
  await expect(page.locator("#banner")).toHaveText("");
  await expect.poll(() => timer(page)).not.toBe("0:00.00");
  // A moment later still nothing: no board and no "Go".
  await expect(page.locator("#lights")).toBeHidden();
  await expect(page.locator("#banner")).toHaveText("");
});

test("lights: a pause freezes them, and Restart starts over from none lit", async ({ page }) => {
  await frozen(page);
  await nextLight(page);
  await nextLight(page);
  await expect(lit(page)).toHaveCount(2);
  await page.waitForTimeout(700);
  await expect(lit(page)).toHaveCount(2);
  await tap(page, "Restart");
  await sure(page);
  const left = await page.evaluate(() => window.__game.race().state.countdown);
  expect(left).toBeGreaterThan(120);
  await expect(page.locator("#lights")).toBeVisible();
  // The lamps are redrawn on a frame: read them only once one has passed since the Restart.
  const frames = await page.evaluate(() => window.__game.frames());
  await page.waitForFunction((n) => window.__game.frames() > n + 1, frames);
  expect(await lit(page).count()).toBeLessThanOrEqual(1);
});

for (const size of [
  { width: 844, height: 390 },
  { width: 640, height: 320 },
]) {
  test(`lights: the board keeps clear of the timer, the lap and the pause button on ${size.width} by ${size.height}`, async ({
    page,
  }) => {
    await open(page);
    await page.setViewportSize(size);
    await race(page);
    const box = (selector) => page.locator(selector).boundingBox();
    const board = await box("#lights");
    for (const other of ["#hud", "#pause"]) {
      const b = await box(other);
      const apart =
        board.x + board.width <= b.x ||
        b.x + b.width <= board.x ||
        board.y + board.height <= b.y ||
        b.y + b.height <= board.y;
      expect(apart, `${other} overlaps the lights`).toBe(true);
    }
    expect(board.y + board.height).toBeLessThan(size.height / 2);
  });
}
