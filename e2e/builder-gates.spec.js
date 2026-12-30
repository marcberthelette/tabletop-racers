// The builder's Checkpoints screen (spec 36-07).
import { expect, test } from "@playwright/test";
import { gateMarks, emptyTrack } from "../src/game/builder.js";
import { writeCode } from "../src/game/code.js";
import { gatesOf, withGates } from "../src/game/gates.js";
import { generateLap } from "../src/game/generate.js";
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
  tapSeam,
  toHome,
} from "./helpers.js";

const API = "http://127.0.0.1:4174";
/** Layouts past those the other published-track specs use: the server is shared. */
const [PLAIN, MINE, THEIRS] = loops(33).slice(30);

const road = (track) => {
  const checked = checkTrack(track, "laps");
  if (!checked.ok) throw new Error("not a track");
  return checked;
};
const places = (track) => gatesOf(track, "laps") ?? [];
/** The track without the gate at a place. */
const without = (track, place) =>
  withGates(
    track,
    road(track),
    places(track).filter((p) => p !== place),
  );
/** A seam with no gate. */
const free = (track) => gateMarks(track, "laps").find((m) => m.number === null).place;

const gates = (page) => page.locator('#grid [data-gate="on"]');
const mark = (page, place) => page.locator(`#grid [data-place="${place}"]`);
const numbers = (track) => places(track).map((_, i) => String(i + 1));
/** The line of the builder screen that is up. */
const line = (page) => page.locator("#problems, #menu-problems").filter({ visible: true });
const question = (page) => page.locator("#confirm-text");
const layersOf = (page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("tabletop-racers:track:kitchen") ?? "{}").layers ?? "",
  );

/** Open the game with one saved track. */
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
/** The saved track on the Checkpoints screen. */
async function screenOf(page, name) {
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, name);
  await tapId(page, "#build-gates");
}
const save = async (page) => {
  await tap(page, "Save");
  await tapId(page, "#save-confirm");
};

test("default gates are numbered; a tap adds and removes, Undo reverses each", async ({ page }) => {
  await open(page, PLAIN, "Sticky Toast");
  await screenOf(page, "Sticky Toast");
  await expect(page.locator("#tool-title")).toHaveText("Checkpoints");
  await expect(gates(page)).toHaveText(numbers(PLAIN));
  const added = free(PLAIN);
  await tapSeam(page, PLAIN, added);
  await expect(mark(page, added)).toHaveAttribute("data-gate", "on");
  await expect(gates(page)).toHaveCount(places(PLAIN).length + 1);
  await tap(page, "Undo");
  await expect(mark(page, added)).toHaveAttribute("data-gate", "off");
  // The first change keeps the others where they were.
  const [first, ...others] = places(PLAIN);
  await tapSeam(page, PLAIN, first);
  await expect(mark(page, first)).toHaveAttribute("data-gate", "off");
  for (const place of others) await expect(mark(page, place)).toHaveAttribute("data-gate", "on");
  await expect(gates(page)).toHaveText(numbers(without(PLAIN, first)));
  await tap(page, "Undo");
  await expect(gates(page)).toHaveText(numbers(PLAIN));
});

test("the last gate stays and says why", async ({ page }) => {
  await open(page, PLAIN, "Gooey Waffle");
  await screenOf(page, "Gooey Waffle");
  const all = places(PLAIN);
  for (const place of all) await tapSeam(page, PLAIN, place);
  await expect(gates(page)).toHaveCount(1);
  await expect(line(page)).toHaveText("Every way round needs a checkpoint");
});

