// What the browser tests share: holding the phone, opening the game and starting a race.
import { expect } from "@playwright/test";

export const NONE = { left: false, right: false, gas: false, brake: false };

/** Turn the emulated phone on its side (or upright), keeping its size. */
export async function hold(page, orientation) {
  const { width, height } = page.viewportSize();
  const landscape = width > height;
  if ((orientation === "landscape") !== landscape) {
    await page.setViewportSize({ width: height, height: width });
  }
}

/**
 * Open the game on its menu. Returns the errors the page reports.
 * @param {import("@playwright/test").Page} page
 */
export async function open(page, orientation = "landscape") {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await hold(page, orientation);
  await page.goto("/?test");
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  return problems;
}

/** Tap an on-screen button: the game reacts on pointerdown. */
export async function tap(page, name) {
  await page
    .getByRole("button", { name, exact: true })
    .dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
}

/** From the menu, pick a track (and laps) and race. Stays in the countdown. */
export async function race(page, track = "Short loop", laps) {
  await tap(page, track);
  if (laps) await tap(page, `${laps} ${laps === 1 ? "lap" : "laps"}`);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
}

/** Run the countdown out at once rather than wait three seconds on a slow test browser. */
export async function skipCountdown(page) {
  await page.evaluate((none) => {
    const race = window.__game.race();
    while (race.state.phase === "countdown") race.step(none);
  }, NONE);
}

export const state = (page) => page.evaluate(() => window.__game.state());
export const frames = (page) => page.evaluate(() => window.__game.frames());
export const timer = (page) => page.locator("#timer").textContent();

/** Let a few more frames be drawn: enough for the game to step if it were running. CI draws slowly. */
export async function wait(page, n = 3) {
  const from = await frames(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(from + n);
}

/** Press and hold an on-screen button with its own finger. */
export async function press(page, name, pointerId) {
  await page
    .getByRole("button", { name })
    .dispatchEvent("pointerdown", { pointerId, pointerType: "touch", isPrimary: pointerId === 1 });
}
