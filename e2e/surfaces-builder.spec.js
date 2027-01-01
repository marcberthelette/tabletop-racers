// Spots and the two switches in the builder (specs 30-05 and 28-03).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { trackId } from "../src/game/layers.js";
import { TRACKS } from "../tests/old-tracks.js";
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
  drag,
  builderLine,
  pickTable,
  toBuilderMenu,
} from "./helpers.js";

const BUILT_IN = TRACKS[1].track;
/** Long loop with milk on the table: a track of the player's own, not the built-in one. */
const LOOP = { ...BUILT_IN, spots: [{ type: "milk-s", x: 0.5, y: 7.5 }] };
const NAME = "Sticky Toast";
const straight = LOOP.tiles.find((t) => t.type === "straight");
/** Long loop with a boost pad on its straight, as an older game placed it. */
const PADDED = {
  ...LOOP,
  tiles: LOOP.tiles.map((t) => (t === straight ? { ...t, item: "boost" } : t)),
};
const line = LOOP.tiles.find((t) => t.type === "startFinish");
/** The buttons of the obstacle screen, in their order (spec 39-03). */
const KINDS = ["Honey", "Milk", "Cereal", "Pitcher", "Mug", "Bowl", "Plate", "Box", "Flat box"];
const cell = (page, tile) => page.locator(`#grid [data-x="${tile.x}"][data-y="${tile.y}"]`);
const button = (page, name) => page.getByRole("button", { name, exact: true });
const saved = (page) =>
  page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("tabletop-racers:track:"))
      .map((k) => JSON.parse(localStorage.getItem(k))),
  );

/** The entry the game itself would keep. */
function entry(track = LOOP) {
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
  ).save({ name: NAME, mode: "laps", track });
  return [...items].find(([key]) => key.includes(":track:"));
}

/** Long loop saved on the phone. */
async function kept(page, track) {
  const problems = await open(page);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    /** @type {[string, string]} */ (entry(track)),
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

/** Long loop in the builder with the droplet on. */
async function surfaces(page, track) {
  const problems = await kept(page, track);
  await build(page);
  await tap(page, "Obstacles");
  return problems;
}

/** A point of the table, in tiles, as a place on the screen. */
async function spot(page, x, y) {
  const first = await page.locator('#grid [data-x="0"][data-y="0"]').boundingBox();
  return { x: first.x + x * first.width, y: first.y + y * first.height };
}
const tapAt = async (page, x, y) => {
  const at = await spot(page, x, y);
  await drag(page, at, at);
};
const layer = (page, kind) => page.locator(`#spot-layer .item-${kind}`);
const guarded = (page) => page.waitForFunction(() => !window.__game.guarded());

test("place and cycle: a tap drops honey, more taps size it up and remove it", async ({ page }) => {
  const problems = await surfaces(page);
  await expect(button(page, "Straight")).toBeHidden();
  await expect(button(page, "Boost")).toHaveCount(0);
  await expect(button(page, "Honey")).toHaveAttribute("aria-pressed", "true");
  const widths = [];
  for (let i = 0; i < 3; i++) {
    await tapAt(page, 2, 1);
    await expect(layer(page, "honey")).not.toHaveCount(0);
    widths.push((await layer(page, "honey").first().boundingBox()).width);
  }
  expect(widths[1]).toBeGreaterThan(widths[0]);
  expect(widths[2]).toBeGreaterThan(widths[1]);
  await tapAt(page, 2, 1);
  await expect(layer(page, "honey")).toHaveCount(0);

  // Leaving the droplet puts the road pieces back; the spot placed stays.
  await tapAt(page, 2, 1);
  await tapId(page, "#tool-back");
  await expect(button(page, "Straight")).toBeVisible();
  await expect(button(page, "Honey")).toBeHidden();
  await expect(layer(page, "honey")).not.toHaveCount(0);
  expect(problems).toEqual([]);
});

test("undo: a spot just placed goes, and comes back with Redo", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Pitcher");
  await tapAt(page, 2, 1);
  await expect(layer(page, "cup")).toHaveCount(1);
  await tap(page, "Undo");
  await expect(layer(page, "cup")).toHaveCount(0);
  await tap(page, "Redo");
  await expect(layer(page, "cup")).toHaveCount(1);
});

