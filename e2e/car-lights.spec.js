// Lights on the car (spec 24-01): white lamps at the nose and red at the tail on every car but the
// flat blue leaderboard ghost.
import { expect, test } from "@playwright/test";
import { open, ready, race, skipCountdown, tap } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
/** The lamps are painted in the car's top file, so a car drawn from it has them. */
const lit = (art) => art.map((a) => a.file).includes("top");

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
  expect(now.opponentArt).toHaveLength(3);
  for (const art of [now.carArt, ...now.opponentArt]) expect(lit(art)).toBe(true);
  expect(problems).toEqual([]);
});

test("leaderboard ghost: drawn with no lamp or rim", async ({ page }) => {
  await open(page);
  await race(page, "Short loop", 1);
  const now = await scene(page);
  expect(lit(now.carArt)).toBe(true);
  // One flat silhouette in the ghost's blue.
  expect(now.rivalArt).toEqual([{ file: "silhouette", tint: now.rivalColour }]);
});

test("Car screen: the large picture and each pattern button show the lamps", async ({ page }) => {
  await open(page);
  await tap(page, "Account");
  await tap(page, "Themes");
  const pictures = page.locator("#car-preview > svg, #car-pattern button > svg");
  await expect(pictures).toHaveCount(5);
  for (const picture of await pictures.all()) {
    await expect(picture.locator('rect[fill="#ff1f1f"]')).toHaveCount(2);
    await expect(picture.locator('rect[x="-0.075"][fill="#ffffff"]')).toHaveCount(1);
  }
});
