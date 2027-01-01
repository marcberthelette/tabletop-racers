// The builder menu, the manual builder's palette and the checkpoint, obstacle, Tiles and Generate
// screens (epic 34).
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { expect, test } from "@playwright/test";
import { expectFits, SIZES } from "./layout.js";
import { BARE_GAP_LAP } from "../tests/jumps.js";
import {
  drag,
  newTrack,
  open,
  openBuilder,
  openBuilderMenu,
  openInBuilder,
  ready,
  tap,
  tapId,
  toBuilderMenu,
  toHome,
  toManual,
  touch,
  unguarded,
  tapSeam,
} from "./helpers.js";

const screen = (page) => page.evaluate(() => window.__game.screen());
const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const piece = (page, type) => page.locator(`#palette [data-piece="${type}"]`);
const picture = (page) => page.locator("#menu-view > svg");
const shown = (page) =>
  page
    .locator("#palette [data-piece]:visible")
    .evaluateAll((all) => all.map((b) => b.dataset.piece));

/** Open the builder's menu on a new, empty track. */
async function emptyMenu(page) {
  const problems = await open(page);
  await newTrack(page);
  await toBuilderMenu(page);
  return problems;
}

test("Track Builder opens a menu with the last built track", async ({ page }) => {
  const problems = await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Short loop");
  await toBuilderMenu(page);
  await tapId(page, "#build-menu");
  await openBuilderMenu(page);
  await expect(picture(page)).toHaveAttribute("data-cols", "12");
  await expect(picture(page)).not.toHaveAttribute("data-tiles", "0");
  await expect(page.locator("#builder")).toBeHidden();
  expect(problems).toEqual([]);
});

test("Small on an empty grid gives the manual builder 8 by 6, with no question", async ({
  page,
}) => {
  await emptyMenu(page);
  await tapId(page, '#builder-menu [data-size="small"]');
  await expect(picture(page)).toHaveAttribute("data-cols", "8");
  await toManual(page);
  await expect(page.locator("#grid .cell")).toHaveCount(48);
  await tapId(page, "#tool-back");
  // A new track takes the size last chosen.
  await tap(page, "More");
  await tap(page, "New track");
  await expect(picture(page)).toHaveAttribute("data-cols", "8");
});

test("a size the pieces do not fit is dimmed", async ({ page }) => {
  await emptyMenu(page);
  await toManual(page);
  await drag(page, piece(page, "straight"), cell(page, 0, 4));
  await drag(page, piece(page, "straight"), cell(page, 9, 4));
  await tapId(page, "#tool-back");
  await expect(page.locator('#builder-menu [data-size="small"]')).toBeDisabled();
  await expect(page.locator('#builder-menu [data-size="large"]')).toBeEnabled();
});

test("Back from the manual builder shows the menu with no question", async ({ page }) => {
  await emptyMenu(page);
  await toManual(page);
  await drag(page, piece(page, "straight"), cell(page, 3, 3));
  await tapId(page, "#tool-back");
  expect(await screen(page)).toBe("builder-menu");
  await expect(page.locator("#confirm")).toBeHidden();
  await expect(picture(page)).toHaveAttribute("data-tiles", "1");
  await tapId(page, "#menu-undo");
  await expect(picture(page)).toHaveAttribute("data-tiles", "0");
});

test("a piece picked from ... and placed comes first, and stays so after a reload", async ({
  page,
}) => {
  await emptyMenu(page);
  await toManual(page);
  expect(await shown(page)).toHaveLength(8);
  const last = (await shown(page)).at(-1);
  await tapId(page, "#build-pieces");
  await tapId(page, '#pieces [data-pick="junction"]');
  await expect(page.locator("#pieces")).toBeHidden();
  await unguarded(page);
  await drag(page, piece(page, "junction"), cell(page, 5, 3));
  const order = await shown(page);
  expect(order[0]).toBe("junction");
  expect(order).not.toContain(last);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await openBuilder(page);
  expect(await shown(page)).toEqual(order);
});

