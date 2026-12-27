// Spec 25-07: the choices behind Generate.
import { expect, test } from "@playwright/test";
import { roadLength } from "../src/game/generate.js";
import { drag, newTrack, open, ready, tap, tapId, toHome, openBuilder } from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const picked = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#generate button[aria-pressed="true"]')].map(
      (b) => b.textContent,
    ),
  );
const tiles = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#grid .cell[data-type]")].map((c) => ({
      x: Number(c.dataset.x),
      y: Number(c.dataset.y),
      type: c.dataset.type,
      rotation: Number(c.dataset.rotation),
      ...(c.hasAttribute("data-flip") ? { flip: true } : {}),
    })),
  );
const panel = (page) => page.locator("#generate");

async function emptyBuilder(page) {
  await open(page);
  await newTrack(page);
  await expect(page.locator("#grid")).toBeVisible();
}

test("first time: Medium and Both are picked, and the panel fits a small phone", async ({
  page,
}) => {
  await emptyBuilder(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, "Generate");
  await expect(panel(page)).toBeVisible();
  expect(await picked(page)).toEqual(["Medium", "Both", "Yes"]);
  for (const button of await page.locator("#generate button").all()) {
    const b = await button.boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(320);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
});

test("generate: Small and Wide gives a small all-wide lap, remembered after a reload", async ({
  page,
}) => {
  await emptyBuilder(page);
  await tap(page, "Generate");
  await tapId(page, '#generate [data-length="small"]');
  await tapId(page, '#generate [data-road="wide"]');
  await tapId(page, "#generate-go");
  await expect(panel(page)).toBeHidden();
  await expect(page.locator("#build-race")).toBeEnabled();
  const found = await tiles(page);
  expect(found.every((t) => t.type.startsWith("wide"))).toBe(true);
  expect(roadLength({ cols: 12, rows: 8, tiles: found })).toBeLessThanOrEqual(21);
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Generate");
  expect(await picked(page)).toEqual(["Small", "Wide", "Yes"]);
});

test("close: the button, a tap outside and Esc leave the grid and the choices as they were", async ({
  page,
}) => {
  await emptyBuilder(page);
  for (const close of [
    () => tapId(page, "#generate-close"),
    async () => {
      await page.waitForTimeout(350);
      await page.locator("#generate").dispatchEvent("pointerdown");
    },
    async () => {
      await page.waitForTimeout(350);
      await page.keyboard.press("Escape");
    },
  ]) {
    await tap(page, "Generate");
    await tapId(page, '#generate [data-length="long"]');
    await close();
    await expect(panel(page)).toBeHidden();
    await expect(page.locator("#grid [data-type]")).toHaveCount(0);
  }
  await tap(page, "Generate");
  expect(await picked(page)).toEqual(["Medium", "Both", "Yes"]);
});

test("edited grid: the panel's Generate asks before replacing, and keeps the choice", async ({
  page,
}) => {
  await emptyBuilder(page);
  await drag(page, page.getByRole("button", { name: "Curve", exact: true }), cell(page, 3, 3));
  await tap(page, "Generate");
  await tapId(page, '#generate [data-road="skinny"]');
  await tapId(page, "#generate-go");
  await expect(panel(page)).toBeHidden();
  await expect(page.getByText("Replace the tiles on the grid?")).toBeVisible();
  await tap(page, "Keep editing");
  await expect(page.locator("#grid [data-type]")).toHaveCount(1);
  await page.waitForTimeout(350);
  await tap(page, "Generate");
  expect(await picked(page)).toEqual(["Medium", "Skinny", "Yes"]);
});

test("extras: Yes by default, a jump, cross or junction comes with the track", async ({ page }) => {
  await emptyBuilder(page);
  await tap(page, "Generate");
  expect(await picked(page)).toContain("Yes");
  await tapId(page, "#generate-go");
  const found = await tiles(page);
  expect(found.some((t) => ["jump", "cross", "junction"].includes(t.type))).toBe(true);
  await expect(page.locator("#build-race")).toBeEnabled();
});

test("extras: No gives a plain track and is remembered after a reload", async ({ page }) => {
  await emptyBuilder(page);
  await tap(page, "Generate");
  await tapId(page, '#generate [data-extras="no"]');
  await tapId(page, "#generate-go");
  const found = await tiles(page);
  expect(found.some((t) => ["jump", "cross", "junction"].includes(t.type))).toBe(false);
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Generate");
  expect(await picked(page)).toContain("No");
});

test("extras: with Wide picked the row is dimmed and reads Narrow road only", async ({ page }) => {
  await emptyBuilder(page);
  await tap(page, "Generate");
  await expect(page.locator("#generate-extras")).toHaveText("Extras");
  await tapId(page, '#generate [data-road="wide"]');
  await expect(page.locator("#generate-extras")).toHaveText("Narrow road only");
  for (const b of await page.locator("#generate [data-extras]").all()) {
    await expect(b).toBeDisabled();
  }
  await tapId(page, '#generate [data-road="both"]');
  await expect(page.locator("#generate [data-extras='yes']")).toBeEnabled();
});
