import { expect, test } from "@playwright/test";
import { checkTrack } from "../src/game/track.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { writeCode } from "../src/game/code.js";
import {
  KITCHEN,
  RUN,
  drag,
  open,
  skipCountdown,
  tap,
  touch,
  pick,
  pickLaps,
  newTrack,
  openSave,
  saveAs,
  confirmSave,
  ready,
  toBuilder,
  leaveBuilder,
  toBuilderMenu,
} from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const marked = (page) => page.locator("#grid [data-problem]");
const keys = (page, prefix) =>
  page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)), prefix);
/** A saved track as the game writes it. */
const entry = (name, mode, track, version = 1) =>
  JSON.stringify({ version, name, mode, cols: track.cols, rows: track.rows, tiles: track.tiles });

/** Put saved tracks in storage, then load the game again as a player coming back would. */
async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await ready(page);
}

/** Open a saved track from the menu in the builder. An unfinished one opens there when picked. */
async function edit(page, name) {
  await pick(page, name);
  if ((await page.evaluate(() => window.__game.screen())) !== "builder") {
    await toBuilder(page);
  }
  await expect(page.locator("#grid")).toBeVisible();
}

/** Finish a race at once with the test driver. */
async function finishRace(page) {
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

const gapped = { ...SHORT_LOOP, tiles: SHORT_LOOP.tiles.filter((t) => !(t.x === 5 && t.y === 0)) };

test("place and turn: a curve dragged onto a cell and tapped twice is turned 180 degrees", async ({
  page,
}) => {
  const problems = await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Curve" }), cell(page, 3, 2));
  await expect(cell(page, 3, 2)).toHaveAttribute("data-type", "curve");
  await expect(cell(page, 3, 2)).toHaveAttribute("data-rotation", "0");
  await touch(page, cell(page, 3, 2));
  await touch(page, cell(page, 3, 2));
  await expect(cell(page, 3, 2)).toHaveAttribute("data-rotation", "180");

  // A drag never turns: the tile moves to the new cell as it was, then off the grid it goes.
  await drag(page, cell(page, 3, 2), cell(page, 6, 5));
  await expect(cell(page, 6, 5)).toHaveAttribute("data-rotation", "180");
  await expect(cell(page, 3, 2)).not.toHaveAttribute("data-type");
  await drag(page, cell(page, 6, 5), page.getByRole("button", { name: "Straight" }));
  await expect(cell(page, 6, 5)).not.toHaveAttribute("data-type");
  expect(problems).toEqual([]);
});

test("live problems, then fix it: the cells beside a gap are marked until it is filled", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:gap": entry("Soggy Spoon", "laps", gapped) });
  await edit(page, "Soggy Spoon");
  await expect(marked(page)).toHaveCount(2);
  await expect(cell(page, 4, 0)).toHaveAttribute("data-problem", /leads nowhere/);
  await expect(page.getByRole("button", { name: "Race" })).toBeDisabled();

  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 5, 0));
  await touch(page, cell(page, 5, 0));
  await expect(marked(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
});

// Switched off with spec 07-07 (owner answer #66): A to B is not offered, and the builder is loops only.
test.skip("mode matters: a valid A to B track shows problems as laps", async ({ page }) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:ab": entry("Wobbly Jar", "aToB", RUN) });
  await edit(page, "Run");
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  await tap(page, "Laps");
  await expect(page.locator("#problems")).not.toBeEmpty();
  await expect(page.getByRole("button", { name: "Race" })).toBeDisabled();
});

test("test drive: a race of unsaved tiles records no best and comes back to them, unsaved", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast", "laps", KITCHEN) });
  await edit(page, "Sticky Toast");
  // Turn a straight twice: still valid, but changed.
  await touch(page, cell(page, 1, 4));
  await touch(page, cell(page, 1, 4));
  await expect(cell(page, 1, 4)).toHaveAttribute("data-rotation", "270");
  await tap(page, "Race");
  await finishRace(page);
  await expect(page.locator("#new-best")).toBeHidden();
  expect(await keys(page, "tabletop-racers:best:")).toEqual([]);
  await tap(page, "Builder");
  await expect(cell(page, 1, 4)).toHaveAttribute("data-rotation", "270");
  await leaveBuilder(page);
  await expect(page.getByText("Discard changes?")).toBeVisible();
});

test("save and reopen: a saved track comes back with the same tiles after a reload", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Curve" }), cell(page, 2, 3));
  await touch(page, cell(page, 2, 3));
  await saveAs(page, "Sticky Toast");
  await tap(page, "Back");
  await expect(page.getByText("Discard changes?")).toBeHidden();

  await page.reload();
  await ready(page);
  await edit(page, "Sticky Toast");
  await expect(cell(page, 2, 3)).toHaveAttribute("data-type", "curve");
  await expect(cell(page, 2, 3)).toHaveAttribute("data-rotation", "90");
});

