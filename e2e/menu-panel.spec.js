// The panels in the world's look (spec 07-01): the finish panel beside the car, the dialogs, and
// the Race screen (spec 19-02), which took the menu card's place.
import { expect, test } from "@playwright/test";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { TEST_WORLD } from "../tests/worlds.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, sure, tap, tapId, touch, pick, KITCHEN, bowl } from "./helpers.js";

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

/** Finish a one-lap race, so the finish panel shows with the car beside it. */
async function finished(page) {
  await race(page, "Short loop", 1);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}
/** The car is outside the finish panel, on its right, and on the screen. */
async function carBeside(page) {
  const { width } = page.viewportSize();
  await expect
    .poll(async () => {
      const c = await box(page, "#finish-card");
      const car = await page.evaluate(() => window.__game.scene().car);
      return car.x - car.size / 2 >= c.right && car.x + car.size / 2 <= width;
    })
    .toBe(true);
}

test("car beside the panel: outside it, on its right", async ({ page }) => {
  await open(page);
  await finished(page);
  await carBeside(page);
});

for (const [width, height] of [
  [664, 390],
  [640, 320],
  [568, 320],
]) {
  test(`no room beside a centred panel at ${width} by ${height}: the car is still on its right`, async ({
    page,
  }) => {
    await open(page);
    await size(page, width, height);
    await finished(page);
    await carBeside(page);
  });
}

/** The background and text of the Race screen and of a card over it, with the card's corners. */
async function look(page) {
  const style = (selector) =>
    page.locator(selector).evaluate((el) => {
      const s = getComputedStyle(el);
      return { bg: s.backgroundColor, color: s.color, radius: s.borderTopLeftRadius };
    });
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#open-against");
  const screen = await style("#menu");
  return { screen: [screen.bg, screen.color], card: await style("#against-card") };
}

test("the breakfast look: the screen and its cards wear the world's panel", async ({ page }) => {
  await open(page);
  const card = { bg: "rgb(251, 243, 228)", color: "rgb(43, 33, 24)", radius: "18px" };
  expect(await look(page)).toEqual({ screen: [card.bg, card.color], card });
});

test("a test world themes it: its own colours and corners, no code change", async ({ page }) => {
  await open(page);
  await page.evaluate((world) => window.__game.useWorld(world), TEST_WORLD);
  const card = { bg: "rgb(228, 238, 251)", color: "rgb(16, 36, 61)", radius: "6px" };
  expect(await look(page)).toEqual({ screen: [card.bg, card.color], card });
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
      Array.from({ length: 20 }, (_, i) => [`tabletop-racers:track:t${i}`, entry(bowl(i))]),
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
  const editor = await box(page, "#track-editor");
  expect(Math.abs(editor.y + editor.height / 2 - (go.y + go.height / 2))).toBeLessThan(8);
  expect(editor.right).toBeLessThanOrEqual(go.x);
});

test("a phone on its side, 568 by 320: Track Builder and Race share the bottom row and fit", async ({
  page,
}) => {
  await open(page);
  await size(page, 568, 320);
  const c = await box(page, "#menu-card");
  const go = await box(page, "#go");
  const editor = await box(page, "#track-editor");
  expect(go.right).toBeLessThanOrEqual(c.right);
  expect(go.height).toBeGreaterThanOrEqual(44);
  expect(editor.height).toBeGreaterThanOrEqual(44);
  expect(editor.x).toBeGreaterThanOrEqual(c.x);
  expect(editor.right).toBeLessThanOrEqual(go.x);
  expect(c.bottom).toBeLessThanOrEqual(320);
});

test("steady layout: Race stays put from one track to another, and Laps always shows", async ({
  page,
}) => {
  await open(page);
  const first = await box(page, "#go");
  await pick(page, "Teapot");
  await expect(page.locator("#laps-value")).toBeVisible();
  expect(await box(page, "#go")).toEqual(first);
});

test("a dialog is a small card in the panel colours, with its own 30% dim", async ({ page }) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast") });
  await pick(page, "Sticky Toast");
  await settle(page);
  await tap(page, "Track Builder");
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
  expect(
    await page.locator("#confirm").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgba(0, 0, 0, 0.3)");
});

test("Discard changes? in the builder is the same card", async ({ page }) => {
  await open(page);
  await pick(page, "Short loop");
  await tap(page, "Track Builder");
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
    "tabletop-racers:track:k": entry("Sticky Toast"),
    "tabletop-racers:track:bad": "{not a track",
  });
  const notice = page.locator("#saves-notice");
  await expect(notice).toBeVisible();
  await settle(page);
  // A finger on the gear and on Change track: the dim catches both.
  for (const id of ["#open-settings", "#change-track"]) {
    const b = await box(page, id);
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  }
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => document.body.dataset.dialog ?? "")).toBe("");
  await expect(page.locator("#name-value")).toHaveText("Short loop");
  // Tab cannot reach the menu behind it, and Esc means OK.
  expect(await page.locator("#menu-card").evaluate((el) => el.inert)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(notice).toBeHidden();
  expect(await page.locator("#menu-card").evaluate((el) => el.inert)).toBe(false);
  await pick(page, "Sticky Toast");
  await expect(page.locator("#name-value")).toHaveText("Sticky Toast");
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
