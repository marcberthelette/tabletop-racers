// The open table in the builder (spec 33-01): the Road / Table control, and every piece drawn as
// the course the table shows.
import { expect, test } from "@playwright/test";
import {
  confirmSave,
  open,
  openBuilder,
  openInBuilder,
  openSave,
  ready,
  tap,
  toHome,
  drag,
  toBuilderMenu,
  toManual,
  pickTable,
} from "./helpers.js";

const road = (page) => page.locator("#grid .cell[data-type='straight'] svg path");
const loops = (page) => page.locator("#course-layer circle");

const chosen = (page, table) => page.locator(`[data-table="${table}"]`);
/** A long loop on the builder's grid. */
async function lap(page) {
  const problems = await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Long loop");
  return problems;
}

test("table: Table takes the road off every piece and lines the course with cereal", async ({
  page,
}) => {
  const problems = await lap(page);
  await expect(chosen(page, "road")).toHaveAttribute("aria-pressed", "true");
  await expect(road(page).first()).toBeAttached();
  await expect(loops(page)).toHaveCount(0);
  await pickTable(page, "open");
  await toManual(page);
  await expect(chosen(page, "open")).toHaveAttribute("aria-pressed", "true");
  await expect(road(page)).toHaveCount(0);
  expect(await loops(page).count()).toBeGreaterThan(20);
  await expect(page.locator("#grid .cell[data-type='startFinish'] svg .start-line")).toBeAttached();
  await expect(page.locator("#build-race")).toBeEnabled();
  expect(problems).toEqual([]);
});

test("table: the palette and a dragged piece show the course, not the road", async ({ page }) => {
  await lap(page);
  const piece = page.locator("#palette [data-piece='straight']");
  await expect(piece.locator("circle")).toHaveCount(0);
  await pickTable(page, "open");
  await toManual(page);
  await expect(piece.locator("circle").first()).toBeAttached();
  await expect(piece.locator("path")).toHaveCount(0);
  await drag(page, piece, page.locator('#grid [data-x="5"][data-y="4"]'));
  await expect(page.locator("#ghost circle").first()).toBeAttached();
  await expect(page.locator("#ghost path")).toHaveCount(0);
});

test("table: Undo brings the road and the control back", async ({ page }) => {
  await lap(page);
  await pickTable(page, "open");
  await toManual(page);
  await tap(page, "Undo");
  await toBuilderMenu(page);
  await expect(chosen(page, "road")).toHaveAttribute("aria-pressed", "true");
  await expect(road(page).first()).toBeAttached();
  await expect(loops(page)).toHaveCount(0);
});

test("table: a saved open table opens on Table", async ({ page }) => {
  await lap(page);
  await pickTable(page, "open");
  await toManual(page);
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await expect(chosen(page, "open")).toHaveAttribute("aria-pressed", "true");
  await expect(loops(page).first()).toBeAttached();
});

test("table: More holds Random boosts and no Open table switch", async ({ page }) => {
  await lap(page);
  await tap(page, "More");
  await expect(page.locator("#build-boosts")).toBeVisible();
  await expect(page.locator("#build-open-table")).toHaveCount(0);
});

test("table: every builder button fits a 568 by 320 screen, 44 pixels or more", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await lap(page);
  await pickTable(page, "open");
  await toManual(page);
  for (const b of await page.locator("#builder .build-side button:visible").all()) {
    const box = await b.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(568);
    expect(box.y + box.height).toBeLessThanOrEqual(320);
  }
});
