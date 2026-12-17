// The menu as a cream card over a lightly dimmed table (spec 07-01).
import { expect, test } from "@playwright/test";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { TEST_WORLD } from "../tests/worlds.js";
import { open, race, sure, tap, touch, pick, KITCHEN } from "./helpers.js";

const card = (page) => page.locator("#menu-card");
const box = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};
const entry = (name, mode = "laps") =>
  JSON.stringify({
    version: 1,
    name,
    mode,
    cols: SHORT_LOOP.cols,
    rows: SHORT_LOOP.rows,
    tiles: KITCHEN.tiles,
  });
async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
const size = (page, width, height) => page.setViewportSize({ width, height });
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());

test("a panel: a card narrower and shorter than the screen, centred, with the table around it", async ({
  page,
}) => {
  const problems = await open(page);
  const { width, height } = page.viewportSize();
  const c = await box(page, "#menu-card");
  expect(c.width).toBeLessThan(width);
  expect(c.height).toBeLessThan(height);
  // Centred where the car has room on its right; on a narrower screen (the iPhone project is 664
  // wide on its side) the card sits at the left edge, and the next test checks the car beside it.
  const centred = Math.abs(c.x + c.width / 2 - width / 2) < 2;
  expect(centred || c.x < 20, JSON.stringify({ c, width })).toBe(true);
  const gaps = [c.y, height - c.bottom, c.x, width - c.right];
  expect(gaps.filter((g) => g >= 8).length).toBeGreaterThanOrEqual(2);
  expect(problems).toEqual([]);
});

test("car beside the card: outside it, on its right", async ({ page }) => {
  await open(page);
  const c = await box(page, "#menu-card");
  const car = await page.evaluate(() => window.__game.scene().car);
  expect(car.x - car.size / 2).toBeGreaterThanOrEqual(c.right);
  expect(car.y).toBeGreaterThan(c.y);
  expect(car.y).toBeLessThan(c.bottom);
});

for (const [width, height] of [
  [664, 390],
  [640, 320],
  [568, 320],
]) {
  test(`no room beside a centred card at ${width} by ${height}: the card moves left, the car is on its right`, async ({
    page,
  }) => {
    await open(page);
    await size(page, width, height);
    await expect.poll(async () => (await box(page, "#menu-card")).x).toBeLessThan(width / 8);
    const c = await box(page, "#menu-card");
    const car = await page.evaluate(() => window.__game.scene().car);
    expect(car.x - car.size / 2).toBeGreaterThanOrEqual(c.right);
    expect(car.x + car.size / 2).toBeLessThanOrEqual(width);
  });
}

test("lightly dimmed: the screen over the table is the world's shadow at 30%", async ({ page }) => {
  await open(page);
  expect(await page.locator("#menu").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0.3)",
  );
});

test("the breakfast look: the card wears the world's panel", async ({ page }) => {
  await open(page);
  const style = await card(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color, radius: s.borderTopLeftRadius };
  });
  expect(style).toEqual({ bg: "rgb(251, 243, 228)", color: "rgb(43, 33, 24)", radius: "18px" });
});

test("a test world themes it: its own colours and corners, no code change", async ({ page }) => {
  await open(page);
  await page.evaluate((world) => window.__game.useWorld(world), TEST_WORLD);
  const style = await card(page).evaluate((el) => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, color: s.color, radius: s.borderTopLeftRadius };
  });
  expect(style).toEqual({ bg: "rgb(228, 238, 251)", color: "rgb(16, 36, 61)", radius: "6px" });
});

test("Race in the corner: inside the card, at its bottom right", async ({ page }) => {
  await open(page);
  const c = await box(page, "#menu-card");
  const go = await box(page, "#menu-card #go");
  expect(go.right).toBeLessThanOrEqual(c.right);
  expect(go.bottom).toBeLessThanOrEqual(c.bottom);
  expect(c.right - go.right).toBeLessThanOrEqual(32);
  // Under Race there is only the message line, which keeps its space.
  expect(c.bottom - go.bottom).toBeLessThanOrEqual(56);
});

test("short phone: 20 saved tracks, nothing scrolls, buttons stay 44 pixels, Race shares the bottom row", async ({
  page,
}) => {
  await open(page);
  await seed(
    page,
    Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [`tabletop-racers:track:t${i}`, entry(`Track ${i}`)]),
    ),
  );
  await size(page, 640, 320);
  await expect(card(page)).toBeVisible();
  const facts = await page.evaluate(() => {
    const menu = document.getElementById("menu-card");
    const small = [...document.querySelectorAll("#menu button")]
      .filter((b) => b.getClientRects().length > 0)
      .map((b) => b.getBoundingClientRect())
      .filter((r) => r.width < 44 || r.height < 44).length;
    return {
      scrolls: document.documentElement.scrollHeight > innerHeight,
      cardScrolls: menu.scrollHeight > menu.clientHeight,
      small,
    };
  });
  expect(facts).toEqual({ scrolls: false, cardScrolls: false, small: 0 });
  const c = await box(page, "#menu-card");
  expect(c.y).toBeGreaterThanOrEqual(0);
  expect(c.bottom).toBeLessThanOrEqual(320);
  const go = await box(page, "#go");
  for (const id of ["edit", "copy", "delete", "new"]) {
    const b = await box(page, `#${id}`);
    expect(Math.abs(b.y + b.height / 2 - (go.y + go.height / 2)), id).toBeLessThan(8);
    expect(b.right, id).toBeLessThanOrEqual(go.x);
  }
});

