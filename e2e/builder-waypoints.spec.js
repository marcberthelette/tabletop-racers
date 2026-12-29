// Editing waypoints in the builder (spec 21-08).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { autopilot } from "../tests/autopilot.js";
import {
  hold,
  loops,
  openBuilder,
  openInBuilder,
  race,
  ready,
  syncOn,
  tap,
  tapId,
  toHome,
} from "./helpers.js";

const API = "http://127.0.0.1:4174";
/** Layouts past those the other published-track specs use: the server is shared. */
const [PLAIN, MINE, THEIRS] = loops(33).slice(30);

const path = (track) => {
  const checked = checkTrack(track, "laps");
  if (!checked.ok) throw new Error("not a track");
  return checked.path;
};
const without = (track, place) => ({
  ...track,
  tiles: track.tiles.map((t) => (t === path(track)[place] ? { ...t, skip: true } : t)),
});
const cell = (page, t) => page.locator(`#grid [data-x="${t.x}"][data-y="${t.y}"]`);
/** The line of the builder screen that is up. */
const line = (page) => page.locator("#problems, #menu-problems").filter({ visible: true });
const question = (page) => page.locator("#confirm-text");
const layersOf = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("tabletop-racers:track:kitchen") ?? "{}").layers ?? "",
  );

/** Open the game with one saved track, opened in the builder. */
async function open(page, track, name, stored = {}) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  await page.evaluate(([track, name, stored]) => {
    localStorage.setItem(
      "tabletop-racers:track:kitchen",
      JSON.stringify({
        version: 1,
        name,
        mode: "laps",
        cols: track.cols,
        rows: track.rows,
        tiles: track.tiles,
      }),
    );
    for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);
  }, /** @type {const} */ ([track, name, stored]));
  await page.reload();
  await ready(page);
}
async function builder(page, name) {
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, name);
}
/** Tap a tile, or a button that acts on the touch itself. */
const press = async (page, locator) => {
  await page.waitForFunction(() => !window.__game.guarded());
  await locator.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
  await locator.dispatchEvent("pointerup", { pointerType: "touch", isPrimary: true });
};
const flag = (page) => press(page, page.locator("#build-waypoints"));
const save = async (page) => {
  await tap(page, "Save");
  await tapId(page, "#save-confirm");
};

test("a removed waypoint is saved and skipped; the start stays; best times ask first", async ({
  page,
}) => {
  const code = String(writeCode(PLAIN, "laps"));
  const best = `tabletop-racers:best:${code}:laps:1`;
  await open(page, PLAIN, "Sticky Toast", { [best]: "900" });
  await builder(page, "Sticky Toast");
  const tiles = path(PLAIN);
  await flag(page);
  await expect(page.locator("#grid [data-way='on']")).toHaveCount(PLAIN.tiles.length);
  await press(page, cell(page, tiles[0]));
  await expect(line(page)).toHaveText("The start and finish are always waypoints");
  await expect(cell(page, tiles[0])).toHaveAttribute("data-way", "on");
  await press(page, cell(page, tiles[2]));
  await expect(cell(page, tiles[2])).toHaveAttribute("data-way", "off");
  // Undo and redo leave the mode on (spec 26-01).
  await tap(page, "Undo");
  await expect(cell(page, tiles[2])).toHaveAttribute("data-way", "on");
  await tap(page, "Redo");
  await expect(cell(page, tiles[2])).toHaveAttribute("data-way", "off");

  // Cancelled: nothing changes.
  await save(page);
  await expect(question(page)).toHaveText("Your best times for this track will be cleared");
  await tapId(page, "#confirm-cancel");
  expect(await layersOf(page)).toBe("");
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBe("900");

  await page.waitForTimeout(400);
  await save(page);
  await tapId(page, "#confirm-ok");
  await expect.poll(() => layersOf(page)).toBe(writeLayers(without(PLAIN, 2), "laps"));
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBeNull();
  // The builder's own warning was enough.
  await expect(question(page)).toBeHidden();

  await toHome(page);
  await race(page, "Sticky Toast", 1);
  expect(
    await page.evaluate(() => window.__game.race().path.flatMap((t, i) => (t.skip ? [i] : []))),
  ).toEqual([2]);
});

