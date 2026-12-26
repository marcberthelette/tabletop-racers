// A jump in the real game (spec 32-04): the flight and keeping its track.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { hold, ready, skipCountdown, tap, tapId } from "./helpers.js";

/** A lap that drives north from its start straight into a jump. */
const tiles = [
  [1, 4, "startFinish", 0],
  [1, 1, "jump", 0],
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "curve", 90],
  [3, 1, "straight", 0],
  [3, 2, "straight", 0],
  [3, 3, "straight", 0],
  [3, 4, "straight", 0],
  [3, 5, "curve", 180],
  [2, 5, "straight", 90],
  [1, 5, "curve", 270],
].map(([x, y, type, rotation]) => ({ x, y, type, rotation }));
const CODE = String(writeCode({ cols: 12, rows: 8, tiles }, "laps"));

/**
 * Hold the gas until the car is this far through a jump, then what is drawn at the next frame.
 * @param {import("@playwright/test").Page} page
 */
const flyTo = (page, share) =>
  page.evaluate(async (least) => {
    const gas = { left: false, right: false, gas: true, brake: false };
    const game = window.__game;
    for (let i = 0; i < 600 && !(game.state().air >= least); i++) game.step(gas);
    const { air } = game.state();
    const { next } = game.race().state;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return { air, next, lift: game.scene().lift, layers: game.scene().layers };
  }, share);

test("flight, link and keep: a jump track from a link races, the car bigger in the air, and stays", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);

  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  expect(await page.evaluate(() => window.__game.scene().lift)).toBeCloseTo(1, 5);
  const up = await flyTo(page, 0.3);
  expect(up.air).toBeGreaterThanOrEqual(0.3);
  expect(up.layers.at(-1)).toBe("air");
  expect(up.lift).toBeGreaterThan(1.1);
  // Down again, the car is its own size and the jump has counted.
  await page.evaluate(() => {
    const gas = { left: false, right: false, gas: true, brake: false };
    for (let i = 0; i < 120 && window.__game.state().air > 0; i++) window.__game.step(gas);
  });
  await expect.poll(() => page.evaluate(() => window.__game.scene().lift)).toBeCloseTo(1, 5);
  expect(await page.evaluate(() => window.__game.race().state.next)).toBeGreaterThan(up.next);

  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});