test("Save asks before clearing times set with other gates; Cancel changes nothing", async ({
  page,
}) => {
  const code = String(writeCode(PLAIN, "laps"));
  const best = `tabletop-racers:best:${code}:laps:1`;
  const [first] = places(PLAIN);
  await open(page, PLAIN, "Jammy Spoon", { [best]: "900" });
  await screenOf(page, "Jammy Spoon");
  await tapSeam(page, PLAIN, first);
  await save(page);
  await expect(question(page)).toHaveText("Your best times for this track will be cleared");
  await tapId(page, "#confirm-cancel");
  expect(await layersOf(page)).toBe("");
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBe("900");

  await page.waitForTimeout(400);
  await save(page);
  await tapId(page, "#confirm-ok");
  await expect.poll(() => layersOf(page)).toBe(writeLayers(without(PLAIN, first), "laps"));
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBeNull();

  await toHome(page);
  await race(page, "Jammy Spoon", 1);
  const raced = await page.evaluate(() => window.__game.scene().gates.filter((g) => !g.finish));
  expect(raced.map((g) => g.place)).toEqual(places(PLAIN).slice(1));
});

test("on a Large table at 568 by 320, a tap beside a mark takes it", async ({ page }) => {
  const large = generateLap(3, emptyTrack("large"), { road: "skinny" });
  await page.setViewportSize({ width: 568, height: 320 });
  await open(page, large, "Soggy Muffin");
  await screenOf(page, "Soggy Muffin");
  const added = free(large);
  await expect(mark(page, added)).toBeInViewport();
  await tapSeam(page, large, added, { x: 0.15, y: 0.15 });
  await expect(mark(page, added)).toHaveAttribute("data-gate", "on");
  // All of the screen fits, its whole name included.
  const title = await page.locator("#tool-title").boundingBox();
  expect(title.x + title.width).toBeLessThanOrEqual(568);
  const clipped = await page
    .locator("#tool-title")
    .evaluate(
      (e) => e.getBoundingClientRect().right > window.innerWidth || e.scrollWidth > e.clientWidth,
    );
  expect(clipped).toBe(false);
});

/** Publish the saved track through its board, and open it on the Checkpoints screen. */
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
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, name);
  await tap(page, "More");
  await tapId(page, "#build-publish");
  await expect(line(page)).toHaveText("Published: anyone can now race it");
  await tapId(page, "#menu-gates");
}

test("the author removes a published gate for everyone, keeps the times and cannot add one", async ({
  page,
}) => {
  const code = String(writeCode(MINE, "laps"));
  const best = `tabletop-racers:best:${code}:laps:1`;
  await published(page, MINE, "Gooey Waffle");
  await page.evaluate((k) => localStorage.setItem(k, "900"), best);
  const [first] = places(MINE);
  await tapSeam(page, MINE, free(MINE));
  await expect(line(page)).toHaveText("Checkpoints cannot be added to a published track");
  await expect(gates(page)).toHaveText(numbers(MINE));

  await tapSeam(page, MINE, first);
  await tap(page, "Save");
  await expect(question(page)).toHaveText(
    "Remove these checkpoints for everyone? This cannot be undone",
  );
  const sent = page.waitForRequest((r) => r.method() === "PUT" && r.url().endsWith("/layers"));
  await tapId(page, "#confirm-ok");
  const layers = writeLayers(without(MINE, first), "laps");
  expect((await sent).postDataJSON().layers).toBe(layers);
  await expect(line(page)).toHaveText("Checkpoints removed");
  // For everyone and for good: nothing to undo (spec 26-01).
  await expect(page.getByRole("button", { name: "Undo" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Redo" })).toBeDisabled();
  expect(await layersOf(page)).toBe(layers);
  expect(await page.evaluate((k) => localStorage.getItem(k), best)).toBe("900");
});

test("another's published track keeps its gates and says why", async ({ browser }, testInfo) => {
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
  await screenOf(other, "Soggy Muffin");
  const [first] = places(THEIRS);
  await tapSeam(other, THEIRS, first);
  await expect(line(other)).toHaveText("Only its author can change these checkpoints");
  await expect(mark(other, first)).toHaveAttribute("data-gate", "on");
  for (const context of browser.contexts()) await context.close();
});
