// Boost flames: two puffs at the back of the player's car while it has a boost (spec 06-03).
import { expect, test } from "@playwright/test";
import { STILL, strength } from "../src/render/flames.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, tap, wait } from "./helpers.js";

const flames = (page) => page.evaluate(() => window.__game.scene().flames);
const objects = (page) => page.evaluate(() => window.__game.scene().objects);
/** Through the countdown, then a boost of `boost` steps, with the car standing where it is. */
const boosted = (page, boost) =>
  page.evaluate((n) => {
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    r.state.car.boost = n;
  }, boost);

test("flames show: a boost draws two puffs behind the car, at its back, in the way it points", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page);
  await boosted(page, 60);
  await wait(page);
  const f = await flames(page);
  expect(f).toMatchObject({ shown: true, count: 2 });
  expect(f.strength).toBeGreaterThan(0);
  const car = await page.evaluate(() => window.__game.state());
  expect([f.x, f.y, f.heading]).toEqual([car.x, car.y, car.heading]);
  const layers = await page.evaluate(() => window.__game.scene().layers);
  // Only the gates the car drives under are above it (spec 36-06).
  expect(layers.slice(-3)).toEqual(["flames", "car", "gates"]);
  expect(problems).toEqual([]);
});

test("gone with the boost: after 60 steps the flames are gone, and so is boost", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await boosted(page, 60);
  await wait(page);
  expect((await flames(page)).shown).toBe(true);
  await page.evaluate(() => {
    for (let i = 0; i < 60; i++) window.__game.step(null);
  });
  await wait(page);
  expect((await page.evaluate(() => window.__game.drift())).boost).toBe(0);
  expect((await flames(page)).shown).toBe(false);
});

test("a fall clears them in the same frame", async ({ page }) => {
  await open(page);
  await race(page);
  await boosted(page, 60);
  await page.evaluate(() => {
    Object.assign(window.__game.race().state.car, { x: -3, y: -3 });
    window.__game.step(null);
  });
  await wait(page);
  expect((await flames(page)).shown).toBe(false);
});

test("reduced motion: the flames are a steady glow, the same in two frames in a row", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await race(page);
  // The game runs on in real time: a boost long enough to outlast a slow machine's frames.
  await boosted(page, 3600);
  await wait(page);
  const a = await flames(page);
  await page.evaluate(() => window.__game.step(null));
  await page.evaluate(() => {
    for (let i = 0; i < 9; i++) window.__game.step(null);
  });
  await wait(page);
  const b = await flames(page);
  expect([a.shown, b.shown]).toEqual([true, true]);
  expect(a.strength).toBe(STILL);
  expect(b.strength).toBe(STILL);
});

test("the flicker never flashes more than 3 times a second: its pattern changes every 10 steps or more", () => {
  const seen = [];
  for (let t = 0; t < 600; t++) seen.push(strength(t, false));
  const changes = [];
  for (let t = 1; t < seen.length; t++) if (seen[t] !== seen[t - 1]) changes.push(t);
  // A flash is one change up and one down: at 60 steps a second, 3 flashes means 20 steps apart.
  for (let i = 2; i < changes.length; i++)
    expect(changes[i] - changes[i - 2]).toBeGreaterThanOrEqual(20);
  expect(new Set(seen).size).toBe(2);
  expect(Math.min(...seen)).toBeGreaterThan(0);
  expect(strength(5, true)).toBe(STILL);
  expect(strength(5, false)).toBe(strength(5, false));
});

test("not on the ghost: with a ghost beside a boosted car, there is one pair of puffs, on the car", async ({
  page,
}) => {
  await open(page);
  await race(page, "Short loop", 1);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Race again");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await page.evaluate(() => {
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 120; i++)
      window.__game.step({ left: false, right: false, gas: true, brake: false });
    // Standing still, so the car does not move between the frame and the reading.
    Object.assign(r.state.car, { boost: 60, speed: 0, vx: 0, vy: 0 });
  });
  await wait(page);
  const info = await page.evaluate(() => ({
    ...window.__game.scene(),
    ghost: window.__game.ghost(),
  }));
  expect(info.ghostVisible).toBe(true);
  expect(info.flames.count).toBe(2);
  const car = await page.evaluate(() => window.__game.state());
  expect([info.flames.x, info.flames.y]).toEqual([car.x, car.y]);
  expect([info.ghost.x, info.ghost.y]).not.toEqual([car.x, car.y]);
});

test("no new objects: after the first boost, many more draw nothing new", async ({ page }) => {
  await open(page);
  await race(page);
  await boosted(page, 60);
  await wait(page);
  const before = await objects(page);
  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => {
      window.__game.race().state.car.boost = 60;
      for (let n = 0; n < 30; n++) window.__game.step(null);
    });
    await wait(page);
    expect(await objects(page)).toBe(before);
  }
});

test("pausing freezes them: the flames stay as they are, and go on when the race resumes", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await boosted(page, 200);
  await wait(page);
  await tap(page, "Pause");
  await expect(page.locator("#paused")).toBeVisible();
  await wait(page);
  const frozen = await flames(page);
  await wait(page, 10);
  expect(await flames(page)).toEqual(frozen);
  expect(frozen.shown).toBe(true);
  await tap(page, "Resume");
  await expect(page.locator("#paused")).toBeHidden();
  await page.evaluate(() => {
    for (let i = 0; i < 20; i++) window.__game.step(null);
  });
  await wait(page);
  expect((await flames(page)).shown).toBe(true);
});
