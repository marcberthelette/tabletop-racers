// Spec 07-05: the menu chooses a race with three sliders: Track type, Track name and Laps.
import { expect, test } from "@playwright/test";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { KITCHEN, RUN, loops, open, pick, slide, tap } from "./helpers.js";

const entry = (name, mode, track) =>
  JSON.stringify({
    version: 1,
    name,
    mode,
    cols: track.cols,
    rows: track.rows,
    tiles: track.tiles,
  });
const gapped = { ...SHORT_LOOP, tiles: SHORT_LOOP.tiles.filter((t) => !(t.x === 5 && t.y === 0)) };

async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());
const value = (page, id) => page.locator(`#${id}`).inputValue();
const names = (page) => page.locator("#name-value").textContent();
const box = (page, selector) => page.locator(selector).boundingBox();

test("menu sliders: Track type, Track name and Laps, and no track rows or laps buttons", async ({
  page,
}) => {
  await open(page);
  for (const id of ["slide-type", "slide-name", "slide-laps"]) {
    await expect(page.locator(`#${id}`)).toBeVisible();
    const b = await box(page, `#${id}`);
    expect(b.height, id).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator("#tracks")).toHaveCount(0);
  await expect(page.locator("[data-laps]")).toHaveCount(0);
  expect(await page.locator("#type-value").textContent()).toBe("Loop");
  expect(await names(page)).toBe("Short loop");
  expect(await page.locator("#laps-value").textContent()).toBe("3 laps");
  expect(await value(page, "slide-laps")).toBe("3");
});

test("track type: A to B holds the built-in A to B then the saved ones, and Laps hides but keeps its space", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:k": entry("Kitchen", "laps", KITCHEN),
    "tabletop-racers:track:r": entry("Route", "aToB", RUN),
  });
  const before = (await box(page, "#menu-card")).height;
  // Loop: Random, the eight loops, Kitchen.
  expect(await page.locator("#slide-name").getAttribute("max")).toBe("9");
  await slide(page, "slide-type", 1);
  expect(await page.locator("#type-value").textContent()).toBe("A to B");
  expect(await page.locator("#slide-name").getAttribute("max")).toBe("1");
  expect(await names(page)).toBe("A to B");
  await slide(page, "slide-name", 1);
  expect(await names(page)).toBe("Route");
  await expect(page.locator("#laps")).toBeHidden();
  expect(await page.locator("#laps").evaluate((el) => getComputedStyle(el).visibility)).toBe(
    "hidden",
  );
  expect((await box(page, "#menu-card")).height).toBe(before);
  // Hidden from Tab and from screen readers.
  await expect(page.locator("#slide-laps")).toBeHidden();
});

test("track name: a saved loop shows on the right, Race names it, Edit and Delete work on it", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Kitchen run", "laps", KITCHEN) });
  await expect(page.getByRole("button", { name: "Edit" })).toBeDisabled();
  await pick(page, "Kitchen run");
  expect(await names(page)).toBe("Kitchen run");
  await expect(page.getByRole("button", { name: /^Race, Kitchen run, 3 laps$/ })).toBeVisible();
  await slide(page, "slide-laps", 2);
  await expect(page.getByRole("button", { name: /^Race, Kitchen run, 2 laps$/ })).toBeVisible();
  expect(await page.locator("#slide-name").getAttribute("aria-valuetext")).toBe("Kitchen run");
  await expect(page.getByRole("button", { name: "Edit" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Delete track" })).toBeEnabled();
  await tap(page, "Delete track");
  await settle(page);
  await tap(page, "Delete");
  expect(await names(page)).toBe("Random");
});

test("switching type picks the track last chosen under it, and keeps the laps", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:k": entry("Kitchen", "laps", KITCHEN),
    "tabletop-racers:track:r": entry("Route", "aToB", RUN),
  });
  await pick(page, "Kitchen");
  await slide(page, "slide-laps", 4);
  await pick(page, "Route");
  expect(await names(page)).toBe("Route");
  await slide(page, "slide-type", 0);
  expect(await names(page)).toBe("Kitchen");
  expect(await value(page, "slide-laps")).toBe("4");
  // A track never chosen under a type: its first track.
  await slide(page, "slide-name", 0);
  await slide(page, "slide-type", 1);
  expect(await names(page)).toBe("Route");
});

test("the table behind follows Track name, stop by stop", async ({ page }) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Kitchen", "laps", KITCHEN) });
  const shown = () => page.evaluate(() => window.__game.shown());
  const first = await shown();
  await slide(page, "slide-name", 2);
  const second = await shown();
  await slide(page, "slide-name", 9);
  const third = await shown();
  expect(new Set([first.key, second.key, third.key]).size).toBe(3);
  expect(third.key).toMatch(/^saved:/);
});

