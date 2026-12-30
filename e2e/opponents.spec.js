// The computer's cars in a race (spec 16-02), with the choice stored before the game loads: there
// is no control for it yet.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, race, skipCountdown, tap, tapId, wait, ready, toBuilder } from "./helpers.js";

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
  expect(scene.opponentArt).toHaveLength(3);
  [0x2f7de1, 0xffd60a, 0x2a9d44].forEach((colour, i) =>
    expect(scene.opponentArt[i]).toContainEqual({ file: "body", tint: colour }),
  );
  await skipCountdown(page);
  await expect
    .poll(async () => {
      const now = await bots(page);
      return Math.min(...now.map((b, i) => Math.hypot(b.x - before[i].x, b.y - before[i].y)));
    })
    .toBeGreaterThan(0.3);
});

test("the finish screen says the place among four, and both buttons fit a short phone", async ({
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
  // The place stands out, without its grey label (#486).
  await expect(page.locator("#finish-place dd")).toHaveCSS("font-weight", "700");
  await expect(page.locator("#finish-place dt")).toHaveCSS("position", "absolute");
  for (const id of ["#finish-place", "#again", "#finish [data-to-menu]"]) {
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
  // All of the result fits its column, so a phone with taller letters still shows it.
  const spare = await page
    .locator("#finish-result")
    .evaluate((el) => el.clientHeight - el.scrollHeight);
  expect(spare).toBeGreaterThanOrEqual(0);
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
  await toBuilder(page);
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

/** Open Race against from the Race screen. */
async function openAgainst(page) {
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#open-against");
  await expect(page.locator("#against")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
}
const chosen = (page, group) => page.locator(`#against [data-${group}][aria-pressed="true"]`);
const stored = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tabletop-racers:settings") ?? "null"));

test("Race against: None and Medium at first; a choice is kept and the next race has it", async ({
  page,
}) => {
  await open(page);
  await openAgainst(page);
  await expect(chosen(page, "opponents")).toHaveText("None");
  await expect(chosen(page, "level")).toHaveText("Medium");
  await expect(page.locator("#against [data-opponents]")).toHaveCount(4);
  await tapId(page, '#against [data-opponents="2"]');
  await tapId(page, '#against [data-level="hard"]');
  await expect.poll(async () => (await stored(page))?.level).toBe("hard");
  await page.reload();
  await ready(page);
  await openAgainst(page);
  await expect(chosen(page, "opponents")).toHaveText("2");
  await expect(chosen(page, "level")).toHaveText("Hard");
  await page.keyboard.press("Escape");
  await expect(page.locator("#against")).toBeHidden();
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(2);
});

test("Race against: with storage off the choice still reaches the next race", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("storage is off");
      },
    }),
  );
  await open(page);
  await openAgainst(page);
  await tapId(page, '#against [data-opponents="2"]');
  await tapId(page, "#against-done");
  await race(page);
  await expect.poll(async () => (await bots(page)).length).toBe(2);
});
