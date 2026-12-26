// Undo and redo in the builder (spec 26-01).
import { expect, test } from "@playwright/test";
import {
  KITCHEN,
  drag,
  newTrack,
  open,
  openInBuilder,
  pickCard,
  ready,
  saveAs,
  tap,
  tapId,
  touch,
} from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const undo = (page) => page.getByRole("button", { name: "Undo" });
const redo = (page) => page.getByRole("button", { name: "Redo" });
const straight = (page) => page.getByRole("button", { name: "Straight", exact: true });
/** Every tile on the grid, as "x,y type rotation". */
const grid = (page) =>
  page
    .locator("#grid [data-type]")
    .evaluateAll((cells) =>
      cells.map((c) => `${c.dataset.x},${c.dataset.y} ${c.dataset.type} ${c.dataset.rotation}`),
    );

test("take back a piece and bring it back", async ({ page }) => {
  const problems = await open(page);
  await newTrack(page);
  await expect(undo(page)).toBeDisabled();
  await expect(redo(page)).toBeDisabled();
  await drag(page, straight(page), cell(page, 3, 2));
  await tap(page, "Undo");
  expect(await grid(page)).toEqual([]);
  await expect(undo(page)).toBeDisabled();
  await expect(redo(page)).toBeEnabled();
  await tap(page, "Redo");
  expect(await grid(page)).toEqual(["3,2 straight 0"]);
  await expect(redo(page)).toBeDisabled();
  expect(problems).toEqual([]);
});

test("a piece dropped over two others: undo brings both back", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, straight(page), cell(page, 3, 2));
  await drag(page, straight(page), cell(page, 4, 2));
  await touch(page, cell(page, 4, 2));
  const before = await grid(page);
  await drag(page, page.getByRole("button", { name: "Wide bend" }), cell(page, 3, 2));
  expect(await grid(page)).toHaveLength(1);
  await tap(page, "Undo");
  expect(await grid(page)).toEqual(before);
});

test("after Generate, undo brings the placed tiles back", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, straight(page), cell(page, 0, 0));
  const before = await grid(page);
  await tap(page, "Generate");
  await tapId(page, "#generate-go");
  await tapId(page, "#confirm-ok");
  await expect.poll(async () => (await grid(page)).length).toBeGreaterThan(1);
  await tap(page, "Undo");
  expect(await grid(page)).toEqual(before);
});

test("a new edit after undo leaves nothing to redo", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, straight(page), cell(page, 3, 2));
  await tap(page, "Undo");
  await expect(redo(page)).toBeEnabled();
  await drag(page, straight(page), cell(page, 6, 2));
  await expect(redo(page)).toBeDisabled();
});

test("another track starts with nothing to undo or redo", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, straight(page), cell(page, 3, 2));
  await drag(page, straight(page), cell(page, 6, 2));
  await tap(page, "Undo");
  await expect(undo(page)).toBeEnabled();
  await expect(redo(page)).toBeEnabled();
  await tap(page, "Open");
  await tapId(page, "#confirm-ok");
  await tapId(page, "#picker-back");
  // Back from the picker leaves the grid, and its history, as they were.
  await expect(undo(page)).toBeEnabled();
  await tap(page, "Open");
  await tapId(page, "#confirm-ok");
  await pickCard(page, "Short loop");
  await expect(undo(page)).toBeDisabled();
  await expect(redo(page)).toBeDisabled();
});

test("undoing back to the saved tiles leaves without asking", async ({ page }) => {
  await open(page);
  await page.evaluate((track) => {
    localStorage.setItem(
      "tabletop-racers:track:kitchen",
      JSON.stringify({ version: 1, name: "Sticky Toast", mode: "laps", ...track }),
    );
  }, KITCHEN);
  await page.reload();
  await ready(page);
  await newTrack(page);
  await openInBuilder(page, "Sticky Toast");
  const before = await grid(page);
  await drag(page, straight(page), cell(page, 11, 7));
  await tap(page, "Undo");
  expect(await grid(page)).toEqual(before);
  await tap(page, "Back");
  await expect(page.locator("#confirm-text")).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.__game.screen())).not.toBe("builder");
});

test("save keeps the history, and undo stops a drag still held", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, straight(page), cell(page, 3, 2));
  await saveAs(page, "Sticky Toast");
  await expect(undo(page)).toBeEnabled();
  const held = await cell(page, 3, 2).boundingBox();
  await cell(page, 3, 2).dispatchEvent("pointerdown", {
    pointerId: 7,
    clientX: held.x + 2,
    clientY: held.y + 2,
  });
  await tap(page, "Undo");
  const to = await cell(page, 8, 6).boundingBox();
  await page.evaluate(
    ([x, y]) =>
      dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, clientX: x, clientY: y })),
    [to.x + 2, to.y + 2],
  );
  expect(await grid(page)).toEqual([]);
});

for (const [width, height, least] of [
  [568, 320, 24],
  [844, 390, 28],
]) {
  test(`both buttons, the message and the grid fit at ${width} by ${height}`, async ({ page }) => {
    await open(page);
    await page.setViewportSize({ width, height });
    await newTrack(page);
    await tap(page, "Generate");
    await tapId(page, "#generate-go");
    await drag(page, straight(page), cell(page, 0, 0));
    const box = async (selector) => page.locator(selector).boundingBox();
    const [grid_, back, line, again] = [
      await box("#grid"),
      await box("#build-undo"),
      await box("#problems"),
      await box("#build-redo"),
    ];
    for (const b of [grid_, back, line, again]) {
      expect(b.x).toBeGreaterThanOrEqual(0);
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width).toBeLessThanOrEqual(width);
      expect(b.y + b.height).toBeLessThanOrEqual(height);
    }
    for (const b of [back, again]) {
      expect(b.width).toBeGreaterThanOrEqual(44);
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(b.y).toBeGreaterThanOrEqual(grid_.y + grid_.height);
    }
    expect(back.x + back.width).toBeLessThanOrEqual(line.x);
    expect(line.x + line.width).toBeLessThanOrEqual(again.x);
    expect((await cell(page, 0, 0).boundingBox()).width).toBeGreaterThanOrEqual(least);
  });
}

test("both buttons are drawn in the panel's ink, readable on the screen", async ({ page }) => {
  await open(page);
  await newTrack(page);
  const colour = (selector) => page.locator(selector).evaluate((el) => getComputedStyle(el).color);
  const ink = await colour("#palette");
  for (const selector of ["#build-undo", "#build-redo"]) {
    expect(await colour(selector), selector).toBe(ink);
  }
});
