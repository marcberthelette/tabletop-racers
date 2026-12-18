// The car's look (spec 13-01): drawn from the look kept on the phone, in the menu, in a race and on the
// player's own ghost. Nothing here changes how the car drives.
import { expect, test } from "@playwright/test";
import { TOY_CAR, makeCar } from "../src/game/cars.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, wait } from "./helpers.js";

const SETTINGS = "tabletop-racers:settings";
const VIOLET = { primary: "violet", secondary: "yellow", pattern: "cross" };

const scene = (page) => page.evaluate(() => window.__game.scene());
const parts = async (page) => (await scene(page)).carParts;

/** Open the game with a look already kept on the phone (or none): set it, then load again, as a player's phone has it. */
async function openWith(page, look) {
  const problems = await open(page);
  if (look !== undefined) {
    await page.evaluate(
      ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
      [SETTINGS, { v: 1, look }],
    );
    await page.reload();
    await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  }
  return problems;
}

test("default: a phone with no look keeps the red car with the white stripe", async ({ page }) => {
  const problems = await openWith(page);
  expect(await parts(page)).toEqual(TOY_CAR.parts);
  await race(page);
  await skipCountdown(page);
  expect(await parts(page)).toEqual(TOY_CAR.parts);
  expect(problems).toEqual([]);
});

test("in the menu and in the race: the kept look is the car", async ({ page }) => {
  const problems = await openWith(page, VIOLET);
  expect(await parts(page)).toEqual(makeCar(VIOLET).parts);
  await race(page);
  await skipCountdown(page);
  expect(await parts(page)).toEqual(makeCar(VIOLET).parts);
  expect(problems).toEqual([]);
});

test("kept: the same look shows after the page is loaded again", async ({ page }) => {
  await openWith(page, { primary: "green", secondary: "black", pattern: "double" });
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  const green = makeCar({ primary: "green", secondary: "black", pattern: "double" }).parts;
  expect(await parts(page)).toEqual(green);
  await race(page);
  await skipCountdown(page);
  expect(await parts(page)).toEqual(green);
});

test("bad value: an unknown word reads as today's for that part alone", async ({ page }) => {
  const problems = await openWith(page, { primary: "blue", secondary: "pink", pattern: "cross" });
  expect(await parts(page)).toEqual(
    makeCar({ primary: "blue", secondary: "white", pattern: "cross" }).parts,
  );
  expect(problems).toEqual([]);
});

test("own ghost: the best run's ghost is the same car at 40% opacity", async ({ page }) => {
  await openWith(page, VIOLET);
  await race(page, "Short loop", 1);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Race again");
  await skipCountdown(page);
  await wait(page);
  await expect.poll(async () => (await scene(page)).ghostVisible, { timeout: 30000 }).toBe(true);
  const now = await scene(page);
  expect(now.carParts).toEqual(makeCar(VIOLET).parts);
  expect(now.ghostAlpha).toBe(0.4);
});

test("board ghost: still the flat light blue, whatever the look", async ({ page }) => {
  await openWith(page, VIOLET);
  expect((await scene(page)).rivalColour).toBe(0x4fc3f7);
});
