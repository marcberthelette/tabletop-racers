// The Next tile setting: the tile the race is waiting for is tinted (spec 05-01).
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, tintTo } from "./helpers.js";

const tile = (page) => page.evaluate(() => window.__game.nextTile());
const tint = async (page) => (await page.evaluate(() => window.__game.scene())).tint;
const settle = (page) => page.waitForTimeout(350);
/** Settings from the menu: set a strength in percent and go Back. */
async function choose(page, percent) {
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await tintTo(page, percent);
  await settle(page);
  await tap(page, "Back");
  await expect(page.locator("#settings")).toBeHidden();
}

test("off by default: no tile is tinted and Settings shows Off chosen", async ({ page }) => {
  const problems = await open(page);
  await tap(page, "Settings");
  await expect(page.locator("#tint-value")).toHaveText("Off");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await skipCountdown(page);
  expect(await tile(page)).toBeNull();
  expect(await tint(page)).toBeNull();
  expect(problems).toEqual([]);
});

test("seen on a phone: at 40% one tile is tinted at 40% and it moves on as the car passes it", async ({
  page,
}) => {
  const problems = await open(page);
  await choose(page, 40);
  await race(page);
  // From the countdown on: the first tile to pass.
  const path = await page.evaluate(() => window.__game.race().path);
  await expect.poll(() => tile(page)).toEqual({ x: path[1].x, y: path[1].y });
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.4);
  expect(await tint(page)).toMatchObject({ look: "tint", x: path[1].x, y: path[1].y });
  await skipCountdown(page);
  // Drive until the car has passed it: the tint moves on to the next.
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 4000 && r.state.next === 1; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect.poll(() => tile(page)).toEqual({ x: path[2].x, y: path[2].y });
  await expect.poll(async () => (await tint(page))?.x).toBe(path[2].x);
  expect(problems).toEqual([]);
});

test("seen on a phone: at -40% one tile is dark at 40% and it moves on as the car passes it", async ({
  page,
}) => {
  const problems = await open(page);
  await choose(page, -40);
  await race(page);
  const path = await page.evaluate(() => window.__game.race().path);
  await expect.poll(() => tile(page)).toEqual({ x: path[1].x, y: path[1].y });
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.4);
  expect(await tint(page)).toMatchObject({ look: "dim", x: path[1].x, y: path[1].y });
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 4000 && r.state.next === 1; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect.poll(() => tile(page)).toEqual({ x: path[2].x, y: path[2].y });
  await expect.poll(async () => (await tint(page))?.x).toBe(path[2].x);
  expect(await tint(page)).toMatchObject({ look: "dim", alpha: 0.4 });
  expect(problems).toEqual([]);
});

test("from the pause menu: 20% chosen, then -60% and resume, and the dim shows at once", async ({
  page,
}) => {
  await open(page);
  await choose(page, 20);
  await race(page);
  await skipCountdown(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("tint");
  await tap(page, "Pause");
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await tintTo(page, -60);
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.6);
});

test("kept: -60% survives a reload, in Settings and in the race", async ({ page }) => {
  await open(page);
  await choose(page, -60);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await tap(page, "Settings");
  await expect(page.locator("#tint-value")).toHaveText("\u221260%");
  await expect(page.locator("#slide-tint")).toHaveValue("0");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.6);
});

test("the keyboard: Left four times from Off is -40%, and a race dims at 40%", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await page.getByRole("slider", { name: "Next tile", exact: true }).focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#tint-value")).toHaveText("\u221240%");
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.4);
});

test("from the pause menu: set to 60% and resume, and the tint is at 60% at once", async ({
  page,
}) => {
  await open(page);
  await choose(page, 20);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await tintTo(page, 60);
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.6);
});

test("kept: 20% survives a reload, in Settings and in the race", async ({ page }) => {
  await open(page);
  await choose(page, 20);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await tap(page, "Settings");
  await expect(page.locator("#tint-value")).toHaveText("20%");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.2);
});

test("never changes the race: the same drive takes the same time at Off, at 60% and at -60%", async ({
  page,
}) => {
  await open(page);
  const timeOf = () =>
    page.evaluate((source) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      while (r.state.phase === "countdown") window.__game.step(null);
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
      return r.state.time;
    }, autopilot.toString());
  await race(page, "Short loop", 1);
  const off = await timeOf();
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Menu");
  await choose(page, 60);
  await race(page, "Short loop", 1);
  expect(await timeOf()).toBe(off);
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Menu");
  await choose(page, -60);
  await race(page, "Short loop", 1);
  expect(await timeOf()).toBe(off);
});
