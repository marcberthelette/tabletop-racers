// The finish celebration (spec 07-09): confetti behind the finish panel, a small burst for an
// ordinary finish and a large one for a new best; none after a test drive or with "reduce motion".
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { newTrack, open, pick, pickLaps, skipCountdown, tap } from "./helpers.js";

/** Drive the race with the autopilot to the finish panel. */
async function finishRace(page) {
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

/** The most pieces on screen at once over this many milliseconds, read once a frame. */
const mostPieces = (page, ms) =>
  page.evaluate(async (span) => {
    let most = 0;
    const end = performance.now() + span;
    while (performance.now() < end) {
      most = Math.max(most, window.__game.scene().confetti);
      await new Promise((frame) => requestAnimationFrame(frame));
    }
    return most;
  }, ms);

const pieces = (page) => page.evaluate(() => window.__game.scene().confetti);
const objects = (page) => page.evaluate(() => window.__game.scene().objects);

/** A one-lap race on Short loop, with a best time of one second already saved when asked. */
async function raceOneLap(page, { fastBest = false } = {}) {
  await pick(page, "Short loop");
  await pickLaps(page, 1);
  if (fastBest) {
    await page.evaluate(() => {
      const code = window.__game.code();
      localStorage.setItem(`tabletop-racers:best:${code}:laps:1`, "60");
    });
  }
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
}

test("a new best: the large burst falls behind the panel, with no new objects made", async ({
  page,
}) => {
  await open(page);
  await raceOneLap(page);
  const before = await objects(page);
  await finishRace(page);
  await expect(page.locator("#new-best")).toBeVisible();
  const most = await mostPieces(page, 2200);
  expect(most).toBeGreaterThan(100);
  expect(most).toBeLessThanOrEqual(150);
  // A fixed pool: the burst moves objects, it never makes any.
  expect(await objects(page)).toBe(before);
});

test("an ordinary finish: only a small burst", async ({ page }) => {
  await open(page);
  await raceOneLap(page, { fastBest: true });
  await finishRace(page);
  await expect(page.locator("#new-best")).toBeHidden();
  const most = await mostPieces(page, 1400);
  expect(most).toBeGreaterThan(10);
  expect(most).toBeLessThanOrEqual(40);
});

test("the burst ends by itself, and does not start again", async ({ page }) => {
  await open(page);
  await raceOneLap(page);
  await finishRace(page);
  await expect.poll(() => pieces(page)).toBeGreaterThan(0);
  await expect.poll(() => pieces(page), { timeout: 8000 }).toBe(0);
  expect(await mostPieces(page, 1000)).toBe(0);
  await expect(page.locator("#finish")).toBeVisible();
});

test("each finish plays its own burst once: Race again, finish again, a new burst", async ({
  page,
}) => {
  await open(page);
  await raceOneLap(page);
  await finishRace(page);
  await expect.poll(() => pieces(page)).toBeGreaterThan(0);
  await expect.poll(() => pieces(page), { timeout: 8000 }).toBe(0);
  await page.waitForTimeout(350);
  await tap(page, "Race again");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await page.evaluate(() => {
    const code = window.__game.code();
    localStorage.setItem(`tabletop-racers:best:${code}:laps:1`, "60");
  });
  await finishRace(page);
  // Slower than the saved best: not a new best, so the small burst.
  await expect(page.locator("#new-best")).toBeHidden();
  const most = await mostPieces(page, 1400);
  expect(most).toBeGreaterThan(10);
  expect(most).toBeLessThanOrEqual(40);
});

test("leaving the finish panel mid-burst clears it: Race again and Menu", async ({ page }) => {
  await open(page);
  await raceOneLap(page);
  await finishRace(page);
  await expect.poll(() => pieces(page)).toBeGreaterThan(20);
  await page.waitForTimeout(350);
  await tap(page, "Race again");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(await pieces(page)).toBe(0);
  await finishRace(page);
  await expect.poll(() => pieces(page)).toBeGreaterThan(0);
  await page.waitForTimeout(350);
  await tap(page, "Menu");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("menu");
  expect(await mostPieces(page, 500)).toBe(0);
});

test("reduce motion: no confetti falls and the panel shows as it does today", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await raceOneLap(page);
  await finishRace(page);
  await expect(page.locator("#new-best")).toBeVisible();
  expect(await mostPieces(page, 1200)).toBe(0);
});

test("taps on the panel work while the burst falls", async ({ page }) => {
  await open(page);
  await raceOneLap(page);
  await finishRace(page);
  await expect.poll(() => pieces(page)).toBeGreaterThan(20);
  const buttons = page.locator("#finish").getByRole("button");
  for (const name of ["Race again", "Menu"]) {
    const box = await buttons.filter({ hasText: name }).first().boundingBox();
    expect(box, name).not.toBeNull();
    // Nothing covers the button: the canvas with the confetti is under the panel.
    const top = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest("button")?.textContent?.trim(),
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(top).toContain(name);
  }
});

test("a test drive from the builder has no celebration", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await page.evaluate(() => window.__game.generate(11));
  await tap(page, "Race");
  await finishRace(page);
  expect(await mostPieces(page, 1200)).toBe(0);
});
