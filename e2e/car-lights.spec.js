// Lights on the car (spec 24-01): white lamps at the nose and red at the tail on every car but the
// flat blue leaderboard ghost.
import { expect, test } from "@playwright/test";
import { open, ready, race, skipCountdown, tap } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
const lamps = (parts) => parts.filter((p) => p.lamp);
const colours = (parts) => lamps(parts).map((p) => p.colour);

test("every car: the player's and the computer's are drawn with white and red lamps", async ({
  page,
}) => {
  const problems = await open(page);
  await page.evaluate(() =>
    localStorage.setItem(
      "tabletop-racers:settings",
      JSON.stringify({ v: 1, opponents: 3, level: "medium" }),
    ),
  );
  await page.reload();
  await ready(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  const now = await scene(page);
  expect(now.opponentParts).toHaveLength(3);
  for (const parts of [now.carParts, ...now.opponentParts]) {
    expect(lamps(parts)).toHaveLength(8);
    expect(colours(parts)).toContain(0xffffff);
    expect(colours(parts)).toContain(0xff1f1f);
  }
  expect(problems).toEqual([]);
});

test("leaderboard ghost: drawn with no lamp or rim", async ({ page }) => {
  await open(page);
  await race(page, "Short loop", 1);
  const now = await scene(page);
  expect(lamps(now.carParts)).toHaveLength(8);
  expect(now.rivalParts.length).toBeGreaterThan(0);
  expect(lamps(now.rivalParts)).toEqual([]);
  expect(now.rivalParts).toEqual(now.carParts.filter((p) => !p.lamp));
});

test("Car screen: the large picture and each pattern button show the lamps", async ({ page }) => {
  await open(page);
  await tap(page, "Account");
  await tap(page, "Car");
  const pictures = page.locator("#car svg");
  await expect(pictures).toHaveCount(5);
  for (const picture of await pictures.all()) {
    await expect(picture.locator('rect[fill="#ff1f1f"]')).toHaveCount(2);
    await expect(picture.locator('rect[x="-0.075"][fill="#ffffff"]')).toHaveCount(1);
  }
});
