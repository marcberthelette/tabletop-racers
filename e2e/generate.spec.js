import { expect, test } from "@playwright/test";
import { checkTrack } from "../src/game/track.js";
import { autopilot } from "../tests/autopilot.js";
import { drag, open, pick, skipCountdown, tap, touch, newTrack } from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const generate = (page, seed) => page.evaluate((s) => window.__game.generate(s), seed);
const replace = (page) => expect(page.getByText("Replace the tiles on the grid?")).toBeVisible();

/** The tiles on the grid as the player sees them. */
const tiles = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#grid .cell[data-type]")].map((c) => ({
      x: Number(c.dataset.x),
      y: Number(c.dataset.y),
      type: c.dataset.type,
      rotation: Number(c.dataset.rotation),
    })),
  );
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function emptyBuilder(page) {
  const problems = await open(page);
  await newTrack(page);
  await expect(page.locator("#grid")).toBeVisible();
  return problems;
}

test("empty grid: Generate fills it with a loop, Race is enabled and nothing is marked", async ({
  page,
}) => {
  const problems = await emptyBuilder(page);
  await expect(page.getByRole("button", { name: "Race" })).toBeDisabled();
  const box = await page.getByRole("button", { name: "Generate", exact: true }).boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await tap(page, "Generate");
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  await expect(page.locator("#grid [data-problem]")).toHaveCount(0);
  await expect(page.locator("#problems")).toContainText("ready to race");
  const found = await tiles(page);
  expect(checkTrack({ cols: 12, rows: 8, tiles: found }, "laps").ok).toBe(true);
  expect(problems).toEqual([]);
});

test("again: a different track replaces a generated one without a question", async ({ page }) => {
  await emptyBuilder(page);
  await generate(page, 1);
  const first = await tiles(page);
  await tap(page, "Generate");
  await expect(page.getByText("Replace the tiles on the grid?")).toBeHidden();
  await expect.poll(async () => same(first, await tiles(page))).toBe(false);
  expect((await tiles(page)).length).toBeGreaterThanOrEqual(16);
});

test("edited: a turned tile asks first; Keep editing leaves the grid, Replace puts a new track", async ({
  page,
}) => {
  await emptyBuilder(page);
  await generate(page, 5);
  const generated = await tiles(page);
  const straight = generated.find((t) => t.type === "straight");
  await touch(page, cell(page, straight.x, straight.y));
  const edited = await tiles(page);
  expect(same(generated, edited)).toBe(false);

  await tap(page, "Generate");
  await replace(page);
  await tap(page, "Keep editing");
  await expect(page.getByText("Replace the tiles on the grid?")).toBeHidden();
  expect(await tiles(page)).toEqual(edited);

  await page.waitForTimeout(350);
  await tap(page, "Generate");
  await replace(page);
  await tap(page, "Replace");
  await expect(page.getByText("Replace the tiles on the grid?")).toBeHidden();
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  expect(await tiles(page)).not.toEqual(edited);
});

test("tiles the player placed on an empty grid are asked about too", async ({ page }) => {
  await emptyBuilder(page);
  await drag(page, page.getByRole("button", { name: "Curve" }), cell(page, 3, 3));
  await tap(page, "Generate");
  await replace(page);
});

// Switched off with spec 07-07 (owner answer #66): A to B is not offered, and the builder is loops only.
test.skip("from A to B: Generate switches the builder to Laps and fills the grid", async ({
  page,
}) => {
  await emptyBuilder(page);
  await tap(page, "A to B");
  await expect(page.getByRole("button", { name: "A to B" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tap(page, "Generate");
  await expect(page.getByRole("button", { name: "Laps", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  expect(checkTrack({ cols: 12, rows: 8, tiles: await tiles(page) }, "laps").ok).toBe(true);
});

test("race it: a 1-lap test drive of the generated track comes back with the same tiles", async ({
  page,
}) => {
  await emptyBuilder(page);
  await generate(page, 11);
  const before = await tiles(page);
  await tap(page, "Race");
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  await tap(page, "Builder");
  await expect(page.locator("#grid")).toBeVisible();
  expect(await tiles(page)).toEqual(before);
});

test("save it: a generated track saved under a new name is listed and races", async ({ page }) => {
  await emptyBuilder(page);
  await generate(page, 21);
  await tap(page, "Save");
  await page.getByLabel("Name", { exact: true }).fill("Lucky loop");
  await tap(page, "Save track");
  await expect(page.getByLabel("Name", { exact: true })).toBeHidden();
  await tap(page, "Menu");
  await expect(page.getByText("Discard changes?")).toBeHidden();
  await expect(page.locator("#name-value")).toHaveText("Lucky loop");
  await pick(page, "Lucky loop");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("leave: an unsaved generated track asks Discard changes?", async ({ page }) => {
  await emptyBuilder(page);
  await generate(page, 2);
  await tap(page, "Menu");
  await expect(page.getByText("Discard changes?")).toBeVisible();
});

test("a saved track opened in the builder is asked about before Generate replaces it", async ({
  page,
}) => {
  await emptyBuilder(page);
  await generate(page, 3);
  await tap(page, "Save");
  await page.getByLabel("Name", { exact: true }).fill("Mine");
  await tap(page, "Save track");
  await tap(page, "Menu");
  await pick(page, "Mine");
  await tap(page, "Track Editor");
  await expect(page.locator("#grid")).toBeVisible();
  await tap(page, "Generate");
  await replace(page);
});
