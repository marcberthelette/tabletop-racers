// The Next tile setting: the tile the race is waiting for is tinted (spec 05-01).
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, tintTo, ready } from "./helpers.js";

const tile = (page) => page.evaluate(() => window.__game.nextTile());
const tint = async (page) => (await page.evaluate(() => window.__game.scene())).tint;
const settle = (page) => page.waitForTimeout(350);
const chosen = (page, percent) => page.locator(`#settings [data-tint="${percent}"]`);
const dimmed = (page) => chosen(page, -30);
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
  await expect(chosen(page, 0)).toHaveAttribute("aria-pressed", "true");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await skipCountdown(page);
  expect(await tile(page)).toBeNull();
  expect(await tint(page)).toBeNull();
  expect(problems).toEqual([]);
});

test("seen on a phone: set to Tint one tile is tinted at 30% and it moves on as the car passes it", async ({
  page,
}) => {
  const problems = await open(page);
  await choose(page, 30);
  await race(page);
  // From the countdown on: the first tile to pass.
  const path = await page.evaluate(() => window.__game.race().path);
  await expect.poll(() => tile(page)).toEqual({ x: path[1].x, y: path[1].y });
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.3);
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

test("seen on a phone: set to Dim one tile is dark at 30% and it moves on as the car passes it", async ({
  page,
}) => {
  const problems = await open(page);
  await choose(page, -30);
  await race(page);
  const path = await page.evaluate(() => window.__game.race().path);
  await expect.poll(() => tile(page)).toEqual({ x: path[1].x, y: path[1].y });
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.3);
  expect(await tint(page)).toMatchObject({ look: "dim", x: path[1].x, y: path[1].y });
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 4000 && r.state.next === 1; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect.poll(() => tile(page)).toEqual({ x: path[2].x, y: path[2].y });
  await expect.poll(async () => (await tint(page))?.x).toBe(path[2].x);
  expect(await tint(page)).toMatchObject({ look: "dim", alpha: 0.3 });
  expect(problems).toEqual([]);
});

test("from the pause menu: Tint chosen, then Dim and resume, and the dim shows at once", async ({
  page,
}) => {
  await open(page);
  await choose(page, 30);
  await race(page);
  await skipCountdown(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("tint");
  await tap(page, "Pause");
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await tintTo(page, -30);
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.3);
});

test("kept: Dim survives a reload, in Settings and in the race", async ({ page }) => {
  await open(page);
  await choose(page, -30);
  await page.reload();
  await ready(page);
  await tap(page, "Settings");
  await expect(dimmed(page)).toHaveAttribute("aria-pressed", "true");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.3);
});

test("the keyboard: Enter on Dim chooses it, and a race dims at 30%", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await page.locator('#settings [data-tint="-30"]').focus();
  await page.keyboard.press("Enter");
  await expect(dimmed(page)).toHaveAttribute("aria-pressed", "true");
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.look).toBe("dim");
  expect((await tint(page)).alpha).toBe(0.3);
});

test("from the pause menu: set to Tint and resume, and the tint shows at once", async ({
  page,
}) => {
  await open(page);
  await choose(page, 30);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
  await tintTo(page, 30);
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.3);
});

test("kept: Tint survives a reload, in Settings and in the race", async ({ page }) => {
  await open(page);
  await choose(page, 30);
  await page.reload();
  await ready(page);
  await tap(page, "Settings");
  await expect(chosen(page, 30)).toHaveAttribute("aria-pressed", "true");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.3);
});

test("never changes the race: the same drive takes the same time at Off, at Tint and at Dim", async ({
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
  await choose(page, 30);
  await race(page, "Short loop", 1);
  expect(await timeOf()).toBe(off);
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Menu");
  await choose(page, -30);
  await race(page, "Short loop", 1);
  expect(await timeOf()).toBe(off);
});
