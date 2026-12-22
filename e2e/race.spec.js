import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import {
  hold,
  open,
  press,
  race,
  skipCountdown,
  sure,
  state,
  tap,
  timer,
  wait,
  pick,
  tapId,
} from "./helpers.js";

/** Hide the tab, or show it again, as a phone does when the player switches apps. */
async function hide(page, hidden) {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

/**
 * Saved keys in this browser, but the account, which the game keeps from its first opening
 * (spec 09-01), and the settings, which hold the last track raced (spec 19-02).
 */
const saved = (page) =>
  page.evaluate(() =>
    Object.keys(localStorage).filter(
      (k) => !["tabletop-racers:account", "tabletop-racers:settings"].includes(k),
    ),
  );

test("menu: one track with its Laps and no track type; 1 to 5 laps, 3 by default", async ({
  page,
}) => {
  const problems = await open(page);
  const laps = page.locator("#laps-value");
  await expect(page.locator("#name-value")).toHaveText("Short loop");
  await expect(page.locator("#slide-type")).toHaveCount(0);
  await expect(laps).toHaveText("3");
  await page.waitForFunction(() => !window.__game.guarded());
  for (let i = 0; i < 4; i++) await tapId(page, "#laps-more");
  await expect(laps).toHaveText("5");
  for (let i = 0; i < 6; i++) await tapId(page, "#laps-less");
  await expect(laps).toHaveText("1");
  await pick(page, "Long loop");
  await expect(laps).toHaveText("1");
  expect(problems).toEqual([]);
});

test("countdown: held gas does nothing until the start", async ({ page }) => {
  await open(page);
  await race(page);
  await expect(page.locator("#lights")).toBeVisible();
  const before = await state(page);
  await press(page, "Gas", 1);
  await wait(page);
  expect(await state(page)).toEqual(before);
  expect(await timer(page)).toBe("0:00.00");
  // Run the countdown on to its last step; the next frames bring the start.
  await page.evaluate(() => {
    const r = window.__game.race();
    while (r.state.countdown > 1) r.step({ left: false, right: false, gas: true, brake: false });
  });
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(0);
  await expect(page.locator("#hud")).toContainText("Lap 1/3");
});

test("pause button: at least 44 by 44 in a top corner; it stops the timer until Resume", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  const { width, height } = page.viewportSize();
  const box = await page.getByRole("button", { name: "Pause" }).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.y + box.height).toBeLessThan(height / 3);
  expect(box.x > width * 0.75 || box.x + box.width < width * 0.25).toBe(true);

  await expect.poll(() => timer(page)).not.toBe("0:00.00");
  await tap(page, "Pause");
  for (const name of ["Resume", "Restart", "Menu"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  const time = await timer(page);
  await wait(page);
  expect(await timer(page)).toBe(time);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(() => timer(page)).not.toBe(time);
});

test("pause: a tab hidden for five seconds comes back to the pause menu, timer unmoved", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await expect.poll(() => timer(page)).not.toBe("0:00.00");
  await hide(page, true);
  const time = await timer(page);
  await page.waitForTimeout(5000);
  await hide(page, false);
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await wait(page);
  expect(await timer(page)).toBe(time);
});

test("portrait pause: turning to portrait and back opens the pause menu, timer unmoved", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await expect.poll(() => timer(page)).not.toBe("0:00.00");
  await hold(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  const time = await timer(page);
  await page.keyboard.down("ArrowUp");
  await hold(page, "landscape");
  await expect(page.getByText("Turn your phone")).toBeHidden();
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  const before = await state(page);
  await wait(page);
  expect(await timer(page)).toBe(time);
  expect(await state(page)).toEqual(before);
});

test("quit: pause then Menu goes back to the menu and saves nothing", async ({ page }) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await sure(page);
  await expect(page.locator("#go")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toBeHidden();
  expect(await saved(page)).toEqual([]);
});

test("restart: pause then Restart starts the countdown again with the timer at zero", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await expect.poll(() => timer(page)).not.toBe("0:00.00");
  await tap(page, "Pause");
  await tap(page, "Restart");
  await sure(page);
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect(page.locator("#timer")).toHaveText("0:00.00");
  await expect(page.locator("#lights")).toBeVisible();
  expect(await page.evaluate(() => window.__game.race().state.phase)).toBe("countdown");
});

test("phone: pick a track, finish a one-lap race, and the finish screen shows the time", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  const finish = page.locator("#finish");
  await expect(finish).toBeVisible();
  await expect(finish).toContainText(/Time\s*\d:\d\d\.\d\d/);
  await expect(finish).toContainText(/Best lap\s*\d:\d\d\.\d\d/);
  await expect(finish).toContainText("New best!");
  const keys = await saved(page);
  expect(keys.length).toBe(1);
  expect(keys[0]).toMatch(/^tabletop-racers:/);

  await tap(page, "Race again");
  await expect(finish).toBeHidden();
  await expect(page.locator("#lights")).toBeVisible();
  expect(problems).toEqual([]);
});
