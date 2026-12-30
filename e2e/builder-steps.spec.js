// Step by step building in the builder (spec 26-03).
import { expect, test } from "@playwright/test";
import { guide, placeStart } from "../src/game/guide.js";
import { emptyTrack } from "../src/game/builder.js";
import { mulberry32 } from "../src/game/rng.js";
import {
  drag,
  newTrack,
  open,
  saveAs,
  tap,
  tapId,
  touch,
  generateHere,
  toManual,
} from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const line = (page) => page.locator("#problems");
const choices = (page) => page.locator("#palette [data-choice]");
const car = (page) => page.locator("#step-car");
const marked = (page) => page.locator("#grid [data-next]");
const tiles = (page) => page.locator("#grid [data-type]");
const done = (page) => page.getByRole("button", { name: "Done" });
const race = (page) => page.getByRole("button", { name: "Race", exact: true });

/** Track Builder, New track, then Step by step. */
async function steps(page) {
  await newTrack(page);
  await enter(page);
}
async function enter(page) {
  await tapId(page, "#build-steps");
}
/** A tap on a cell, after the pause that follows each placement. */
async function press(page, x, y) {
  await page.waitForTimeout(350);
  await touch(page, cell(page, x, y));
}
/** Tap the offered piece that lands as `tile`. */
async function pick(page, tile) {
  await page.waitForTimeout(350);
  const key = `${tile.type} ${tile.x},${tile.y} ${tile.rotation} ${tile.flip === true}`;
  await page.locator(`#palette [data-choice="${key}"]`).dispatchEvent("pointerdown");
}
/** The pieces of a seeded route from a start on (5, 3), until it closes. */
function route(seed) {
  const rng = mulberry32(seed);
  let track = placeStart(emptyTrack(), 5, 3);
  const taken = [];
  for (let found = guide(track); found.state === "open"; found = guide(track)) {
    const choice = found.choices[Math.floor(rng() * found.choices.length)];
    taken.push(choice.tile);
    track = choice.track;
  }
  return taken;
}

