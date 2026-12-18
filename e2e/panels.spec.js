// Pause, finish and Settings as panels over the dimmed race (spec 07-02).
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, race, sizeTo, skipCountdown, tap } from "./helpers.js";

const box = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};
const style = (page, selector, property) =>
  page.locator(selector).evaluate((el, p) => getComputedStyle(el)[p], property);
const scene = (page) => page.evaluate(() => window.__game.scene());
const screen = (page) => page.evaluate(() => window.__game.screen());

async function finishRace(page) {
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

test("pause panel: smaller than the screen, the race around it, Resume the main action", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  const { width, height } = page.viewportSize();
  const c = await box(page, "#paused-card");
  expect(c.width).toBeLessThan(width * 0.8);
  expect(c.height).toBeLessThan(height * 0.9);
  expect(await style(page, "#paused-card", "backgroundColor")).toBe("rgb(251, 243, 228)");
  expect(await style(page, "#paused", "backgroundColor")).toBe("rgba(0, 0, 0, 0.3)");
  expect(await style(page, "#resume", "backgroundColor")).toBe("rgb(214, 40, 40)");
  // The real driving buttons are hidden under it, the timer is not.
  await expect(page.locator('.pad.race-only [data-control="gas"]')).toBeHidden();
  await expect(page.locator("#timer")).toBeVisible();
  expect(problems).toEqual([]);
});

test("pause: the view stays where it was, so nothing jumps on Resume", async ({ page }) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  // Let the view finish gliding back to the car after Race.
  await page.waitForTimeout(600);
  const before = (await scene(page)).car;
  await tap(page, "Pause");
  await page.waitForTimeout(300);
  const after = (await scene(page)).car;
  expect(after.x).toBe(before.x);
});

test("finish panel: the time is the biggest text, New best! is a badge, and the car sits beside it", async ({
  page,
}) => {
  await open(page);
  await race(page);
  await finishRace(page);
  const sizes = await page.locator("#finish-card").evaluate((card) => {
    const all = [...card.querySelectorAll("*")].filter((el) => el.textContent.trim());
    return Object.fromEntries(
      all.map((el) => [el.id || el.tagName, parseFloat(getComputedStyle(el).fontSize)]),
    );
  });
  const time = sizes["finish-time"];
  expect(time).toBeGreaterThanOrEqual(44);
  for (const [name, size] of Object.entries(sizes)) {
    if (name !== "finish-time" && name !== "DL" && name !== "DIV" && name !== "DD")
      expect(size, name).toBeLessThan(time);
  }
  expect(await style(page, "#new-best", "backgroundColor")).toBe("rgb(214, 40, 40)");
  await page.waitForTimeout(200);
  const c = await box(page, "#finish-card");
  const car = (await scene(page)).car;
  const outside = car.x + car.size / 2 <= c.x || car.x - car.size / 2 >= c.right;
  expect(outside).toBe(true);
  expect(car.x).toBeGreaterThan(c.x);
});

test("finish tap guard: Race again is ignored for 300 ms, then starts a race", async ({ page }) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  // The tap lands in the same task that shows the finish panel, so a slow machine cannot let the
  // 300 ms run out before it.
  const tapped = page.evaluate(
    ([source]) =>
      new Promise((resolve) => {
        const watch = new MutationObserver(() => {
          if (document.body.dataset.screen !== "finish") return;
          watch.disconnect();
          const down = new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" });
          document.getElementById("again").dispatchEvent(down);
          resolve(true);
        });
        watch.observe(document.body, { attributes: true, attributeFilter: ["data-screen"] });
        const pilot = new Function(`return ${source}`)();
        const r = window.__game.race();
        for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
      }),
    [autopilot.toString()],
  );
  await tapped;
  await page.waitForTimeout(100);
  expect(await screen(page)).toBe("finish");
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "Race again");
  await expect.poll(() => screen(page)).toBe("race");
});

for (const [from, open_] of [
  ["the menu", async (page) => tap(page, "Settings")],
  [
    "the pause menu",
    async (page) => {
      await race(page);
      await skipCountdown(page);
      await tap(page, "Pause");
      await tap(page, "Settings");
    },
  ],
]) {
  test(`Settings panel from ${from}: rows in the card, the preview under it and the back arrow in its corner`, async ({
    page,
  }) => {
    await open(page);
    await open_(page);
    await expect(page.locator("#settings-card")).toBeVisible();
    expect(await page.locator("#settings-card #settings-rows").count()).toBe(1);
    expect(await page.locator("#settings-card .pad").count()).toBe(0);
    const card = await box(page, "#settings-card");
    const { height } = page.viewportSize();
    const left = await box(page, "#settings .pad-left");
    const back = await box(page, "#settings-back");
    // The preview is not in the card; the card goes over it where they meet, so only the screen bounds it.
    expect(left.bottom).toBeLessThanOrEqual(height);
    expect(card.bottom).toBeLessThanOrEqual(height);
    // The back arrow is the card's top-right icon, and there is no bottom Back button.
    expect(back.right).toBeLessThanOrEqual(card.right);
    expect(back.y).toBeLessThan(card.y + 80);
    await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveCount(1);
    expect(await style(page, "#settings-card", "backgroundColor")).toBe("rgb(251, 243, 228)");
  });
}

test("short phone Settings: 640 by 320 with Extra large buttons, the card fits the screen and goes over the pads", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 640, height: 320 });
  await tap(page, "Settings");
  await page.waitForTimeout(350);
  await sizeTo(page, "Extra large");
  const facts = await page.evaluate(() => {
    const rows = document.getElementById("settings-rows");
    const small = [...document.querySelectorAll("#settings button")]
      .filter((b) => b.getClientRects().length > 0 && !b.closest(".pad"))
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width < 44 || r.height < 44).length;
    return {
      pageScrolls: document.documentElement.scrollHeight > innerHeight,
      // Whatever does not fit scrolls inside the card, never the page.
      rowsFit:
        rows.scrollHeight <= rows.clientHeight || getComputedStyle(rows).overflowY !== "visible",
      small,
    };
  });
  expect(facts).toEqual({ pageScrolls: false, rowsFit: true, small: 0 });
  // Nothing is kept free for the pads: the card may reach over them, but stays on the screen.
  const card = await box(page, "#settings-card");
  expect(card.y).toBeGreaterThanOrEqual(0);
  expect(card.bottom).toBeLessThanOrEqual(320);
});

test("a finished race at 568 by 320: the panel moves left and the car stays beside it", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await race(page);
  await finishRace(page);
  await page.waitForTimeout(200);
  const c = await box(page, "#finish-card");
  const car = (await scene(page)).car;
  expect(c.right).toBeLessThanOrEqual(568);
  expect(c.bottom).toBeLessThanOrEqual(320);
  expect(car.x - car.size / 2).toBeGreaterThanOrEqual(c.right - 1);
});