test("a phone on its side, 568 by 320: one bottom row of four actions and Race fits", async ({
  page,
}) => {
  await open(page);
  await size(page, 568, 320);
  const c = await box(page, "#menu-card");
  const go = await box(page, "#go");
  expect(go.right).toBeLessThanOrEqual(c.right);
  expect(go.height).toBeGreaterThanOrEqual(44);
  let last = 0;
  for (const id of ["edit", "copy", "delete", "new"]) {
    const b = await box(page, `#${id}`);
    expect(b.height, id).toBeGreaterThanOrEqual(44);
    expect(b.x, id).toBeGreaterThanOrEqual(c.x);
    expect(b.x, id).toBeGreaterThanOrEqual(last);
    last = b.right;
  }
  expect(last).toBeLessThanOrEqual(go.x);
});

test("steady height: the card keeps its height from a lap track to an A to B track", async ({
  page,
}) => {
  await open(page);
  const lap = (await box(page, "#menu-card")).height;
  await pick(page, "A to B");
  await expect(page.locator("#laps")).toBeHidden();
  expect((await box(page, "#menu-card")).height).toBe(lap);
});

test("a dialog is a small card in the panel colours, with the table still showing", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Kitchen") });
  await pick(page, "Kitchen");
  await settle(page);
  await tap(page, "Delete track");
  const dialog = page.locator("#confirm-card");
  await expect(dialog).toBeVisible();
  const { width, height } = page.viewportSize();
  const d = await box(page, "#confirm-card");
  expect(d.width).toBeLessThan(width * 0.8);
  expect(d.height).toBeLessThan(height * 0.8);
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(251, 243, 228)",
  );
  // The dim replaces the menu's own: one 30% layer, not two.
  expect(await page.locator("#menu").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0)",
  );
  expect(
    await page.locator("#confirm").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgba(0, 0, 0, 0.3)");
  await expect(card(page)).toBeVisible();
});

test("Discard changes? in the builder is the same card", async ({ page }) => {
  await open(page);
  await pick(page, "Short loop");
  await tap(page, "Copy");
  await expect(page.locator("#grid")).toBeVisible();
  // Turn a straight twice: changed.
  const cell = page.locator('#grid [data-x="1"][data-y="4"]');
  await touch(page, cell);
  await touch(page, cell);
  await tap(page, "Menu");
  await expect(page.getByText("Discard changes?")).toBeVisible();
  expect(
    await page.locator("#confirm-card").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(251, 243, 228)");
});

test("the saves notice blocks the menu until OK", async ({ page }) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:k": entry("Kitchen"),
    "tabletop-racers:track:bad": "{not a track",
  });
  const notice = page.locator("#saves-notice");
  await expect(notice).toBeVisible();
  await settle(page);
  // A finger on the gear and on the end of Track name: the dim catches both.
  const gear = await box(page, "#open-settings");
  await page.touchscreen.tap(gear.x + gear.width / 2, gear.y + gear.height / 2);
  const names = await box(page, "#slide-name");
  await page.touchscreen.tap(names.x + names.width - 4, names.y + names.height / 2);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.body.dataset.dialog ?? "")).toBe("");
  await expect(page.locator("#name-value")).toHaveText("Short loop");
  // Tab cannot reach the menu behind it, and Esc means OK.
  expect(await page.locator("#menu-card").evaluate((el) => el.inert)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(notice).toBeHidden();
  expect(await page.locator("#menu-card").evaluate((el) => el.inert)).toBe(false);
  await pick(page, "Kitchen");
  await expect(page.locator("#name-value")).toHaveText("Kitchen");
});

test("Cancel on the delete question over the saves notice leaves the menu blocked", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:bad": "{not a track" });
  await settle(page);
  await tap(page, "Delete it");
  await expect(page.getByText("Delete the track that could not be read?")).toBeVisible();
  await settle(page);
  await tap(page, "Cancel");
  await expect(page.locator("#saves-notice")).toBeVisible();
  expect(await page.locator("#menu-card").evaluate((el) => el.inert)).toBe(true);
});

/** Note when the card starts a fade, so a slow machine cannot miss the 150 ms it lasts. */
const watchFade = (page) =>
  page.evaluate(() => {
    window.__faded = false;
    document
      .getElementById("menu-card")
      .addEventListener("animationstart", () => (window.__faded = true));
  });

test("the fade plays when the player comes back to the menu", async ({ page }) => {
  await open(page);
  await watchFade(page);
  expect(await page.evaluate(() => window.__faded)).toBe(false);
  await race(page);
  await page.evaluate(() => window.__game.step(null));
  await tap(page, "Pause");
  await tap(page, "Menu");
  await sure(page);
  await expect(card(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__faded)).toBe(true);
});

test("reduce motion: the card simply appears", async ({ browser }) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 844, height: 390 },
  });
  const page = await context.newPage();
  await open(page);
  await watchFade(page);
  await race(page);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await sure(page);
  await expect(card(page)).toBeVisible();
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__faded)).toBe(false);
  await context.close();
});

test("the fade still plays when a slow frame holds the page up before the panel is drawn", async ({
  page,
}) => {
  await open(page);
  await watchFade(page);
  await race(page);
  await page.evaluate(() => window.__game.step(null));
  await tap(page, "Pause");
  await tap(page, "Menu");
  await page.waitForFunction(() => !window.__game.guarded());
  // The answer is tapped and the page then stalls for longer than the fade's marker lasts.
  await page.evaluate(() => {
    const menu = document.getElementById("confirm-ok");
    menu.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    const until = performance.now() + 400;
    while (performance.now() < until);
  });
  await expect(card(page)).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.__faded)).toBe(true);
});
