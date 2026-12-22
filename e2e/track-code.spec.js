// Spec 10-03: one code per track. Saving, copying, editing and deleting in the builder (the Track
// Editor opens a saved track to edit and a built-in one as an unsaved copy: spec 07-07).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { LONG_LOOP, SHORT_LOOP } from "../src/game/tracks.js";
import { drag, open, pick, tap, touch, newTrack, confirmSave } from "./helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const keys = (page, prefix) =>
  page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)), prefix);
const SHORT = writeCode(SHORT_LOOP, "laps");
/** A track raced the other way: the start/finish turned round. Another track, same cells. */
const backward = (track) => ({
  ...track,
  tiles: track.tiles.map((t) =>
    t.type === "startFinish" ? { ...t, rotation: (t.rotation + 180) % 360 } : t,
  ),
});
const BACKWARD = backward(SHORT_LOOP);
const BACK = writeCode(BACKWARD, "laps");
/** A saved track as the game saves it now. */
const saved = (name, track, mode = "laps") => {
  const xs = track.tiles.map((t) => t.x);
  const ys = track.tiles.map((t) => t.y);
  return JSON.stringify({
    version: 2,
    name,
    mode,
    code: writeCode(track, mode),
    cols: track.cols,
    rows: track.rows,
    x: Math.min(...xs),
    y: Math.min(...ys),
  });
};
/** The same as the game before codes saved it. */
const oldEntry = (name, track, mode = "laps") =>
  JSON.stringify({
    version: 1,
    name,
    mode,
    cols: track.cols,
    rows: track.rows,
    tiles: track.tiles,
  });

async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
async function edit(page, name) {
  await pick(page, name);
  await tap(page, "Track Builder");
  await expect(page.locator("#grid")).toBeVisible();
}
const told = (page) => page.locator("#confirm-text");
/** The builder takes taps again a moment after a dialog over it closes, as a player would wait. */
const settled = (page) => expect(page.locator("#builder")).not.toHaveAttribute("inert");

test("moved is the same: Short loop built two cells in says it already exists", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  // Short loop's tiles, two cells right and two down on the full grid.
  for (const t of SHORT_LOOP.tiles) {
    const name = { straight: "Straight", curve: "Curve", startFinish: "Start/finish" }[t.type];
    await drag(page, page.getByRole("button", { name, exact: true }), cell(page, t.x + 2, t.y + 2));
    for (let r = 0; r < t.rotation; r += 90) await touch(page, cell(page, t.x + 2, t.y + 2));
  }
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  await tap(page, "Save");
  await expect(told(page)).toHaveText("This track already exists: Short loop · no best time yet");
  await expect(page.locator("#save-dialog")).toBeHidden();
  await tap(page, "OK");
  await expect(cell(page, 5, 6)).toHaveAttribute("data-type", "startFinish");
  expect(await keys(page, "tabletop-racers:track:")).toEqual([]);
});

test("same track refused: a saved track's tiles name it with its best time, and the edits stay", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:lq0aaaaa1": saved("Soggy Spoon", BACKWARD),
    [`tabletop-racers:best:${BACK}:laps:3`]: "2292",
  });
  // Short loop opened in the Track Editor and turned round is Soggy Spoon's tiles: Save says it exists.
  await pick(page, "Short loop");
  await tap(page, "Track Builder");
  await settled(page);
  await touch(page, cell(page, 3, 4));
  await touch(page, cell(page, 3, 4));
  await tap(page, "Save");
  await expect(told(page)).toHaveText(
    "This track already exists: Soggy Spoon · best 0:38.20 · 3 laps",
  );
  await tap(page, "OK");
  await expect(page.locator("#builder")).toBeVisible();
  expect(await keys(page, "tabletop-racers:track:")).toEqual(["tabletop-racers:track:lq0aaaaa1"]);
});

test("copy opens unsaved: nothing is saved, saving it unchanged says it exists, leaving asks nothing", async ({
  page,
}) => {
  await open(page);
  await pick(page, "Short loop");
  await tap(page, "Track Builder");
  await expect(cell(page, 3, 4)).toHaveAttribute("data-type", "startFinish");
  // The copy has a random name from the lists, never "Short loop copy".
  const copy = (await page.locator("#problems").textContent()).split(":")[0];
  expect(copy).not.toBe("Short loop copy");
  expect(await keys(page, "tabletop-racers:track:")).toEqual([]);
  await tap(page, "Save");
  await expect(told(page)).toHaveText("This track already exists: Short loop · no best time yet");
  await tap(page, "OK");
  expect(await keys(page, "tabletop-racers:track:")).toEqual([]);
  // Changed, then saved under the name offered.
  await settled(page);
  await touch(page, cell(page, 3, 4));
  await touch(page, cell(page, 3, 4));
  await tap(page, "Save");
  await expect(page.locator("#name-line")).toHaveText(copy);
  await confirmSave(page);
  await expect(page.locator("#problems")).toHaveText("New track: no best time yet");
  expect(await keys(page, "tabletop-racers:track:")).toHaveLength(1);
  // An untouched copy is left without a question.
  await tap(page, "Menu");
  await pick(page, "Long loop");
  await tap(page, "Track Builder");
  await tap(page, "Menu");
  await expect(page.getByText("Discard changes?")).toBeHidden();
  await expect(page.getByRole("button", { name: "Track Builder" })).toBeVisible();
});

