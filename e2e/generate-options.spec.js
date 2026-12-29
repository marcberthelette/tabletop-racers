// The Generate screen's Length (specs 25-07 and 34-08): its Road and Extras choices are gone.
import { expect, test } from "@playwright/test";
import { emptyTrack } from "../src/game/builder.js";
import { generateLap } from "../src/game/generate.js";
import {
  drag,
  newTrack,
  open,
  openBuilder,
  ready,
  tap,
  tapId,
  toBuilderMenu,
  toHome,
} from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const picked = (page) =>
  page.locator('#generate [data-length][aria-pressed="true"]').allTextContents();
const screen = (page) => page.evaluate(() => window.__game.screen());

async function emptyBuilder(page) {
  await open(page);
  await newTrack(page);
  await expect(page.locator("#grid")).toBeVisible();
}

test("first time: Medium is picked, with no Road or Extras, on a small phone", async ({ page }) => {
  await emptyBuilder(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, "Generate");
  await expect(page.locator("#generate")).toBeVisible();
  expect(await picked(page)).toEqual(["Medium"]);
  await expect(page.locator("#generate [data-road], #generate [data-extras]")).toHaveCount(0);
  for (const button of await page.locator("#generate button").all()) {
    const b = await button.boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(320);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
});

test("Small gives a small lap, and the length is remembered after a reload", async ({ page }) => {
  await emptyBuilder(page);
  await tap(page, "Generate");
  await tapId(page, '#generate [data-length="small"]');
  await page.evaluate(() => window.__game.generate(7));
  const small = generateLap(7, emptyTrack(), { length: "small", road: "both", extras: true });
  await expect(page.locator("#generate-view > svg")).toHaveAttribute(
    "data-tiles",
    String(small.tiles.length),
  );
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Generate");
  expect(await picked(page)).toEqual(["Small"]);
});

test("Back and Esc leave the grid as it was, and the length tapped is kept", async ({ page }) => {
  await emptyBuilder(page);
  for (const close of [
    () => tapId(page, "#generate-back"),
    async () => {
      await page.waitForTimeout(350);
      await page.keyboard.press("Escape");
    },
  ]) {
    await tap(page, "Generate");
    await tapId(page, '#generate [data-length="long"]');
    await close();
    await expect.poll(() => screen(page)).toBe("builder");
    await expect(page.locator("#grid [data-type]")).toHaveCount(0);
  }
  await tap(page, "Generate");
  expect(await picked(page)).toEqual(["Long"]);
});

test("edited grid: Generate asks before replacing, and Keep editing keeps it", async ({ page }) => {
  await emptyBuilder(page);
  await drag(page, page.getByRole("button", { name: "Curve", exact: true }), cell(page, 3, 3));
  await tap(page, "Generate");
  await tapId(page, "#generate-go");
  await expect(page.getByText("Replace the tiles on the grid?")).toBeVisible();
  await tap(page, "Keep editing");
  await toBuilderMenu(page);
  await expect(page.locator("#menu-view > svg")).toHaveAttribute("data-tiles", "1");
});
