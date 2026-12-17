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
} from "./helpers.js";

/** Hide the tab, or show it again, as a phone does when the player switches apps. */
async function hide(page, hidden) {
  await page.evaluate((value) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => value });
    document.dispatchEvent(new Event("visibilitychange"));
  }, hidden);
}

/** Saved keys in this browser, but the account, which the game keeps from its first opening (spec 09-01). */
const saved = (page) =>
  page.evaluate(() => Object.keys(localStorage).filter((k) => k !== "tabletop-racers:account"));

test("menu: Loop holds Random and the eight loops; A to B holds one track; a lap track asks for 1 to 5 laps, 3 by default", async ({
  page,
}) => {
  const problems = await open(page);
  // Loop holds Random and the eight loops (its stops are the Track name slider); A to B holds the A to B track.
  const stops = async (type) => {
    await page.evaluate((t) => {
      const el = document.getElementById("slide-type");
      el.value = String(t);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, type);
    return Number(await page.locator("#slide-name").getAttribute("max")) + 1;
  };
  expect(await stops(0)).toBe(9);
  expect(await stops(1)).toBe(1);
  await stops(0);
  const laps = page.locator("#slide-laps");
  expect(await laps.getAttribute("min")).toBe("1");
  expect(await laps.getAttribute("max")).toBe("5");
  await expect(laps).toHaveValue("3");
  await expect(page.locator("#laps-value")).toHaveText("3 laps");
  await pick(page, "A to B");
  await expect(laps).toBeHidden();
  await pick(page, "Long loop");
  await expect(laps).toBeVisible();
  expect(problems).toEqual([]);
});

test("countdown: held gas does nothing until Go", async ({ page }) => {
  await open(page);
  await race(page);
  await expect(page.locator("#banner")).toHaveText(/^[321]$/);
  const before = await state(page);
  await press(page, "Gas", 1);
  await wait(page);
  expect(await state(page)).toEqual(before);
  expect(await timer(page)).toBe("0:00.00");
  // Run the countdown on to its last step; the next frames bring Go.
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
  await expect(page.getByRole("button", { name: /^Race\b/ })).toBeVisible();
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
  await expect(page.locator("#banner")).toHaveText(/^[321]$/);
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
  await expect(page.locator("#banner")).toHaveText(/^[321]$/);
  expect(problems).toEqual([]);
});