test("a spot is dragged to another place, and off the grid to remove it", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Pitcher");
  await tapAt(page, 2, 1);
  const before = await layer(page, "cup").boundingBox();
  await drag(page, await spot(page, 2, 1), await spot(page, 4, 1));
  const after = await layer(page, "cup").boundingBox();
  expect(after.x).toBeGreaterThan(before.x + before.width);
  await drag(page, await spot(page, 4, 1), page.locator("#problems"));
  await expect(layer(page, "cup")).toHaveCount(0);
});

test("a cup is refused on the start, and says why", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Pitcher");
  await tapAt(page, line.x + 0.5, line.y + 0.5);
  await expect(page.locator("#problems")).toHaveText("Nothing on the start or finish");
  await expect(layer(page, "cup")).toHaveCount(0);
});

test("objects: each button places its object, and it is in the race", async ({ page }) => {
  const problems = await surfaces(page);
  // Far from the road, the line and one another.
  for (const [name, x, y] of /** @type {const} */ ([
    ["Mug", 0.5, 0.5],
    ["Bowl", 6.5, 0.5],
    ["Plate", 6.5, 3],
    ["Box", 9.5, 4],
  ])) {
    await tap(page, name);
    await tapAt(page, x, y);
  }
  for (const kind of ["mug", "bowl", "plate", "box"]) {
    await expect(layer(page, kind)).toHaveCount(1);
  }
  await tapId(page, "#tool-back");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const things = await page.evaluate(() => window.__game.scene().things);
  expect(things.map((t) => [t.x, t.y]).sort()).toEqual([
    [0.5, 0.5],
    [6.5, 0.5],
    [6.5, 3],
    [9.5, 4],
  ]);
  expect(problems).toEqual([]);
});

test("objects: a tap turns a box, a second removes it", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Box");
  await tapAt(page, 9.5, 4);
  const across = await layer(page, "box").boundingBox();
  expect(across.width).toBeGreaterThan(across.height);
  await tapAt(page, 9.5, 4);
  const down = await layer(page, "box").boundingBox();
  expect(down.height).toBeGreaterThan(down.width);
  await tapAt(page, 9.5, 4);
  await expect(layer(page, "box")).toHaveCount(0);
});

test("objects: a plate on the road is refused, and the line says why", async ({ page }) => {
  await surfaces(page);
  await tap(page, "Plate");
  // A straight clear of the start, which would be the reason given for one beside it.
  const far = LOOP.tiles.find(
    (t) => t.type === "straight" && Math.hypot(t.x - line.x, t.y - line.y) > 2,
  );
  await tapAt(page, far.x + 0.5, far.y + 0.5);
  await expect(page.locator("#problems")).toHaveText(
    "A plate goes beside the road, not in the middle",
  );
  await expect(layer(page, "plate")).toHaveCount(0);
});

test("a tap on a boost pad's arrows takes the pad off", async ({ page }) => {
  await surfaces(page, PADDED);
  await expect(cell(page, straight)).toHaveAttribute("data-item", "boost");
  await tapAt(page, straight.x + 0.5, straight.y + 0.5);
  await expect(cell(page, straight)).not.toHaveAttribute("data-item");
  await expect(layer(page, "honey")).toHaveCount(0);
});