test("a Large table has cells of 20 pixels or more on the smallest phone", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await emptyMenu(page);
  await tapId(page, '#builder-menu [data-size="large"]');
  await toManual(page);
  const box = await cell(page, 0, 0).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(20);
  await expectFits(page);
});

test("a gate is removed on its own screen", async ({ page }) => {
  await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Short loop");
  await tapId(page, "#build-gates");
  await expect(page.locator("#palette")).toBeHidden();
  const gates = page.locator('#grid [data-gate="on"]');
  await expect(gates).toHaveText(["1", "2", "3", "4"]);
  await unguarded(page);
  await tapSeam(page, SHORT_LOOP, 8);
  await expect(gates).toHaveText(["1", "2", "3"]);
});

test("a milk spot laid on the obstacle screen shows on the menu after Back", async ({ page }) => {
  await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Short loop");
  await toBuilderMenu(page);
  await tapId(page, "#menu-obstacles");
  await tapId(page, '#palette [data-item="milk"]');
  await unguarded(page);
  await touch(page, cell(page, 0, 0));
  await tapId(page, "#tool-back");
  expect(await screen(page)).toBe("builder-menu");
  await expect(picture(page)).toHaveAttribute("data-spots", "1");
});

test("an open road dims Checkpoints and Obstacles", async ({ page }) => {
  await emptyMenu(page);
  await expect(page.locator("#menu-gates")).toBeDisabled();
  await expect(page.locator("#menu-obstacles")).toBeDisabled();
  await expect(page.locator("#menu-why")).toHaveText(
    "Finish the track for Checkpoints and Obstacles",
  );
  await toManual(page);
  await expect(page.locator("#build-gates")).toBeDisabled();
  await expect(page.locator("#build-obstacles")).toBeDisabled();
});