/** Move the start/finish one cell along the bottom row, a straight taking its place. */
async function moveStart(page, from, to) {
  await settled(page);
  await drag(page, cell(page, from, 4), cell(page, to, 4));
  await drag(
    page,
    page.getByRole("button", { name: "Straight", exact: true }),
    cell(page, from, 4),
  );
  await touch(page, cell(page, from, 4));
  await expect(cell(page, from, 4)).toHaveAttribute("data-rotation", "90");
}

test("editing keeps times: no warning, a new track, and the old best back with the old tiles", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:lq0aaaaa1": saved("Soggy Spoon", BACKWARD),
    [`tabletop-racers:best:${BACK}:laps:3`]: "2292",
  });
  await edit(page, "Soggy Spoon");
  await moveStart(page, 3, 2);
  await expect(page.getByRole("button", { name: "Race" })).toBeEnabled();
  await tap(page, "Save");
  await confirmSave(page);
  await expect(page.locator("#problems")).toHaveText("New track: no best time yet");
  await expect(page.getByText("These changes clear this track's best times")).toBeHidden();
  await moveStart(page, 2, 3);
  await tap(page, "Save");
  await confirmSave(page);
  await expect(page.locator("#problems")).toHaveText("Saved: best 0:38.20 · 3 laps");
  expect(await keys(page, "tabletop-racers:best:")).toEqual([
    `tabletop-racers:best:${BACK}:laps:3`,
  ]);
});

test("deleting keeps other times: the times of the current tiles go, the earlier tiles' stay", async ({
  page,
}) => {
  await open(page);
  // Soggy Spoon was Short loop backward when raced, and Long loop backward now.
  const NOW = writeCode(backward(LONG_LOOP), "laps");
  await seed(page, {
    "tabletop-racers:track:lq0aaaaa1": saved("Soggy Spoon", backward(LONG_LOOP)),
    [`tabletop-racers:best:${BACK}:laps:3`]: "2292",
    [`tabletop-racers:best:${NOW}:laps:3`]: "2000",
    [`tabletop-racers:best:${SHORT}:laps:3`]: "1900",
  });
  await edit(page, "Soggy Spoon");
  await tap(page, "Delete track");
  await tap(page, "Delete");
  expect((await keys(page, "tabletop-racers:best:")).sort()).toEqual(
    [`tabletop-racers:best:${BACK}:laps:3`, `tabletop-racers:best:${SHORT}:laps:3`].sort(),
  );
  expect(await keys(page, "tabletop-racers:track:")).toEqual([]);
});

/** @param {{ cols: number, rows: number, tiles: { x: number, y: number }[] }} track */
function moveBy(track, dx, dy) {
  return { ...track, tiles: track.tiles.map((t) => ({ ...t, x: t.x + dx, y: t.y + dy })) };
}

test("duplicates merged: one notice names each track removed, once", async ({ page }) => {
  await open(page);
  await seed(page, {
    "tabletop-racers:track:lq0aaaaa1": oldEntry("Soggy Spoon", BACKWARD),
    "tabletop-racers:track:lq0bbbbb1": oldEntry(
      "Wobbly Jar",
      moveBy({ ...BACKWARD, cols: 12, rows: 8 }, 3, 2),
    ),
    "tabletop-racers:track:lq0ccccc1": oldEntry("Big Jam", SHORT_LOOP),
    "tabletop-racers:best:saved-lq0bbbbb1:laps:3": "2280",
    "tabletop-racers:best:saved-lq0aaaaa1:laps:3": "2400",
  });
  const text = page.locator("#saves-text");
  await expect(text).toContainText("Wobbly Jar is the same as Soggy Spoon: its times joined it");
  await expect(text).toContainText("Big Jam is the same as Short loop: its times joined it");
  await tap(page, "OK");
  expect(await keys(page, "tabletop-racers:track:")).toEqual(["tabletop-racers:track:lq0aaaaa1"]);
  expect(
    await page.evaluate((k) => localStorage.getItem(k), `tabletop-racers:best:${BACK}:laps:3`),
  ).toBe("2280");
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await expect(page.locator("#saves-notice")).toBeHidden();
  // The chosen track's code, for tests.
  await pick(page, "Soggy Spoon");
  expect(await page.evaluate(() => window.__game.code())).toBe(BACK);
});