/** Publish the saved track through its board, and open it in the builder. */
async function published(page, track, name) {
  await open(page, track, name);
  await syncOn(page);
  await race(page, name, 1);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  // Not from the question after the race: from the builder, below.
  await expect(question(page)).toContainText("Publish this track?");
  await tapId(page, "#confirm-cancel");
  await tap(page, "Menu");
  await builder(page, name);
  await tap(page, "More");
  await tapId(page, "#build-publish");
  await expect(line(page)).toHaveText("Published: anyone can now race it");
}

test("the author removes a published waypoint for everyone, keeps the times and cannot add it back", async ({
  page,
}) => {
  const code = String(writeCode(MINE, "laps"));
  const best = `tabletop-racers:best:${code}:laps:1`;
  await published(page, MINE, "Gooey Waffle");
  await page.evaluate((k) => localStorage.setItem(k, "900"), best);
  const tiles = path(MINE);
  await flag(page);
  await press(page, cell(page, tiles[2]));
  await tap(page, "Save");
  await expect(question(page)).toHaveText(
    "Remove these waypoints for everyone? This cannot be undone",
  );
  await expect(page.locator("#build-undo")).toBeEnabled();
  const sent = page.waitForRequest((r) => r.method() === "PUT" && r.url().endsWith("/layers"));
  await tapId(page, "#confirm-ok");
  expect((await sent).postDataJSON().layers).toBe(writeLayers(without(MINE, 2), "laps"));
  await expect(line(page)).toHaveText("Waypoints removed");
  // For everyone and for good: nothing to undo (spec 26-01).
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  expect(await layersOf(page)).toBe(writeLayers(without(MINE, 2), "laps"));
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBe("900");

  await tapId(page, "#menu-waypoints");
  await page.waitForTimeout(400);
  await press(page, cell(page, tiles[2]));
  await expect(line(page)).toHaveText("A removed waypoint cannot be added back");
  await expect(cell(page, tiles[2])).toHaveAttribute("data-way", "off");
});

test("another's published track keeps its waypoints and says why", async ({
  browser,
}, testInfo) => {
  const author = await (await browser.newContext(testInfo.project.use)).newPage();
  await published(author, THEIRS, "Jammy Spoon");
  const other = await (await browser.newContext(testInfo.project.use)).newPage();
  await open(other, THEIRS, "Soggy Muffin");
  await syncOn(other, "512093");
  // The phone's published mark and link, as publishing the same layout gives them.
  await other.evaluate(
    (code) => {
      const key = "tabletop-racers:track:kitchen";
      const entry = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(key, JSON.stringify({ ...entry, pub: code }));
    },
    writeCode(THEIRS, "laps"),
  );
  await other.reload();
  await ready(other);
  await builder(other, "Soggy Muffin");
  await flag(other);
  const tiles = path(THEIRS);
  await press(other, cell(other, tiles[2]));
  await expect(line(other)).toHaveText("Only its author can change these waypoints");
  await expect(cell(other, tiles[2])).toHaveAttribute("data-way", "on");
  for (const context of browser.contexts()) await context.close();
});

test("saving every waypoint over times set with one removed asks first", async ({ page }) => {
  const code = String(writeCode(PLAIN, "laps"));
  const layers = writeLayers(without(PLAIN, 2), "laps");
  await open(page, PLAIN, "Zesty Spoon", {
    [`tabletop-racers:best:${code}:laps:1`]: "900",
    [`tabletop-racers:layers:${code}`]: JSON.stringify({ layers }),
  });
  await builder(page, "Zesty Spoon");
  await save(page);
  await expect(question(page)).toHaveText("Your best times for this track will be cleared");
});
