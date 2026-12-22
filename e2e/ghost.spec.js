// The ghost of the best run: a see-through car that replays it (spec 04-01).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { KITCHEN, open, race, tap, wait, pick } from "./helpers.js";

/** Short loop's ghost at 1 lap, kept under its code (spec 10-03). */
const SHORT_GHOST = `tabletop-racers:ghost:${writeCode(SHORT_LOOP, "laps")}:laps:1`;

const ghost = (page) => page.evaluate(() => window.__game.ghost());
const scene = (page) => page.evaluate(() => window.__game.scene());
const ghostKeys = (page) =>
  page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":ghost:")));

/** Step the race the way the game does, so the run is recorded: through the countdown to "Go". */
const toGo = (page) =>
  page.evaluate(() => {
    while (window.__game.race().state.phase === "countdown") window.__game.step(null);
  });
/** Drive a race to its finish with the test driver, recorded. */
const finish = (page) =>
  page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
/** Step with nothing held: the player's car waits where it is. */
const idle = (page, n) =>
  page.evaluate((count) => {
    for (let i = 0; i < count; i++) window.__game.step(null);
  }, n);

/** A 1-lap Short loop finished, then Race again, at "Go". */
async function again(page) {
  await race(page, "Short loop", 1);
  await toGo(page);
  await finish(page);
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Race again");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await toGo(page);
}

test("no ghost the first time: nothing is drawn on a track never finished", async ({ page }) => {
  const problems = await open(page);
  await race(page, "Short loop", 1);
  await toGo(page);
  await idle(page, 120);
  await wait(page);
  expect(await ghost(page)).toBeNull();
  expect((await scene(page)).ghostVisible).toBe(false);
  expect(problems).toEqual([]);
});

test("seen on a phone: after a finish, the ghost is drawn and moves while the car waits", async ({
  page,
}) => {
  const problems = await open(page);
  await again(page);
  const start = await page.evaluate(() => structuredClone(window.__game.race().state.car));
  await wait(page);
  const first = await ghost(page);
  expect(first).not.toBeNull();
  await idle(page, 240);
  await wait(page);
  const later = await ghost(page);
  expect(later).not.toBeNull();
  expect(Math.hypot(later.x - first.x, later.y - first.y)).toBeGreaterThan(0.5);
  expect((await scene(page)).ghostVisible).toBe(true);
  expect((await scene(page)).layers).toEqual([
    "floor",
    "table",
    "track",
    "props",
    "rival",
    "ghost",
    "flames",
    "car",
  ]);
  // The player's car has not moved, and no time or lap changed because of the ghost.
  const now = await page.evaluate(() => structuredClone(window.__game.race().state.car));
  expect([now.x, now.y]).toEqual([start.x, start.y]);
  expect(await page.evaluate(() => window.__game.race().state.lap)).toBe(0);
  expect(problems).toEqual([]);
});

test("pause freezes it, and it goes on from where it stopped", async ({ page }) => {
  await open(page);
  await again(page);
  await idle(page, 200);
  await tap(page, "Pause");
  await wait(page);
  const frozen = await ghost(page);
  await wait(page, 30);
  expect(await ghost(page)).toEqual(frozen);
  await tap(page, "Resume");
  await expect.poll(async () => (await ghost(page))?.x).not.toBe(frozen.x);
});

test("it is gone after its finish", async ({ page }) => {
  await open(page);
  await again(page);
  const time = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)).time,
    SHORT_GHOST,
  );
  await idle(page, time + 10);
  await wait(page);
  expect(await ghost(page)).toBeNull();
  expect((await scene(page)).ghostVisible).toBe(false);
});

test("not in a test drive: finishing from the builder saves no ghost", async ({ page }) => {
  await open(page);
  await page.evaluate((track) => {
    localStorage.setItem(
      "tabletop-racers:track:k",
      JSON.stringify({ version: 1, name: "Sticky Toast", mode: "laps", ...track }),
    );
  }, KITCHEN);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await pick(page, "Sticky Toast");
  await tap(page, "Track Builder");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await toGo(page);
  await finish(page);
  await expect(page.locator("#finish")).toBeVisible();
  expect(await ghostKeys(page)).toEqual([]);
});

test("kept on this phone: a finish saves one ghost entry, and a reload still has it", async ({
  page,
}) => {
  await open(page);
  await race(page, "Short loop", 1);
  await toGo(page);
  await finish(page);
  // The game saves from its frame loop, when it sees the race is over.
  await expect(page.locator("#finish")).toBeVisible();
  expect(await ghostKeys(page)).toEqual([SHORT_GHOST]);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await race(page, "Short loop", 1);
  await toGo(page);
  await wait(page);
  expect(await ghost(page)).not.toBeNull();
});
