// The Race screen's one coloured Race button, naming what it will start.
import { expect, test } from "@playwright/test";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, pick, pickLaps, KITCHEN } from "./helpers.js";

const go = (page) => page.locator("#go");
const screen = (page) => page.evaluate(() => window.__game.screen());
const entry = (name, tiles = KITCHEN.tiles) =>
  JSON.stringify({
    version: 1,
    name,
    mode: "laps",
    cols: SHORT_LOOP.cols,
    rows: SHORT_LOOP.rows,
    tiles,
  });

/** Put saved tracks in storage and load the game again, as a player coming back would. */
async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}

test("obvious: Race is filled, at the bottom right, and names the choice", async ({ page }) => {
  await open(page);
  const { width, height } = page.viewportSize();
  const box = await go(page).boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.x + box.width).toBeLessThanOrEqual(width);
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(box.x).toBeGreaterThan(width / 2);
  expect(box.y).toBeGreaterThan(height / 2);
  expect(await go(page).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
    "rgba(0, 0, 0, 0)",
  );
  await expect(go(page)).toContainText("▶ Race");
  await expect(page.getByRole("button", { name: "Race, Short loop, 3 laps" })).toBeVisible();
});

test("follows the choice: Long loop with 1 lap, then 2", async ({ page }) => {
  await open(page);
  await pick(page, "Long loop");
  await pickLaps(page, 1);
  await expect(go(page)).toHaveAttribute("aria-label", "Race, Long loop, 1 lap");
  await pickLaps(page, 2);
  await expect(go(page)).toHaveAttribute("aria-label", "Race, Long loop, 2 laps");
});

test("long name: the title is one line, cut with an ellipsis, inside the screen", async ({
  page,
}) => {
  await open(page);
  const name = "Wonky Wobbly Waffle Voyage";
  await seed(page, { "tabletop-racers:track:long": entry(name) });
  await page.setViewportSize({ width: 568, height: 320 });
  await pick(page, name);
  const title = await page.locator("#name-value").evaluate((el) => {
    const s = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      lines: Math.round(box.height / parseFloat(s.fontSize)),
      ellipsis: s.textOverflow,
      inside: box.right <= innerWidth,
    };
  });
  expect(title).toEqual({ lines: 1, ellipsis: "ellipsis", inside: true });
  await expect(page.getByRole("button", { name: `Race, ${name}, 3 laps` })).toBeVisible();
});

test("no double tap through: two quick taps on Menu never start a race", async ({ page }) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  // The finish panel ignores taps for 300 ms; the double tap comes after that.
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const down = () => new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" });
    const menu = [...document.querySelectorAll("#finish [data-to-menu]")][0];
    menu.dispatchEvent(down());
    // The second tap lands where Race now is.
    document.getElementById("go").dispatchEvent(down());
  });
  await expect.poll(() => screen(page)).toBe("menu");
  await page.waitForTimeout(400);
  expect(await screen(page)).toBe("menu");
});

test("starts the race on the chosen track and laps", async ({ page }) => {
  await open(page);
  await pick(page, "Long loop");
  await pickLaps(page, 2);
  await tap(page, "Race");
  await expect.poll(() => screen(page)).toBe("race");
  expect(await page.evaluate(() => window.__game.race().state.laps)).toBe(2);
  expect(await page.evaluate(() => window.__game.race().path.length)).toBe(36);
});

test("the secondary button is plainer than Race: Track Builder is at least 44 tall, outlined, not filled", async ({
  page,
}) => {
  await open(page);
  const button = page.getByRole("button", { name: "Track Builder", exact: true });
  expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(await button.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0)",
  );
});

test("builder matches: its Race has the menu's colour and label", async ({ page }) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast") });
  const menuColour = await go(page).evaluate((el) => getComputedStyle(el).backgroundColor);
  await pick(page, "Sticky Toast");
  await tap(page, "Track Builder");
  const build = page.locator("#build-race");
  await expect(build).toBeEnabled();
  await expect(build).toContainText("▶ Race");
  expect(await build.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(menuColour);
  await expect(page.getByRole("button", { name: "Race", exact: true })).toBeVisible();
});
