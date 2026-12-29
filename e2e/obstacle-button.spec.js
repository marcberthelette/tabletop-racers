// Spec 33-04: Generate obstacles, while obstacles are edited.
import { expect, test } from "@playwright/test";
import {
  open,
  openBuilder,
  openInBuilder,
  ready,
  tap,
  tapId,
  toHome,
  unguarded,
} from "./helpers.js";

const button = (page, name) => page.getByRole("button", { name, exact: true });
const panel = (page) => page.locator("#obstacles");
const layer = (page) => page.locator("#spot-layer [class^='item-']");
const tiles = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#grid .cell[data-type]")].map(
      (c) => `${c.dataset.x},${c.dataset.y},${c.dataset.type},${c.dataset.rotation}`,
    ),
  );
const picked = (page) => page.locator("#obstacles button[aria-pressed='true']").allTextContents();

async function editing(page) {
  const problems = await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Long loop");
  await tap(page, "Obstacles");
  return problems;
}

async function lay(page, amount) {
  await tap(page, "Generate obstacles");
  if (amount) await tapId(page, `#obstacles [data-amount="${amount}"]`);
  await tapId(page, "#obstacles-go");
  await expect(panel(page)).toBeHidden();
}

test("obstacles: their screen offers Generate obstacles, and Back the usual Generate", async ({
  page,
}) => {
  await editing(page);
  await expect(button(page, "Generate obstacles")).toBeVisible();
  await expect(button(page, "Generate")).toHaveCount(0);
  await tapId(page, "#tool-back");
  await expect(button(page, "Generate")).toBeVisible();
});

test("obstacles: Few lays some, keeps the tiles and leaves Race on; Undo takes them back", async ({
  page,
}) => {
  const problems = await editing(page);
  const before = await tiles(page);
  await tap(page, "Generate obstacles");
  expect(await picked(page)).toEqual(["Some"]);
  await tapId(page, '#obstacles [data-amount="few"]');
  await tapId(page, "#obstacles-go");
  await expect(layer(page).first()).toBeAttached();
  expect(await tiles(page)).toEqual(before);
  await expect(button(page, "Generate obstacles")).toBeVisible();
  await tap(page, "Undo");
  await expect(layer(page)).toHaveCount(0);
  await tapId(page, "#tool-back");
  await expect(page.locator("#manual-race")).toBeEnabled();
  expect(problems).toEqual([]);
});

test("obstacles: a second tap replaces them without asking; a spot placed by hand is asked about", async ({
  page,
}) => {
  await editing(page);
  await lay(page);
  const first = await page.locator("#spot-layer").innerHTML();
  await lay(page);
  expect(await page.locator("#spot-layer").innerHTML()).not.toBe(first);
  await tap(page, "Undo");
  await lay(page);
  await expect(page.getByText("Replace the obstacles?")).toBeVisible();
  const kept = await page.locator("#spot-layer").innerHTML();
  await unguarded(page);
  await tap(page, "Keep editing");
  expect(await page.locator("#spot-layer").innerHTML()).toBe(kept);
});

test("obstacles: the amount is remembered after a reload", async ({ page }) => {
  await editing(page);
  await lay(page, "many");
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Long loop");
  await tap(page, "Obstacles");
  await tap(page, "Generate obstacles");
  expect(await picked(page)).toEqual(["Many"]);
});

test("obstacles: Close, a tap outside and Esc change nothing; the panel fits a small phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await editing(page);
  await tap(page, "Generate obstacles");
  for (const b of await page.locator("#obstacles button").all()) {
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(320);
  }
  await tapId(page, "#obstacles-close");
  await expect(panel(page)).toBeHidden();
  await tap(page, "Generate obstacles");
  await unguarded(page);
  await page.keyboard.press("Escape");
  await expect(panel(page)).toBeHidden();
  await expect(layer(page)).toHaveCount(0);
  const side = await button(page, "Generate obstacles").boundingBox();
  expect(side.height).toBeGreaterThanOrEqual(44);
  const race = await page.locator("#tool-back").boundingBox();
  expect(race.y + race.height).toBeLessThanOrEqual(320);
});
