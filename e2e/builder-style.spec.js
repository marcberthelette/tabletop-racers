import { expect, test } from "@playwright/test";
import { drag, open, tap } from "./helpers.js";

// Spec 07-03: the builder's palette, actions and dialogs are the world's panels.

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);

/** The panel colour as the page shows it, so a panel is compared with the world's data. */
const panelColour = (page) =>
  page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.background = "var(--panel-bg)";
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });

const box = (page, selector) => page.locator(selector).boundingBox();
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

test("builder panels: palette and actions are on the world's panel, the grid keeps its size", async ({
  page,
}) => {
  await open(page);
  await tap(page, "New track");
  const bg = await panelColour(page);
  for (const selector of ["#palette", ".build-side"]) {
    const style = await page
      .locator(selector)
      .evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderRadius]);
    expect(style[0], selector).toBe(bg);
    expect(parseFloat(style[1]), selector).toBeGreaterThan(0);
  }
  const { width, height } = page.viewportSize();
  const first = await cell(page, 0, 0).boundingBox();
  const heightBound = (height - 44) / 8;
  const widthBound = (width - 184) / 12;
  // The cells shrink by no more than the panels' padding, and not at all where height sets them.
  expect(first.width).toBeGreaterThanOrEqual(Math.min(heightBound, widthBound) - 3);
  if (heightBound < widthBound - 3) expect(first.width).toBeGreaterThanOrEqual(heightBound - 0.5);
  // The corner cells all still show.
  for (const [x, y] of [
    [0, 0],
    [11, 0],
    [0, 7],
    [11, 7],
  ]) {
    const b = await cell(page, x, y).boundingBox();
    expect(b.x + b.width).toBeLessThanOrEqual(width);
    expect(b.y + b.height).toBeLessThanOrEqual(height);
  }
});

test("small phone: each panel is inside the screen, off the grid, with 44 pixel targets", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, "New track");
  const grid = await box(page, "#grid");
  for (const selector of ["#palette", ".build-side"]) {
    const b = await box(page, selector);
    expect(b.x, selector).toBeGreaterThanOrEqual(0);
    expect(b.y, selector).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width, selector).toBeLessThanOrEqual(568);
    expect(b.y + b.height, selector).toBeLessThanOrEqual(320);
    expect(overlaps(b, grid), selector).toBe(false);
  }
  const cellSize = (await cell(page, 0, 0).boundingBox()).width;
  expect(cellSize).toBeGreaterThanOrEqual(29);
  expect(cellSize).toBeLessThanOrEqual(32);
  for (const name of ["Laps", "A to B"]) {
    const b = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(b.width, name).toBeGreaterThanOrEqual(44);
    expect(b.height, name).toBeGreaterThanOrEqual(44);
  }
  // Laps and A to B are one joined row.
  const laps = await page.getByRole("button", { name: "Laps", exact: true }).boundingBox();
  const aToB = await page.getByRole("button", { name: "A to B", exact: true }).boundingBox();
  expect(Math.abs(laps.y - aToB.y)).toBeLessThan(1);
});

test("problem messages are readable under the grid", async ({ page }) => {
  await open(page);
  await tap(page, "New track");
  const colour = await page.locator("#problems").evaluate((el) => getComputedStyle(el).color);
  expect(colour).toBe("rgb(255, 209, 102)");
});

test("the save dialog is a panel over a dim, and the builder behind cannot be reached", async ({
  page,
}) => {
  await open(page);
  await tap(page, "New track");
  await tap(page, "Save");
  const bg = await panelColour(page);
  await expect(page.locator("#save-card")).toBeVisible();
  expect(
    await page.locator("#save-card").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe(bg);
  expect(
    await page.locator("#save-dialog").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe("rgba(0, 0, 0, 0)");
  expect(await page.locator("#builder").evaluate((el) => el.inert)).toBe(true);
  await tap(page, "Cancel");
  // Still shut for a moment, so a double tap cannot reach a cell underneath.
  expect(await page.locator("#builder").evaluate((el) => el.inert)).toBe(true);
  await expect.poll(() => page.locator("#builder").evaluate((el) => el.inert)).toBe(false);
});

test("a double tap on Save track saves once and turns no tile", async ({ page }) => {
  await open(page);
  await tap(page, "New track");
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 3, 2));
  await tap(page, "Save");
  await page.locator("#track-name").fill("Kitchen");
  await page.evaluate(() => {
    const down = () => new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" });
    document.getElementById("save-confirm").dispatchEvent(down());
    document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.dispatchEvent(down());
  });
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          Object.keys(localStorage).filter((k) => k.startsWith("tabletop-racers:track:")).length,
      ),
    )
    .toBe(1);
});

test("Discard changes? is a panel and shuts the builder behind it", async ({ page }) => {
  await open(page);
  await tap(page, "New track");
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 3, 2));
  await tap(page, "Menu");
  await expect(page.locator("#confirm-card")).toBeVisible();
  expect(await page.locator("#builder").evaluate((el) => el.inert)).toBe(true);
  await tap(page, "Keep editing");
  await expect.poll(() => page.locator("#builder").evaluate((el) => el.inert)).toBe(false);
});