test("switches: Open table is turned on, saved and loaded open", async ({ page }) => {
  await kept(page);
  await build(page);
  await pickTable(page, "open");
  await expect(page.locator('[data-table="open"]')).toHaveAttribute("aria-pressed", "true");
  await tap(page, "More");
  await guarded(page);
  await tapId(page, "#build-boosts");
  await expect(page.locator("#build-boosts")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#more")).toBeVisible();
  await guarded(page);
  await tap(page, "Close");
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  await page.reload();
  await ready(page);
  await build(page);
  await toBuilderMenu(page);
  await expect(page.locator('[data-table="open"]')).toHaveAttribute("aria-pressed", "true");
  await tap(page, "More");
  await expect(page.locator("#build-boosts")).toHaveAttribute("aria-pressed", "true");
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
  await tap(page, "Obstacles");
  await tapAt(page, 2, 1);
  await openSave(page);
  await expect(page.locator("#save-new")).toBeVisible();
  await tapId(page, "#save-new");
  await expect(builderLine(page)).toContainText("no best time yet");
  const all = await saved(page);
  expect(all).toHaveLength(2);
  expect(all.filter((t) => t.name === NAME)).toHaveLength(1);

  // The best stays with the old layout: the new one has none.
  const bests = await page.evaluate(() =>
    Object.keys(localStorage).filter((k) => k.startsWith("tabletop-racers:best:")),
  );
  expect(bests.map((k) => k.split(":")[2])).toEqual([trackId(LOOP, "laps")]);
  expect(writeCode(LOOP, "laps")).not.toBeNull();
});

test("small phone: the palette and the switch are on screen, 44 pixels", async ({ page }) => {
  await surfaces(page);
  await page.setViewportSize({ width: 568, height: 320 });
  const { width, height } = page.viewportSize();
  const inside = async (locator, name) => {
    const box = await locator.boundingBox();
    expect(box.width, name).toBeGreaterThanOrEqual(44);
    expect(box.height, name).toBeGreaterThanOrEqual(44);
    expect(box.x, name).toBeGreaterThanOrEqual(0);
    expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, name).toBeLessThanOrEqual(width);
    expect(box.y + box.height, name).toBeLessThanOrEqual(height);
  };
  for (const name of [...KINDS, "Back", "Generate obstacles"]) {
    await inside(button(page, name), name);
  }
  await tap(page, "More");
  await inside(button(page, "Random boosts"), "Random boosts");
});

test("test drive: the race has the spots on the grid", async ({ page }) => {
  await surfaces(page);
  await tapAt(page, 2, 1);
  await tapId(page, "#tool-back");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const spills = await page.evaluate(() => window.__game.scene().spills);
  expect(spills.sort()).toEqual(["honey", "milk"]);
});

test("a boost pad is on the card and in the race, and the car speeds up (spec 28-03)", async ({
  page,
}) => {
  await kept(page, PADDED);
  await toRace(page);
  await guarded(page);
  await tapId(page, "#change-track");
  await expect(page.locator("#picker")).toBeVisible();
  await tapId(page, '#picker [data-tab="mine"]');
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  await expect(card.locator(".item-boost")).toHaveCount(1);
  await guarded(page);
  await card.tap();
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect((await page.evaluate(() => window.__game.scene().spills)).sort()).toEqual([
    "boost",
    "milk",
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

test("objects: a flat box is placed with its spill, turned by a tap and raced", async ({
  page,
}) => {
  const problems = await surfaces(page);
  await tap(page, "Flat box");
  await tapAt(page, 9.5, 3);
  const box = layer(page, "flatbox");
  await expect(box).toHaveCount(1);
  await expect(layer(page, "cereal")).toHaveCount(10);
  const first = await box.boundingBox();
  expect(first.height).toBeGreaterThan(first.width);
  await tapAt(page, 9.5, 3);
  const next = await box.boundingBox();
  expect(next.width).toBeGreaterThan(next.height);
  await tapId(page, "#tool-back");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const things = await page.evaluate(() => window.__game.scene().things);
  expect(things).toHaveLength(11);
  expect(problems).toEqual([]);
});
