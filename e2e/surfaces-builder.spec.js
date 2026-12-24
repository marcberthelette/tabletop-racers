// Placing surfaces and objects in the builder (spec 27-06).
import { expect, test } from "@playwright/test";
import { trackId } from "../src/game/layers.js";
import { TRACKS } from "../src/game/tracks.js";
import { createTracks } from "../src/storage.js";
import { autopilot } from "../tests/autopilot.js";
import {
  confirmSave,
  open,
  openBuilder,
  openInBuilder,
  openSave,
  race,
  toHome,
  toRace,
  ready,
  skipCountdown,
  tap,
  tapId,
  touch,
} from "./helpers.js";

const BUILT_IN = TRACKS[1].track;
/** Long loop with crumbs on one curve: a track of the player's own, not the built-in one. */
const marked = BUILT_IN.tiles.find((t) => t.type === "curve");
const LOOP = {
  ...BUILT_IN,
  tiles: BUILT_IN.tiles.map((t) => (t === marked ? { ...t, item: "crumbs" } : t)),
};
const NAME = "Sticky Toast";
const straight = LOOP.tiles.find((t) => t.type === "straight");
const line = LOOP.tiles.find((t) => t.type === "startFinish");
const cell = (page, tile) => page.locator(`#grid [data-x="${tile.x}"][data-y="${tile.y}"]`);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const saved = (page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("tabletop-racers:track:"))
      .map((k) => JSON.parse(localStorage.getItem(k))),
  );

/** The entry the game itself would keep. */
function entry() {
  const items = new Map();
  const store = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    key: (i) => [...items.keys()][i] ?? null,
    get length() {
      return items.size;
    },
  };
  createTracks(
    () => store,
    () => "k",
  ).save({ name: NAME, mode: "laps", track: LOOP });
  return [...items].find(([key]) => key.includes(":track:"));
}

/** Long loop saved on the phone. */
async function kept(page) {
  const problems = await open(page);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    /** @type {[string, string]} */ (entry()),
  );
  await page.reload();
  await ready(page);
  return problems;
}

async function build(page) {
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, NAME);
}

/** Long loop in the builder with the surfaces mode on. */
async function surfaces(page) {
  const problems = await kept(page);
  await build(page);
  await tap(page, "Surfaces and objects");
  return problems;
}

test("place: honey is picked, a straight tapped, and honey shows on it", async ({ page }) => {
  const problems = await surfaces(page);
  await expect(button(page, "Straight")).toBeHidden();
  await tap(page, "Milk");
  await tap(page, "Honey");
  await expect(button(page, "Honey")).toHaveAttribute("aria-pressed", "true");
  await touch(page, cell(page, straight));
  await expect(cell(page, straight)).toHaveAttribute("data-item", "honey");
  await expect(cell(page, straight).locator(".item-honey")).toHaveCount(1);

  // The start line stays clean, and says why.
  await touch(page, cell(page, line));
  await expect(page.locator("#problems")).toHaveText("The start and finish stay clean");
  await expect(cell(page, line)).not.toHaveAttribute("data-item");

  // Undo takes it off; leaving the mode puts the road pieces back.
  await tap(page, "Undo");
  await expect(cell(page, straight)).not.toHaveAttribute("data-item");
  await tap(page, "Redo");
  await tap(page, "Surfaces and objects");
  await expect(button(page, "Straight")).toBeVisible();
  await expect(button(page, "Honey")).toBeHidden();
  await expect(cell(page, straight)).toHaveAttribute("data-item", "honey");
  expect(problems).toEqual([]);
});

test("cup: one piece tapped three times goes left, right, clean", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Cup");
  for (const item of ["cupLeft", "cupRight"]) {
    await touch(page, cell(page, straight));
    await expect(cell(page, straight)).toHaveAttribute("data-item", item);
    await expect(cell(page, straight).locator(".item-cup")).toHaveCount(1);
  }
  await touch(page, cell(page, straight));
  await expect(cell(page, straight)).not.toHaveAttribute("data-item");
  await expect(cell(page, straight).locator(".item-cup")).toHaveCount(0);
});

test("save new: both tracks are listed and only the old one keeps its best", async ({ page }) => {
  await kept(page);
  await race(page, NAME);
  await skipCountdown(page);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  await page.reload();
  await ready(page);

  await build(page);
  await tap(page, "Surfaces and objects");
  await touch(page, cell(page, straight));
  await openSave(page);
  await expect(page.locator("#save-new")).toBeVisible();
  await tapId(page, "#save-new");
  await expect(page.locator("#problems")).toContainText("no best time yet");
  const all = await saved(page);
  expect(all).toHaveLength(2);
  expect(all.filter((t) => t.name === NAME)).toHaveLength(1);

  // The best stays with the old layout: the new one has none.
  const honey = {
    ...LOOP,
    tiles: LOOP.tiles.map((t) =>
      t.x === straight.x && t.y === straight.y ? { ...t, item: "honey" } : t,
    ),
  };
  const bests = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith("tabletop-racers:best:")),
  );
  expect(bests.map((k) => k.split(":")[2])).toEqual([trackId(LOOP, "laps")]);
  expect(trackId(honey, "laps")).not.toBe(trackId(LOOP, "laps"));
});

test("small phone: every item button is at least 44 pixels and on screen", async ({ page }) => {
  await surfaces(page);
  await page.setViewportSize({ width: 568, height: 320 });
  const { width, height } = page.viewportSize();
  for (const name of [
    "Honey",
    "Milk",
    "Juice",
    "Crumbs",
    "Cereal",
    "Cup",
    "Boost",
    "Surfaces and objects",
    "Flip",
    "Waypoints",
  ]) {
    const box = await button(page, name).boundingBox();
    expect(box.width, name).toBeGreaterThanOrEqual(44);
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(width);
    expect(box.y + box.height, name).toBeLessThanOrEqual(height);
  }
});

test("test drive: the race has the items on the grid", async ({ page }) => {
  await surfaces(page);
  await touch(page, cell(page, straight));
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const spills = await page.evaluate(() => window.__game.scene().spills);
  expect(spills.sort()).toEqual(["crumbs", "honey"]);
});

test("boost: placed, drawn in the race and on the card, and the car speeds up (spec 28-03)", async ({
  page,
}) => {
  await surfaces(page);
  await tap(page, "Boost");
  await touch(page, cell(page, straight));
  await expect(cell(page, straight)).toHaveAttribute("data-item", "boost");
  await expect(cell(page, straight).locator(".item-boost")).toHaveCount(1);
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "Back");
  await toRace(page);
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#change-track");
  await expect(page.locator("#picker")).toBeVisible();
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  await expect(card.locator(".item-boost")).toHaveCount(1);
  await page.waitForFunction(() => !window.__game.guarded());
  await card.tap();
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect((await page.evaluate(() => window.__game.scene().spills)).sort()).toEqual([
    "boost",
    "crumbs",
  ]);
  await skipCountdown(page);
  const state = await page.evaluate(
    ([x, y]) => {
      const race = window.__game.race();
      const { car } = race.state;
      Object.assign(car, { x: x + 0.5, y: y + 0.5, speed: 1, vx: 0, vy: 0 });
      window.__game.step();
      return { boost: car.boost, speed: car.speed };
    },
    [straight.x, straight.y],
  );
  expect(state.boost).toBe(90);
  expect(state.speed).toBeGreaterThan(1);
});
