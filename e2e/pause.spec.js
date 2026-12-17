// The pause menu asks before Restart and Menu, opens the track's board and switches the ghost
// (spec 09-04). The board tests use Egg cup on the real test server, each with its own laps.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { TEST_WORLD } from "../tests/worlds.js";
import { hold, open as openGame, race, tap } from "./helpers.js";

const API = "http://127.0.0.1:4174";
const PIN = "402913";
const TOUCH = { pointerType: "touch", isPrimary: true };

/** Open the game talking to the test server. @param {import("@playwright/test").Page} page */
async function open(page) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}

/** Turn Sync on from the menu. @param {import("@playwright/test").Page} page */
async function syncOn(page) {
  await tap(page, "Settings");
  const { name } = await page.evaluate(() => window.__game.account());
  await tap(page, name);
  await tap(page, "Sync");
  await page.locator("#pin-new").fill(PIN);
  await tap(page, "Start Sync");
  await expect.poll(() => page.evaluate(() => window.__game.account().token)).toBeTruthy();
  await tap(page, "Back");
  await tap(page, "Back");
}

/** Step the race on screen to a little past "Go". @param {import("@playwright/test").Page} page */
const reachGo = (page) =>
  page.evaluate(() => {
    while (window.__game.race().state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 30; i++) window.__game.step(null);
  });