test("a tile switched off leaves the palette, stays on tracks and can come back", async ({
  page,
}) => {
  await emptyMenu(page);
  await tapId(page, "#build-tiles");
  await tapId(page, '#tiles [data-tile="jump"]');
  await tapId(page, '#tiles [data-tile="straight"]');
  await expect(page.locator('#tiles [data-tile="jump"]')).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator('#tiles [data-tile="straight"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await tapId(page, "#tiles-back");
  await toManual(page);
  await expect(piece(page, "jump")).toBeHidden();
  await tapId(page, "#build-pieces");
  await expect(page.locator('#pieces [data-pick="junction"]')).toBeVisible();
  await expect(page.locator('#pieces [data-pick="jump"]')).toHaveCount(0);
  await tapId(page, "#pieces-close");
  await tapId(page, "#tool-back");
  await tapId(page, "#build-tiles");
  await tapId(page, '#tiles [data-tile="jump"]');
  await tapId(page, "#tiles-back");
  await toManual(page);
  await expect(piece(page, "jump")).toBeVisible();
});

test("a track with a tile switched off keeps it and races", async ({ page }) => {
  await emptyMenu(page);
  await tapId(page, "#build-tiles");
  await tapId(page, '#tiles [data-tile="jump"]');
  await tapId(page, "#tiles-back");
  await page.evaluate(
    ({ cols, rows, tiles }) =>
      localStorage.setItem(
        "tabletop-racers:track:hop",
        JSON.stringify({ version: 1, name: "Sticky Toast", mode: "laps", cols, rows, tiles }),
      ),
    BARE_GAP_LAP,
  );
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await expect(page.locator('#grid [data-type="jump"]')).not.toHaveCount(0);
  await expect(page.locator("#manual-race")).toBeEnabled();
});

test("Generate draws a track, asks before replacing placed tiles, and keeps to the table", async ({
  page,
}) => {
  await emptyMenu(page);
  await tapId(page, "#menu-generate");
  const view = page.locator("#generate-view > svg");
  await expect(view).toHaveAttribute("data-tiles", "0");
  await tapId(page, "#generate-go");
  await expect(view).not.toHaveAttribute("data-tiles", "0");
  await expect(page.locator("#generate-problems")).toContainText("ready to race");

  // Its Manual builder goes back to the menu.
  await tapId(page, "#generate-manual");
  await tapId(page, "#tool-back");
  expect(await screen(page)).toBe("builder-menu");

  await tapId(page, "#menu-generate");
  await tapId(page, "#generate-tiles");
  await tapId(page, "#tiles-back");
  expect(await screen(page)).toBe("generate");

  await tapId(page, "#generate-back");
  await tap(page, "More");
  await tap(page, "New track");
  await tapId(page, "#confirm-ok");
  await toManual(page);
  await drag(page, piece(page, "straight"), cell(page, 3, 3));
  await tapId(page, "#build-generate");
  await tapId(page, "#generate-go");
  await expect(page.locator("#confirm-text")).toHaveText("Replace the tiles on the grid?");
});

test("a Small table offers no Long lap", async ({ page }) => {
  await emptyMenu(page);
  await tapId(page, '#builder-menu [data-size="small"]');
  await tapId(page, "#menu-generate");
  await expect(page.locator('#generate [data-length="long"]')).toBeDisabled();
});

test("a test drive comes back to the screen it started from", async ({ page }) => {
  await open(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Short loop");
  for (const [race, home] of [
    ["#manual-race", "builder"],
    ["#build-race", "builder-menu"],
  ]) {
    if (home === "builder-menu") await toBuilderMenu(page);
    await tapId(page, race);
    await expect.poll(() => screen(page)).toBe("race");
    await tap(page, "Pause");
    await tapId(page, "#paused [data-to-menu]");
    await tapId(page, "#confirm-ok");
    await expect.poll(() => screen(page)).toBe(home);
    await unguarded(page);
  }
});

test("Esc is Back on every builder screen", async ({ page }) => {
  await emptyMenu(page);
  for (const button of ["#build-manual", "#menu-generate", "#build-tiles"]) {
    await tapId(page, button);
    await unguarded(page);
    await page.keyboard.press("Escape");
    await expect.poll(() => screen(page)).toBe("builder-menu");
    await unguarded(page);
  }
});

for (const [width, height] of SIZES) {
  test(`the builder's screens fit at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await toHome(page);
    await openBuilder(page);
    await openInBuilder(page, "Short loop");
    await toBuilderMenu(page);
    await expectFits(page);
    for (const [button, back] of [
      ["#build-manual", "#tool-back"],
      ["#menu-gates", "#tool-back"],
      ["#menu-obstacles", "#tool-back"],
      ["#menu-generate", "#generate-back"],
      ["#build-tiles", "#tiles-back"],
    ]) {
      await tapId(page, button);
      await unguarded(page);
      await expectFits(page);
      await tapId(page, back);
      await unguarded(page);
    }
    await toManual(page);
    await tapId(page, "#build-pieces");
    await unguarded(page);
    await expectFits(page);
  });
}

test("the manual builder has the round back arrow and its name, and each piece button a readable icon", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await emptyMenu(page);
  await toManual(page);
  await expect(page.locator("#tool-title")).toHaveText("Manual builder");
  await expect(page.locator("#tool-back")).toHaveCSS("border-radius", "50%");
  // Drawn icons, not the characters "…" and "⇋" (#485).
  for (const id of ["#build-pieces", "#build-flip"]) {
    await expect(page.locator(`${id} svg`)).toBeVisible();
    await expect(page.locator(id)).toHaveText("");
  }
  // The jump's button shows one ramp, filling it.
  await expect(page.locator('#palette [data-piece="jump"] > svg')).toHaveAttribute(
    "viewBox",
    "0 2 1 1",
  );
  await expect(page.locator('#palette [data-piece="jump"] > svg')).toHaveCSS("overflow", "hidden");
  await expectFits(page);
});

test("Save track: each optional dropdown says what it adds", async ({ page }) => {
  await emptyMenu(page);
  await tap(page, "Save");
  await expect(page.locator("#name-prefix2 option").first()).toHaveText("+ Word");
  await expect(page.locator("#name-postfix option").first()).toHaveText("+ Ending");
});
