// Drifting: a held turn at speed slides and leaves faint tyre marks that fade (spec 06-01).
import { expect, test } from "@playwright/test";
import { BREAKFAST } from "../src/game/worlds.js";
import { open, race, wait } from "./helpers.js";

const drift = (page) => page.evaluate(() => window.__game.drift());
const scene = (page) => page.evaluate(() => window.__game.scene());
/** The same table with the same grip everywhere, so a flat out car stays at top speed. */
const flat = { ...BREAKFAST, surface: { ...BREAKFAST.surface, offRoad: BREAKFAST.surface.road } };

/** Through the countdown, then the car at top speed in the middle of the table, heading east. */
async function atSpeed(page) {
  await open(page);
  await page.evaluate((world) => window.__game.useWorld(world), flat);
  await race(page);
  await page.evaluate(() => {
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    Object.assign(r.state.car, { x: 2.5, y: 2.5, heading: Math.PI / 2, speed: 3, vx: 3, vy: 0 });
  });
}
/**
 * Hold full right and gas for `n` steps, and say how the car is at the end. Read in the same
 * call: a slow page runs its own idle steps between two calls, and the hold fades.
 */
const turn = (page, n) =>
  page.evaluate((count) => {
    for (let i = 0; i < count; i++) {
      window.__game.step({ left: false, right: true, gas: true, brake: false });
    }
    return window.__game.drift();
  }, n);
const coast = (page, n) =>
  page.evaluate((count) => {
    for (let i = 0; i < count; i++) {
      window.__game.step({ left: false, right: false, gas: false, brake: false });
    }
  }, n);

test("marks: a held turn at speed slides, tyre marks are drawn, and they are gone 2 seconds later", async ({
  page,
}) => {
  const problems = await open(page);
  await atSpeed(page);
  expect((await drift(page)).marks).toBe(0);
  const sliding = await turn(page, 30);
  expect(sliding, JSON.stringify(sliding)).toMatchObject({ sliding: true });
  expect(sliding.marks).toBeGreaterThan(0);
  await wait(page);
  expect((await scene(page)).marks).toBeGreaterThan(0);
  // Let go and wait out the 2 seconds of the race's own clock: every dash is gone.
  await coast(page, 130);
  await wait(page);
  expect((await drift(page)).marks).toBe(0);
  expect((await scene(page)).marks).toBe(0);
  expect(problems).toEqual([]);
});

test("no new objects: after the first drift the number of drawn objects stays the same", async ({
  page,
}) => {
  await atSpeed(page);
  await wait(page);
  const before = (await scene(page)).objects;
  await turn(page, 40);
  await wait(page);
  expect((await scene(page)).objects).toBe(before);
  await coast(page, 20);
  await turn(page, 40);
  await wait(page);
  expect((await scene(page)).objects).toBe(before);
});

test("a gentle drive leaves no marks", async ({ page }) => {
  await open(page);
  await race(page);
  await page.evaluate(() => {
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 200; i++)
      window.__game.step({ gas: true, left: i % 40 < 3, right: false, brake: false });
  });
  expect((await drift(page)).marks).toBe(0);
});

test("boost: a long slide earns a boost the test hook counts down from 60 to 0", async ({
  page,
}) => {
  await atSpeed(page);
  expect((await drift(page)).boost).toBe(0);
  // Slide for a good second, then go straight: the slide ends at speed and pays a boost.
  const held = await turn(page, 60);
  expect(held.sliding).toBe(true);
  // Read in the same call: a slow page runs its own idle steps between two calls.
  const counted = await page.evaluate(() => {
    const go = { left: false, right: false, gas: true, brake: false };
    for (let i = 0; i < 200 && window.__game.drift().sliding; i++) window.__game.step(go);
    const earned = window.__game.drift().boost;
    for (let i = 0; i < 59; i++) window.__game.step(go);
    return { earned, left: window.__game.drift().boost };
  });
  expect(counted).toEqual({ earned: 60, left: 1 });
  await coast(page, 1);
  expect((await drift(page)).boost).toBe(0);
});