/** Drive the race on screen to its finish, after a wait (steps at the start) that differs each time. */
async function drive(page, wait = Math.floor(Math.random() * 40)) {
  await page.evaluate(
    ([source, wait]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      while (r.state.phase === "countdown") window.__game.step(null);
      for (let i = 0; i < wait; i++) window.__game.step(null);
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    },
    [autopilot.toString(), wait],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

/** Answer the question on screen: its main button, or Cancel. */
async function answer(page, yes) {
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator(yes ? "#confirm-ok" : "#confirm-cancel").dispatchEvent("pointerdown", TOUCH);
}

const scene = (page) => page.evaluate(() => window.__game.scene());
const paused = (page) => page.evaluate(() => window.__game.paused());
const phase = (page) => page.evaluate(() => window.__game.race().state.phase);
const screen = (page) => page.evaluate(() => window.__game.screen());
const label = (page) => page.locator("#pause-ghost").textContent();
const owed = (page) => page.evaluate(() => window.__game.account().owed);
const tries = async (page) => Object.values(await owed(page)).reduce((a, b) => a + b, 0);

/** A 1-lap Short loop finished (own ghost saved), then raced again, at "Go", paused. */
async function withOwnGhost(page) {
  await race(page, "Short loop", 1);
  await drive(page, 100);
  await tap(page, "Race again");
  await expect.poll(() => screen(page)).toBe("race");
  await reachGo(page);
  await tap(page, "Pause");
  await expect(page.locator("#paused")).toBeVisible();
}

/** Open Egg cup's board from the pause menu, after a time of the player's own is on it. */
async function boardFromPause(page, laps) {
  await open(page);
  await syncOn(page);
  await race(page, "Egg cup", laps);
  await drive(page);
  await expect(page.locator("#finish-board")).toBeVisible();
  await tap(page, "Race again");
  await expect.poll(() => screen(page)).toBe("race");
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Leaderboard");
  await expect(page.locator("#board")).toBeVisible();
}

test("Restart asks: Cancel changes nothing and counts no try, Restart starts the race and counts one", async ({
  page,
}) => {
  await open(page);
  await syncOn(page);
  await race(page, "Egg cup", 1);
  await reachGo(page);
  await tap(page, "Pause");
  const time = await page.locator("#timer").textContent();
  await tap(page, "Restart");
  await expect(page.locator("#confirm-text")).toHaveText("Restart this race?");
  await answer(page, false);
  await expect(page.locator("#confirm")).toBeHidden();
  await expect(page.locator("#paused")).toBeVisible();
  expect(await paused(page)).toBe(true);
  expect(await phase(page)).toBe("racing");
  expect(await page.locator("#timer").textContent()).toBe(time);
  expect(await tries(page)).toBe(0);

  await tap(page, "Restart");
  await answer(page, true);
  await expect(page.locator("#paused")).toBeHidden();
  expect(await phase(page)).toBe("countdown");
  expect(await tries(page)).toBe(1);
});

test("Menu asks: Cancel stays on the pause panel, Leave goes to the menu and counts one try", async ({
  page,
}) => {
  await open(page);
  await syncOn(page);
  await race(page, "Egg cup", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await expect(page.locator("#confirm-text")).toHaveText("Leave the race?");
  await answer(page, false);
  await expect(page.locator("#paused")).toBeVisible();
  expect(await screen(page)).toBe("race");
  expect(await tries(page)).toBe(0);

  await tap(page, "Menu");
  await answer(page, true);
  await expect.poll(() => screen(page)).toBe("menu");
  expect(await tries(page)).toBe(1);
});

test("Escape on the question is Cancel and Enter on its button asks once", async ({ page }) => {
  await openGame(page);
  await race(page, "Short loop", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Restart");
  await expect(page.locator("#confirm")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.locator("#confirm")).toBeHidden();
  await expect(page.locator("#paused")).toBeVisible();
  expect(await phase(page)).toBe("racing");
});

test("Resume never asks, and the finish panel never asks", async ({ page }) => {
  await openGame(page);
  await race(page, "Short loop", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Resume");
  await expect(page.locator("#paused")).toBeHidden();
  await expect(page.locator("#confirm")).toBeHidden();
  expect(await paused(page)).toBe(false);

  await drive(page);
  await tap(page, "Race again");
  await expect.poll(() => screen(page)).toBe("race");
  await expect(page.locator("#confirm")).toBeHidden();
  await drive(page);
  await tap(page, "Menu");
  await expect.poll(() => screen(page)).toBe("menu");
  await expect(page.locator("#confirm")).toBeHidden();
});

test("the leaderboard from the pause menu: the same race is still there after Back", async ({
  page,
}) => {
  await boardFromPause(page, 1);
  await expect(page.locator("#board-title")).toHaveText("Leaderboard - Egg cup - 1 lap");
  await expect(page.locator("#paused")).toBeHidden();
  await tap(page, "Back");
  await expect(page.locator("#board")).toBeHidden();
  await expect(page.locator("#paused")).toBeVisible();
  expect(await paused(page)).toBe(true);
  expect(await phase(page)).toBe("racing");
  await tap(page, "Resume");
  await expect(page.locator("#paused")).toBeHidden();
});

test("no Leaderboard and no Ghost button in a race with neither (a test world keeps none)", async ({
  page,
}) => {
  await openGame(page);
  await page.evaluate((world) => window.__game.useWorld(world), TEST_WORLD);
  await race(page, "Short loop", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await expect(page.locator("#pause-board")).toBeHidden();
  await expect(page.locator("#pause-ghost")).toBeHidden();
});

test("Race its ghost from the pause board asks; Cancel keeps the board, Restart races that ghost and shows its name", async ({
  page,
}) => {
  await boardFromPause(page, 2);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-rows li button").first().dispatchEvent("pointerdown", TOUCH);
  await expect(page.locator("#board-race")).toBeEnabled();
  await page.locator("#board-race").dispatchEvent("pointerdown", TOUCH);
  await expect(page.locator("#confirm-text")).toHaveText("Restart this race?");
  await answer(page, false);
  await expect(page.locator("#board")).toBeVisible();
  await expect(page.locator("#board-race")).toBeEnabled();
  expect(await page.evaluate(() => window.__game.boardGhost())).toBeNull();
  expect(await phase(page)).toBe("racing");

  await page.locator("#board-race").dispatchEvent("pointerdown", TOUCH);
  await answer(page, true);
  await expect.poll(() => phase(page)).toBe("countdown");
  await expect(page.locator("#board")).toBeHidden();
  await expect(page.locator("#paused")).toBeHidden();
  const { name } = await page.evaluate(() => window.__game.boardGhost());
  await reachGo(page);
  await expect.poll(() => page.evaluate(() => window.__game.rival())).not.toBeNull();
  await tap(page, "Pause");
  expect(await label(page)).toBe(`Ghost: ${name}`);
});

test("one ghost: with a board ghost raced, only it is drawn, not the player's own", async ({
  page,
}) => {
  await boardFromPause(page, 3);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-rows li button").first().dispatchEvent("pointerdown", TOUCH);
  await page.locator("#board-race").dispatchEvent("pointerdown", TOUCH);
  await answer(page, true);
  await expect.poll(() => phase(page)).toBe("countdown");
  await reachGo(page);
  await expect.poll(async () => (await scene(page)).rivalVisible).toBe(true);
  expect((await scene(page)).ghostVisible).toBe(false);
  expect(await page.evaluate(() => window.__game.ghost())).toBeNull();

  // Off hides the board ghost too, with the player's car standing still, and On brings it back.
  await tap(page, "Pause");
  await tap(page, /^Ghost: (?!Off)/);
  expect(await label(page)).toBe("Ghost: Off");
  await tap(page, "Resume");
  await expect.poll(async () => (await scene(page)).rivalVisible).toBe(false);
  await tap(page, "Pause");
  await tap(page, "Ghost: Off");
  await tap(page, "Resume");
  await expect.poll(async () => (await scene(page)).rivalVisible).toBe(true);
});

test("Ghost off hides the ghost, keeps recording, and is kept across races and a reload", async ({
  page,
}) => {
  await openGame(page);
  await withOwnGhost(page);
  expect(await label(page)).toBe("Ghost: Best time");
  await tap(page, "Ghost: Best time");
  expect(await label(page)).toBe("Ghost: Off");
  await tap(page, "Resume");
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) window.__game.step(null);
  });
  await expect.poll(async () => (await scene(page)).ghostVisible).toBe(false);
  expect(await page.evaluate(() => window.__game.ghost())).toBeNull();

  // Still recorded and saved: this run is faster than the first (which waited longer at the start).
  await drive(page, 0);
  await expect(page.locator("#new-best")).toBeVisible();

  await tap(page, "Race again");
  await expect.poll(() => screen(page)).toBe("race");
  await reachGo(page);
  expect((await scene(page)).ghostVisible).toBe(false);
  await tap(page, "Pause");
  expect(await label(page)).toBe("Ghost: Off");

  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await race(page, "Short loop", 1);
  await reachGo(page);
  await tap(page, "Pause");
  expect(await label(page)).toBe("Ghost: Off");

  await tap(page, "Ghost: Off");
  expect(await label(page)).toBe("Ghost: Best time");
  await tap(page, "Resume");
  await page.evaluate(() => {
    for (let i = 0; i < 40; i++) window.__game.step(null);
  });
  await expect.poll(async () => (await scene(page)).ghostVisible).toBe(true);
});

test("picking a ghost from the pause board turns the ghost on again", async ({ page }) => {
  await boardFromPause(page, 4);
  await tap(page, "Back");
  await tap(page, "Ghost: Best time");
  expect(await label(page)).toBe("Ghost: Off");
  await tap(page, "Leaderboard");
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-rows li button").first().dispatchEvent("pointerdown", TOUCH);
  await page.locator("#board-race").dispatchEvent("pointerdown", TOUCH);
  await answer(page, true);
  await expect.poll(() => phase(page)).toBe("countdown");
  await reachGo(page);
  await expect.poll(async () => (await scene(page)).rivalVisible).toBe(true);
  await tap(page, "Pause");
  const { name } = await page.evaluate(() => window.__game.boardGhost());
  expect(await label(page)).toBe(`Ghost: ${name}`);
});