test("unsaved: leaving asks Discard changes? and nothing is saved without Save", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 1, 1));
  await leaveBuilder(page);
  await expect(page.getByText("Discard changes?")).toBeVisible();
  await tap(page, "Keep editing");
  await expect(cell(page, 1, 1)).toHaveAttribute("data-type", "straight");
  await leaveBuilder(page);
  await tap(page, "Discard");
  await expect(page.getByRole("button", { name: "Track Builder" })).toBeVisible();
  expect(await keys(page, "tabletop-racers:track:")).toEqual([]);
});

test("name taken: saving under another track's name says so and saves nothing", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast", "laps", KITCHEN) });
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 1, 1));
  await openSave(page, "Sticky Toast");
  await confirmSave(page);
  await expect(page.getByText("That name is taken")).toBeVisible();
  expect(await keys(page, "tabletop-racers:track:")).toEqual(["tabletop-racers:track:k"]);
});

test("save fails: with storage refusing writes, the builder says so and keeps the tiles", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Curve" }), cell(page, 4, 4));
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await openSave(page, "Sticky Toast");
  await confirmSave(page);
  await expect(page.getByText("Could not save on this phone")).toBeVisible();
  await tap(page, "Cancel");
  await expect(cell(page, 4, 4)).toHaveAttribute("data-type", "curve");
});

test("copy built-in, change it, then race it: its best time is kept under its own code", async ({
  page,
}) => {
  await open(page);
  await pick(page, "Short loop");
  await toBuilder(page);
  await expect(cell(page, 3, 4)).toHaveAttribute("data-type", "startFinish");
  // Turned round, it is another track: Short loop raced the other way.
  await touch(page, cell(page, 3, 4));
  await touch(page, cell(page, 3, 4));
  // The copy is offered under a random name from the lists, never "Short loop copy".
  const copy = (await page.locator("#problems").textContent()).split(":")[0];
  expect(copy).not.toBe("Short loop copy");
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#menu-problems")).toHaveText("New track: no best time yet");
  await leaveBuilder(page);
  await pick(page, copy);
  await pickLaps(page, 1);
  await tap(page, "Race");
  await finishRace(page);
  await expect(page.locator("#finish")).toContainText(/Time\s*\d:\d\d\.\d\d/);
  expect(await keys(page, "tabletop-racers:best:")).toEqual([
    `tabletop-racers:best:${writeCode(KITCHEN, "laps")}:laps:1`,
  ]);
  // The built-in track is still there, unchanged.
  await tap(page, "Menu");
  await pick(page, "Short loop");
  await toBuilder(page);
  await expect(cell(page, 3, 4)).toHaveAttribute("data-rotation", "270");
  expect(checkTrack(SHORT_LOOP, "laps").ok).toBe(true);
});

test("broken save: the other tracks show, a notice offers Delete it, and the game goes on", async ({
  page,
}) => {
  const problems = await open(page);
  await seed(page, {
    "tabletop-racers:track:k": entry("Sticky Toast", "laps", KITCHEN),
    "tabletop-racers:track:bad": "{not a track",
  });
  await expect(page.getByText("1 saved track could not be read")).toBeVisible();
  expect(await keys(page, "tabletop-racers:track:bad")).toHaveLength(1);
  await tap(page, "Delete it");
  await tap(page, "Delete");
  await expect(page.locator("#saves-notice")).toBeHidden();
  expect(await keys(page, "tabletop-racers:track:")).toEqual(["tabletop-racers:track:k"]);
  // The readable track is a stop on Track name; the broken one is not.
  await pick(page, "Sticky Toast");
  await expect(page.locator("#name-value")).toHaveText("Sticky Toast");
  expect(problems).toEqual([]);
});

test("newer save: the notice says to reload, offers no Delete, and the entry stays", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:k": entry("Sticky Toast", "laps", KITCHEN),
    "tabletop-racers:track:new": entry("Future", "laps", SHORT_LOOP, 11),
  });
  await expect(page.getByText("Saved by a newer version: reload")).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete it" })).toBeHidden();
  expect(await keys(page, "tabletop-racers:track:new")).toHaveLength(1);
  // The readable track is a stop on Track name; the newer one is not.
  await tap(page, "OK");
  await pick(page, "Sticky Toast");
  await expect(page.locator("#name-value")).toHaveText("Sticky Toast");
});

test("small phone: the whole grid shows, with palette and buttons of at least 44 pixels", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await newTrack(page);
  const { width, height } = page.viewportSize();
  for (const [x, y] of [
    [0, 0],
    [11, 0],
    [0, 7],
    [11, 7],
  ]) {
    const box = await cell(page, x, y).boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
  }
  const fits = async (names) => {
    for (const name of names) {
      const box = await page.getByRole("button", { name, exact: true }).boundingBox();
      expect(box.width, name).toBeGreaterThanOrEqual(44);
      expect(box.height, name).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width, name).toBeLessThanOrEqual(width);
      expect(box.y + box.height, name).toBeLessThanOrEqual(height);
    }
  };
  await fits(["Straight", "Curve", "Start/finish", "Back", "Race"]);
  await toBuilderMenu(page);
  await fits(["Back", "Open", "Save", "Race"]);
  const scrolls = await page.evaluate(
    () =>
      document.documentElement.scrollWidth > innerWidth ||
      document.documentElement.scrollHeight > innerHeight,
  );
  expect(scrolls).toBe(false);
});