test("many tracks: 20 saved loops, no tick marks, and the slider still snaps to each", async ({
  page,
}) => {
  await open(page);
  const items = {};
  for (let i = 1; i <= 20; i++) {
    items[`tabletop-racers:track:t${String(i).padStart(2, "0")}`] = entry(
      `Track ${i}`,
      "laps",
      loops(20)[i - 1],
    );
  }
  await seed(page, items);
  expect(await page.locator("#slide-name").getAttribute("max")).toBe("28");
  expect(await page.locator("#slide-name").getAttribute("step")).toBe("1");
  await expect(page.locator("#row-name .ticks i")).toHaveCount(0);
  // Every stop is a track: Random and the eight built-in loops, then all 20 of the player's.
  const seen = new Set();
  for (let i = 0; i <= 28; i++) {
    await slide(page, "slide-name", i);
    seen.add(await names(page));
  }
  expect(seen.size).toBe(29);
});

test("few tracks: tick marks show while a type has 10 stops or fewer", async ({ page }) => {
  await open(page);
  await expect(page.locator("#row-name .ticks i")).toHaveCount(9);
});

test("unfinished track: last under both types with its note, and Race is disabled", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:g": entry("Gap", "laps", gapped),
    "tabletop-racers:track:k": entry("Kitchen", "laps", KITCHEN),
  });
  // Loop: Random, the eight loops, Kitchen, Gap.
  await slide(page, "slide-name", 10);
  expect(await names(page)).toBe("Gap · unfinished");
  await expect(page.getByRole("button", { name: /^Race/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Edit" })).toBeEnabled();
  // A to B: the built-in, then Gap.
  await slide(page, "slide-type", 1);
  await slide(page, "slide-name", 1);
  expect(await names(page)).toBe("Gap · unfinished");
  await expect(page.getByRole("button", { name: /^Race/ })).toBeDisabled();
  // The type decides: no laps under A to B.
  await expect(page.locator("#laps")).toBeHidden();
});

test("keyboard: arrows move a slider one stop, Enter on the menu starts the race", async ({
  page,
}) => {
  await open(page);
  await settle(page);
  await page.locator("#slide-name").focus();
  await page.keyboard.press("ArrowRight");
  expect(await names(page)).toBe("Long loop");
  await page.keyboard.press("ArrowLeft");
  expect(await names(page)).toBe("Short loop");
  await page.locator("#slide-laps").focus();
  await page.keyboard.press("End");
  expect(await page.locator("#laps-value").textContent()).toBe("5 laps");
  await page.keyboard.press("Home");
  expect(await page.locator("#laps-value").textContent()).toBe("1 lap");
  await expect(page.getByRole("button", { name: /^Race, Short loop, 1 lap$/ })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("one tap anywhere on a line gives one change", async ({ page }) => {
  await open(page);
  await settle(page);
  await page.evaluate(() => {
    window.__inputs = 0;
    document.getElementById("slide-laps").addEventListener("input", () => window.__inputs++);
  });
  const b = await box(page, "#slide-laps");
  await page.touchscreen.tap(b.x + b.width - 20, b.y + b.height / 2);
  await page.waitForTimeout(100);
  expect(await value(page, "slide-laps")).toBe("5");
  expect(await page.evaluate(() => window.__inputs)).toBe(1);
});

test("short phones: nothing scrolls, with many tracks too", async ({ page }) => {
  await open(page);
  const items = {};
  for (let i = 1; i <= 12; i++)
    items[`tabletop-racers:track:t${i}`] = entry(`Track ${i}`, "laps", loops(12)[i - 1]);
  await seed(page, items);
  for (const [width, height] of [
    [640, 320],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const scrolls = await page.evaluate(() => {
      const card = document.getElementById("menu-card");
      return (
        document.documentElement.scrollHeight > innerHeight ||
        document.documentElement.scrollWidth > innerWidth ||
        card.scrollHeight > card.clientHeight + 1
      );
    });
    expect(scrolls, `${width} by ${height}`).toBe(false);
    for (const id of ["slide-type", "slide-name", "slide-laps"]) {
      const b = await box(page, `#${id}`);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
    }
  }
});

test("dragging Track name across the stops keeps 60 frames a second on the Android", async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName !== "chromium",
    "frame timing is measured on the Android (Chromium) project",
  );
  await open(page);
  const items = {};
  for (let i = 1; i <= 8; i++)
    items[`tabletop-racers:track:t${i}`] = entry(`Track ${i}`, "laps", loops(12)[i - 1]);
  await seed(page, items);
  await settle(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 2 });
  await page.evaluate(() => {
    window.__frames = [];
    let last = performance.now();
    const tick = (now) => {
      window.__frames.push(now - last);
      last = now;
      window.__tick = requestAnimationFrame(tick);
    };
    window.__tick = requestAnimationFrame(tick);
  });
  const b = await box(page, "#slide-name");
  const y = b.y + b.height / 2;
  await page.mouse.move(b.x + 16, y);
  await page.mouse.down();
  for (let i = 0; i <= 60; i++) {
    await page.mouse.move(b.x + 16 + ((b.width - 32) * i) / 60, y);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  const frames = await page.evaluate(() => {
    cancelAnimationFrame(window.__tick);
    return window.__frames.slice(1);
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const sorted = [...frames].sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)];
  const slow = frames.filter((f) => f > 34).length / frames.length;
  expect(frames.length).toBeGreaterThan(30);
  expect(median).toBeLessThan(20);
  expect(slow).toBeLessThan(0.15);
  expect(await names(page)).toBe("Track 8");
});
