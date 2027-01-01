// Playing on a PC: a desktop browser with a mouse and no touch screen, set inside this file so the
// Playwright configuration stays as it is (A-018). Both projects run these, WebKit included.
import { expect, test } from "@playwright/test";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import {
  frames,
  open,
  race,
  skipCountdown,
  state,
  tap,
  wait,
  KITCHEN,
  newTrack,
  ready,
  toHome,
  openBuilder,
  openInBuilder,
  leaveBuilder,
} from "./helpers.js";

test.use({
  hasTouch: false,
  isMobile: false,
  viewport: { width: 1100, height: 620 },
  deviceScaleFactor: 1,
});

const paused = (page) => page.evaluate(() => window.__game.paused());
const screen = (page) => page.evaluate(() => window.__game.screen());
const held = (page) => page.evaluate(() => window.__game.controls());
const entry = (name) =>
  JSON.stringify({
    version: 1,
    name,
    mode: "laps",
    cols: SHORT_LOOP.cols,
    rows: SHORT_LOOP.rows,
    tiles: KITCHEN.tiles,
  });

/** Press Tab until the button with this name has focus. */
async function tabTo(page, name) {
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const label = await page.evaluate(() => {
      const el = document.activeElement;
      return el?.getAttribute("aria-label") ?? el?.textContent?.trim();
    });
    if (label === name) return;
  }
  throw new Error(`Tab never reached ${name}`);
}

/** A race past its countdown. */
async function drive(page) {
  await open(page);
  await race(page);
  await skipCountdown(page);
}

/** Finish the race at once with the test driver. */
async function finishRace(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

test("WASD drives: W speeds up, A and D turn, S slows", async ({ page }) => {
  await drive(page);
  await page.keyboard.down("KeyW");
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(0.5);
  const straight = (await state(page)).heading;
  await page.keyboard.down("KeyD");
  await expect.poll(async () => (await state(page)).heading).toBeGreaterThan(straight + 0.1);
  await page.keyboard.up("KeyD");
  await page.keyboard.down("KeyA");
  await expect.poll(async () => (await state(page)).heading).toBeLessThan(straight);
  await page.keyboard.up("KeyA");
  await page.keyboard.up("KeyW");
  const fast = (await state(page)).speed;
  await page.keyboard.down("KeyS");
  await expect.poll(async () => (await state(page)).speed).toBeLessThan(fast / 2);
});

test("the arrows still drive: up and left speed up and turn left", async ({ page }) => {
  await drive(page);
  await page.keyboard.down("ArrowUp");
  await page.keyboard.down("ArrowLeft");
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(0.5);
  await expect.poll(async () => (await state(page)).heading).toBeLessThan(0);
});

test("Esc and P pause and resume", async ({ page }) => {
  await drive(page);
  for (const key of ["Escape", "KeyP"]) {
    await page.keyboard.press(key);
    expect(await paused(page)).toBe(true);
    await page.keyboard.press(key);
    expect(await paused(page)).toBe(false);
  }
});

test("Esc during the countdown pauses", async ({ page }) => {
  await open(page);
  await race(page);
  await page.keyboard.press("Escape");
  expect(await paused(page)).toBe(true);
});

test("Tab and Enter: Track Editor runs from the menu and no race starts", async ({ page }) => {
  await open(page);
  await toHome(page);
  await tabTo(page, "Track Builder");
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("builder-menu");
});

test("Tab and Enter: the pause button works during a race", async ({ page }) => {
  await drive(page);
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Pause" })).toBeFocused();
  await page.keyboard.press("Enter");
  expect(await paused(page)).toBe(true);
});

test("click then Enter: the clicked track races", async ({ page }) => {
  await open(page);
  // A mouse picks Teapot with Change track; Enter then races it.
  await page.locator("#change-track").click();
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#picker-cards button", { hasText: "Teapot" }).click();
  await expect(page.locator("#name-value")).toHaveText("Teapot");
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("race");
  expect(await page.evaluate(() => window.__game.race().path.length)).toBe(40);
});

test("Enter alone starts the chosen race", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("race");
});

test("the name boxes take the keyboard: typing Zippy picks that word", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await tap(page, "Save");
  await page.locator("#name-prefix1").focus();
  await page.keyboard.type("Zippy");
  await expect(page.locator("#name-prefix1")).toHaveValue("Zippy");
  await expect(page.locator("#name-line")).toContainText("Zippy");
});

test("browser keys are kept: Ctrl+P does not pause", async ({ page }) => {
  await drive(page);
  await page.keyboard.press("Control+KeyP");
  expect(await paused(page)).toBe(false);
});

test("a held Esc pauses once and stays paused", async ({ page }) => {
  await drive(page);
  await page.keyboard.down("Escape");
  await page.keyboard.down("Escape");
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  expect(await paused(page)).toBe(true);
});