test("place the start: the car faces east and the next cell is lit", async ({ page }) => {
  const problems = await open(page);
  await steps(page);
  await expect(line(page)).toHaveText("Tap where the start goes");
  await expect(done(page)).toBeVisible();
  await expect(choices(page)).toHaveCount(0);
  for (const name of ["Straight", "Flip"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
  }
  await expect(page.getByRole("button", { name: "Checkpoints", exact: true })).toBeDisabled();
  await press(page, 5, 3);
  await expect(cell(page, 5, 3)).toHaveAttribute("data-type", "startFinish");
  await expect(car(page)).toHaveAttribute("data-dir", "1");
  await expect(marked(page)).toHaveCount(1);
  await expect(cell(page, 6, 3)).toHaveAttribute("data-next", "");
  await expect(choices(page)).toHaveCount(11);
  expect(problems).toEqual([]);
});

test("turn it: the lone start turns to the next way", async ({ page }) => {
  await open(page);
  await steps(page);
  await press(page, 5, 3);
  await press(page, 5, 3);
  await expect(car(page)).toHaveAttribute("data-dir", "2");
  await expect(cell(page, 5, 4)).toHaveAttribute("data-next", "");
});

test("corner: nothing is placed and the line says why", async ({ page }) => {
  await open(page);
  await steps(page);
  await press(page, 0, 0);
  await expect(line(page)).toHaveText("No room for a start line here");
  await expect(tiles(page)).toHaveCount(0);
});

test("add a piece: it joins the road, and the car is at its far end; undo takes it back", async ({
  page,
}) => {
  await open(page);
  await steps(page);
  await press(page, 5, 3);
  const curve = guide(placeStart(emptyTrack(), 5, 3)).choices.find((c) => c.tile.type === "curve");
  await pick(page, curve.tile);
  await expect(cell(page, 6, 3)).toHaveAttribute("data-type", "curve");
  const after = guide(curve.track);
  await expect(car(page)).toHaveAttribute("data-dir", String(after.end.dir));
  await expect(car(page)).toHaveAttribute("data-at", "6,3");

  await tap(page, "Undo");
  await expect(tiles(page)).toHaveCount(1);
  await expect(car(page)).toHaveAttribute("data-at", "5,3");
  await expect(done(page)).toBeVisible();
});

test("undo after three added pieces: the last is gone and the car is back one", async ({
  page,
}) => {
  await open(page);
  await steps(page);
  await press(page, 5, 3);
  const added = route(3).slice(0, 3);
  for (const tile of added) await pick(page, tile);
  await expect(tiles(page)).toHaveCount(4);
  const two = placeStart(emptyTrack(), 5, 3);
  two.tiles.push(added[0], added[1]);
  const before = guide(two).end;
  await tap(page, "Undo");
  await expect(tiles(page)).toHaveCount(3);
  await expect(car(page)).toHaveAttribute("data-at", `${before.cells[0].x},${before.cells[0].y}`);
  await expect(car(page)).toHaveAttribute("data-dir", String(before.dir));
  await expect(done(page)).toBeVisible();
});

test("placed pieces cannot be touched, and Done keeps them", async ({ page }) => {
  await open(page);
  await steps(page);
  await press(page, 5, 3);
  const [first] = guide(placeStart(emptyTrack(), 5, 3)).choices;
  await pick(page, first.tile);
  await press(page, 6, 3);
  await drag(page, cell(page, 6, 3), cell(page, 9, 6));
  await press(page, 5, 3);
  await press(page, 1, 1);
  await expect(tiles(page)).toHaveCount(2);
  await expect(cell(page, 6, 3)).toHaveAttribute("data-rotation", String(first.tile.rotation));
  // Picking it again does nothing.
  await enter(page);
  await expect(done(page)).toBeVisible();
  await tapId(page, "#build-done");
  await expect(done(page)).toBeHidden();
  await expect(tiles(page)).toHaveCount(2);
  await expect(car(page)).toBeHidden();
  await expect(marked(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Straight", exact: true })).toBeVisible();
});

test("close: the last piece turns the mode off and Race is offered; a save on the menu ends it", async ({
  page,
}) => {
  await open(page);
  await steps(page);
  await press(page, 5, 3);
  const taken = route(3);
  for (const tile of taken.slice(0, -1)) await pick(page, tile);
  // Save is on the builder menu (spec 34-04): going there ends the mode, and it takes up again.
  await saveAs(page, "Sticky Toast");
  await expect(done(page)).toBeHidden();
  await enter(page);
  await pick(page, taken.at(-1));
  await expect(line(page)).toHaveText("Loop closed: ready to race");
  await expect(done(page)).toBeHidden();
  await expect(race(page)).toBeEnabled();
  // Picked on a closed loop: said, and the mode stays off.
  await enter(page);
  await expect(line(page)).toHaveText("Loop closed: ready to race");
  await expect(done(page)).toBeHidden();
});

test("clear first: a grid with a stray piece is cleared after asking, and undo brings it back", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Straight", exact: true }), cell(page, 2, 2));
  await enter(page);
  await expect(page.locator("#confirm-text")).toHaveText("Clear the grid and start again?");
  await tapId(page, "#confirm-cancel");
  await expect(done(page)).toBeHidden();
  await expect(tiles(page)).toHaveCount(1);
  await page.waitForTimeout(400);
  await enter(page);
  await tapId(page, "#confirm-ok");
  await expect(tiles(page)).toHaveCount(0);
  await expect(line(page)).toHaveText("Tap where the start goes");
  await page.waitForTimeout(400);
  // The stray piece back: no road to follow, so the mode goes.
  await tap(page, "Undo");
  await expect(tiles(page)).toHaveCount(1);
  await expect(done(page)).toBeHidden();
});

test("open and a generated track turn the mode off", async ({ page }) => {
  await open(page);
  await steps(page);
  await generateHere(page, { replace: true });
  await expect.poll(() => tiles(page).count()).toBeGreaterThan(1);
  await expect(done(page)).toBeHidden();
  // New track starts with the mode off; then on again, and Open.
  await tap(page, "More");
  await tap(page, "New track");
  await tapId(page, "#confirm-ok");
  await toManual(page);
  await expect(tiles(page)).toHaveCount(0);
  await page.waitForTimeout(400);
  await enter(page);
  await expect(done(page)).toBeVisible();
  await tap(page, "Open");
  await tapId(page, "#confirm-ok");
  await tapId(page, "#picker-back");
  await toManual(page);
  await expect(done(page)).toBeHidden();
});

test("at 568 by 320, nine choices and Done are on the screen", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await steps(page);
  await press(page, 5, 3);
  await expect(choices(page)).toHaveCount(11);
  for (const button of [...(await choices(page).all()), done(page)]) {
    const b = await button.boundingBox();
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(568);
    expect(b.y + b.height).toBeLessThanOrEqual(320);
  }
});
