// The computer's cars in a race (spec 16-02), with the choice stored before the game loads: there
// is no control for it yet.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, tapId, wait } from "./helpers.js";

const NONE = { left: false, right: false, gas: false, brake: false };

/** The game with opponents stored. */
async function withOpponents(page, opponents, level = "medium") {
  await page.addInitScript(
    (entry) => localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry)),
    { v: 1, opponents, level },
  );
  await open(page);
}
const bots = (page) => page.evaluate(() => window.__game.opponents());

/** Idle for a while after Go, so the opponents get ahead, then drive to the finish. */
async function finishBehind(page) {
  await page.evaluate(
    ([source, none]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      for (let i = 0; i < 20000 && r.state.phase === "countdown"; i++) window.__game.step(none);
      for (let i = 0; i < 1200; i++) window.__game.step(none);
      for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    },
    [autopilot.toString(), NONE],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

test("three opponents wait on the line, then drive while the player holds nothing", async ({
  page,
}) => {
  await withOpponents(page, 3);
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(3);
  const before = await bots(page);
  const scene = await page.evaluate(() => window.__game.scene());
  expect(scene.opponentParts).toHaveLength(3);
  [0x2f7de1, 0xffd60a, 0x2a9d44].forEach((colour, i) =>
    expect(scene.opponentParts[i].map((p) => p.colour)).toContain(colour),
  );
  await skipCountdown(page);
  await expect
    .poll(async () => {
      const now = await bots(page);
      return Math.min(...now.map((b, i) => Math.hypot(b.x - before[i].x, b.y - before[i].y)));
    })
    .toBeGreaterThan(0.3);
});

test("the finish panel says the place among four, and both buttons fit a short phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await withOpponents(page, 3, "hard");
  await race(page, "Short loop", 1);
  await finishBehind(page);
  const place = await page.evaluate(() => window.__game.place());
  expect(place).toBeGreaterThan(1);
  const word = ["1st", "2nd", "3rd", "4th"][place - 1];
  await expect(page.locator("#finish-place dd")).toHaveText(`${word} of 4`);
  for (const id of ["#finish-place", "#again", "#finish [data-to-menu]"]) {
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
  // With room to spare, so a phone with taller letters still shows it all: the panel stays in its
  // space, under the timer and clear of the bottom edge.
  const card = await page.locator("#finish-card").boundingBox();
  expect(card.y + card.height).toBeLessThanOrEqual(320 - 12);
});

test("with none stored there is no place and no opponent", async ({ page }) => {
  await withOpponents(page, 0);
  await race(page, "Short loop", 1);
  expect(await bots(page)).toEqual([]);
  await finishBehind(page);
  await expect(page.locator("#finish-place")).toBeHidden();
  expect(await page.evaluate(() => window.__game.place())).toBeNull();
  expect((await page.evaluate(() => window.__game.scene())).layers).not.toContain("opponents");
});

test("a pause freezes them, and Restart puts them back on the line", async ({ page }) => {
  await withOpponents(page, 2);
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(2);
  const line = await bots(page);
  await skipCountdown(page);
  await expect.poll(async () => (await bots(page))[0].x).not.toBe(line[0].x);
  await tapId(page, "#pause");
  await wait(page);
  const paused = await bots(page);
  await wait(page, 20);
  expect(await bots(page)).toEqual(paused);
  await tap(page, "Resume");
  await expect.poll(() => bots(page)).not.toEqual(paused);
  await tapId(page, "#pause");
  await tapId(page, "#restart");
  await tapId(page, "#confirm-ok");
  await expect.poll(() => bots(page)).toEqual(line);
});

test("the builder's test drive has no opponents", async ({ page }) => {
  await withOpponents(page, 3);
  await tap(page, "Track Editor");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await wait(page);
  expect(await bots(page)).toEqual([]);
});

test("three opponents add the same objects to the scene on every frame", async ({ page }) => {
  await withOpponents(page, 3);
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(3);
  await skipCountdown(page);
  const objects = () => page.evaluate(() => window.__game.scene().objects);
  await wait(page);
  const first = await objects();
  await wait(page, 30);
  expect(await objects()).toBe(first);
});

// The sliders in Settings (spec 16-03).
const openSettings = async (page) => {
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
};
const stored = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tabletop-racers:settings") ?? "null"));
/** Put a slider on a stop, as a drag and its release do. */
const choose = (page, id, stop) =>
  page.locator(id).evaluate((input, value) => {
    input.value = String(value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, stop);

test("sliders: None and Medium at first; a choice is kept and the next race has it", async ({
  page,
}) => {
  await open(page);
  await openSettings(page);
  await expect(page.locator("#opponents-value")).toHaveText("None");
  await expect(page.locator("#level-value")).toHaveText("Medium");
  await expect(page.locator("#row-opponents .ticks i")).toHaveCount(4);
  await expect(page.locator("#row-level .ticks i")).toHaveCount(3);
  await choose(page, "#slide-opponents", 2);
  await choose(page, "#slide-level", 2);
  await expect(page.locator("#slide-level")).toHaveAttribute("aria-valuetext", "Hard");
  await page.reload();
  await openSettings(page);
  await expect(page.locator("#opponents-value")).toHaveText("2");
  await expect(page.locator("#level-value")).toHaveText("Hard");
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(2);
});

test("sliders: an arrow key moves one stop and saves it", async ({ page }) => {
  await open(page);
  await openSettings(page);
  await page.locator("#slide-opponents").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#opponents-value")).toHaveText("1");
  await expect.poll(async () => (await stored(page))?.opponents).toBe(1);
});

test("sliders: with storage off the choice still reaches the next race", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("storage is off");
      },
    }),
  );
  await open(page);
  await openSettings(page);
  await choose(page, "#slide-opponents", 2);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(2);
});

test("sliders: on a 640 by 320 phone both rows can be reached and the page does not scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await open(page);
  await openSettings(page);
  for (const id of ["#slide-opponents", "#slide-level"]) {
    await page.locator(id).scrollIntoViewIfNeeded();
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
  await choose(page, "#slide-level", 0);
  await expect(page.locator("#level-value")).toHaveText("Easy");
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(
    false,
  );
});