test("losing the window lets go of every key and does not pause", async ({ page }) => {
  await drive(page);
  await page.keyboard.down("KeyW");
  expect((await held(page)).gas).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  expect((await held(page)).gas).toBe(false);
  expect(await paused(page)).toBe(false);
});

test("Meta going up lets go of every key, as macOS sends no key-up under Cmd", async ({ page }) => {
  await drive(page);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("Meta");
  await page.keyboard.up("Meta");
  expect((await held(page)).gas).toBe(false);
  await page.keyboard.down("KeyW");
  await page.keyboard.down("Meta");
  await page.keyboard.up("KeyW");
  await page.keyboard.up("Meta");
  expect((await held(page)).gas).toBe(false);
});

test("pause screen by keyboard: Tab to Restart and Enter restarts; Enter alone does nothing", async ({
  page,
}) => {
  await drive(page);
  await wait(page, 5);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  expect(await paused(page)).toBe(true);
  await tabTo(page, "Restart");
  await page.keyboard.press("Enter");
  // Restart asks first (spec 09-04): the question's Restart answers it.
  expect(await paused(page)).toBe(true);
  await expect(page.locator("#confirm")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
  await tabTo(page, "Restart");
  await page.keyboard.press("Enter");
  expect(await paused(page)).toBe(false);
  expect(await page.evaluate(() => window.__game.race().state.phase)).toBe("countdown");
});

test("finish screen by keyboard: Tab to Race again and Enter races again", async ({ page }) => {
  await drive(page);
  await finishRace(page);
  await page.keyboard.press("Enter");
  expect(await screen(page)).toBe("finish");
  await tabTo(page, "Race again");
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("race");
});

test("no stuck gas: a key released on the finish screen leaves the next race still", async ({
  page,
}) => {
  await drive(page);
  await page.keyboard.down("KeyW");
  await finishRace(page);
  await page.keyboard.up("KeyW");
  await tabTo(page, "Race again");
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("race");
  await skipCountdown(page);
  await wait(page, 10);
  expect((await state(page)).speed).toBe(0);
});

test("Delete track in the builder asks: Cancel and Esc-free Enter delete nothing, Delete removes the track", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(
    (v) => localStorage.setItem("tabletop-racers:track:k", v),
    entry("Sticky Toast"),
  );
  await page.reload();
  await ready(page);
  await toHome(page);
  const saved = () => page.evaluate(() => localStorage.getItem("tabletop-racers:track:k") !== null);
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await leaveBuilder(page);
  await expect.poll(() => screen(page)).toBe("home");
  await page.waitForFunction(() => !window.__game.guarded());
  await tabTo(page, "Track Builder");
  await page.keyboard.press("Enter");
  await expect.poll(() => screen(page)).toBe("builder-menu");
  await tap(page, "More");
  await page.waitForFunction(() => !window.__game.guarded());
  await page.getByRole("button", { name: "Delete track" }).click();
  await expect(page.getByText("Delete Sticky Toast?")).toBeVisible();
  expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
  // The More panel has just closed: the question takes no tap for a moment.
  await page.waitForFunction(() => !window.__game.guarded());
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByText("Delete Sticky Toast?")).toBeHidden();
  expect(await saved()).toBe(true);
  await page.waitForFunction(() => !document.getElementById("builder").inert);

  await tap(page, "More");
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "More");
  await page.waitForFunction(() => !window.__game.guarded());
  await page.getByRole("button", { name: "Delete track" }).click();
  await expect(page.getByText("Delete Sticky Toast?")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect.poll(saved).toBe(false);
  await expect.poll(() => screen(page)).toBe("home");
});

test("no scrolling: the arrow keys are taken during a race", async ({ page }) => {
  await drive(page);
  await page.evaluate(() => {
    window.__taken = [];
    addEventListener("keydown", (e) => window.__taken.push(e.defaultPrevented));
  });
  for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
    await page.keyboard.press(key);
  }
  expect(await page.evaluate(() => window.__taken)).toEqual([true, true, true, true]);
});

test("a PC shows no driving buttons, keeps the pause button and shows the hint", async ({
  page,
}) => {
  await open(page);
  await race(page);
  for (const name of ["Left", "Right", "Brake", "Gas"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
  }
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await expect(page.locator("#hint")).toHaveText("Arrows or WASD to drive · Esc to pause");
  const f = await frames(page);
  await skipCountdown(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(f);
  // The hint goes with "Go".
  await page.evaluate(() => {
    const r = window.__game.race();
    for (let i = 0; i < 70; i++) r.step({ left: false, right: false, gas: false, brake: false });
  });
  await expect(page.locator("#hint")).toBeHidden();
});
