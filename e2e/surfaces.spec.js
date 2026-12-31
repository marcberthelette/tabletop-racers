// Spots, the open table and random boosts in the real game (specs 30-02 to 30-04).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { trackId, writeLayers } from "../src/game/layers.js";
import { TRACK_COLOURS } from "../src/game/spill-tracks.js";
import { makeLink } from "../src/game/link.js";
import { checkTrack } from "../src/game/track.js";
import { TRACKS } from "../src/game/tracks.js";
import { createTracks } from "../src/storage.js";
import { hold, pick, race, ready, skipCountdown, tap, tapId, toRace, wait } from "./helpers.js";

const LOOP = TRACKS[1].track;
const check = checkTrack(LOOP, "laps");
if (!check.ok) throw new Error("Long loop cannot be raced");
/** Long loop with a boost pad and one of each spot, the spots along its first pieces. */
const SPILT = {
  ...LOOP,
  tiles: LOOP.tiles.map((t) => (t === check.path[1] ? { ...t, item: "boost" } : t)),
  spots: ["honey-s", "milk-s", "juice-s", "crumbs-s", "cereal-s", "cereal-l", "cup"].map(
    (type, i) => ({ type, x: check.path[i + 2].x + 0.5, y: check.path[i + 2].y + 0.5 }),
  ),
};
const OPEN = { ...LOOP, open: true, boosts: true };
const NAME = "Sticky Toast";

/** The entry the game itself would keep. */
function entry(track) {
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
    () => "spilt",
  ).save({ name: NAME, mode: "laps", track });
  return [...items].find(([key]) => key.includes(":track:"));
}

async function open(page, track = SPILT, hash = "") {
  if (track) {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      /** @type {[string, string]} */ (entry(track)),
    );
  }
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await hold(page, "landscape");
  await page.goto(`/?test${hash}`);
  await ready(page);
  return problems;
}
const scene = (page) => page.evaluate(() => window.__game.scene());
/** Run the race on to step `n`, with no controls held. */
const stepTo = (page, n) =>
  page.evaluate((n) => {
    while (window.__game.race().state.time < n) window.__game.step();
  }, n);

test("a saved track with spots is raced with every puddle, cup and heap drawn", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, NAME);
  const now = await scene(page);
  // In saved order, by row and then column, under the boost pad.
  expect([...now.spills].sort()).toEqual(["boost", "crumbs", "honey", "milk"]);
  // Heaps of 5 and 10 loops, and a cup.
  expect(now.things).toHaveLength(16);
  expect(now.road).toBe(true);
  expect(problems).toEqual([]);
});

test("a hit loop of cereal is drawn where it came to rest", async ({ page }) => {
  await open(page);
  await race(page, NAME);
  await skipCountdown(page);
  const before = (await scene(page)).things;
  await page.evaluate(() => {
    const things = window.__game.scene().things;
    const { car } = window.__game.race().state;
    // Onto a loop of cereal: unlike a cup, it has others close by.
    const near = things.find((t, i) =>
      things.some((o, j) => i !== j && Math.hypot(o.x - t.x, o.y - t.y) < 0.35),
    );
    Object.assign(car, { x: near.x, y: near.y, speed: 2, vx: 2, vy: 0, heading: Math.PI / 2 });
    for (let i = 0; i < 60; i++) window.__game.step();
  });
  await wait(page);
  const after = (await scene(page)).things;
  expect(after).not.toEqual(before);
});

test("an open table is raced with no road, cereal lining the course, and nothing made anew", async ({
  page,
}) => {
  const problems = await open(page, OPEN);
  await race(page, NAME);
  const now = await scene(page);
  expect(now.road).toBe(false);
  expect(now.things.length).toBeGreaterThan(50);
  // No decoration that could be taken for an item.
  expect(now.props).toBe(0);
  await skipCountdown(page);
  await stepTo(page, 30);
  await wait(page);
  expect((await scene(page)).objects).toBe(now.objects);
  expect(problems).toEqual([]);
});

test("a random boost appears at 5 s, blinks, can be taken and goes", async ({ page }) => {
  await open(page, OPEN);
  await race(page, NAME);
  await skipCountdown(page);
  await wait(page);
  expect((await scene(page)).pickup).toBeNull();
  await stepTo(page, 310);
  await wait(page);
  const first = (await scene(page)).pickup;
  expect(first).toMatchObject({ alpha: 1 });
  await stepTo(page, 570);
  // It blinks for its last 1.5 s: dim on every other 10 steps.
  await expect.poll(async () => (await scene(page)).pickup?.alpha).toBeLessThan(1);
  await page.evaluate(({ x, y }) => {
    window.__game.put(0, { x, y });
    window.__game.step();
  }, first);
  await wait(page);
  expect((await scene(page)).pickup).toBeNull();
  expect(await page.evaluate(() => window.__game.race().state.car.boost)).toBeGreaterThan(0);
});

test("the track picker's card shows the spots", async ({ page }) => {
  await open(page);
  await toRace(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  for (const item of ["honey", "milk", "crumbs", "cup", "cereal", "boost"]) {
    await expect(card.locator(`.item-${item}`).first()).toBeAttached();
  }
});

test("a track with spots keeps its own best time, and the plain one is unchanged", async ({
  page,
}) => {
  const plain = writeCode(LOOP, "laps");
  await page.addInitScript(
    (code) => localStorage.setItem(`tabletop-racers:best:${code}:laps:3`, "600"),
    plain,
  );
  await open(page);
  await pick(page, NAME);
  await expect(page.locator("#race-best")).toHaveText("–");
  await pick(page, TRACKS[1].name);
  await expect(page.locator("#race-best")).toHaveText("0:10.00");
});

test("a shared track with spots and options is added from its link", async ({ page }) => {
  const track = { ...SPILT, open: true };
  const link = makeLink("", String(writeCode(track, "laps")), writeLayers(track, "laps") ?? "");
  await open(page, null, link.slice(link.indexOf("#")));
  await expect(page.locator("#confirm-text")).toHaveText(/^Add /);
  await tap(page, "Add");
  await expect.poll(() => page.evaluate(() => window.__game.code())).toBe(trackId(track, "laps"));
});

test("cereal pushed off the table shrinks until it is gone", async ({ page }) => {
  const problems = await open(page, { ...LOOP, open: true });
  await race(page, NAME, 1);
  await skipCountdown(page);
  // Drive the car into the loop nearest an edge of the table, heading out over it.
  const at = await page.evaluate(
    ([cols, rows]) => {
      const ways = (t) => [
        [t.x, -Math.PI / 2],
        [cols - t.x, Math.PI / 2],
        [t.y, 0],
        [rows - t.y, Math.PI],
      ];
      const found = window.__game
        .scene()
        .things.flatMap((t, i) => ways(t).map(([far, heading]) => ({ ...t, i, far, heading })))
        .sort((a, b) => a.far - b.far)[0];
      const { car } = window.__game.race().state;
      const [vx, vy] = [3 * Math.sin(found.heading), -3 * Math.cos(found.heading)];
      Object.assign(car, { x: found.x, y: found.y, heading: found.heading, speed: 3, vx, vy });
      return found;
    },
    [LOOP.cols, LOOP.rows],
  );
  expect(at.far).toBeLessThan(0.6);
  const loop = async () => (await scene(page)).things[at.i];
  await expect.poll(async () => (await loop()).size ?? 1, { intervals: [50] }).toBeLessThan(0.8);
  await expect.poll(async () => (await loop()).visible).toBe(false);
  expect(problems).toEqual([]);
});

test("spill tracks: amber dashes follow the car out of honey, and fade", async ({ page }) => {
  const track = { ...LOOP, open: true, spots: [{ type: "honey-m", x: 4, y: 2.5 }] };
  const problems = await open(page, track);
  await race(page, NAME);
  await skipCountdown(page);
  const after = await page.evaluate(() => {
    const go = { left: false, right: false, gas: true, brake: false };
    const car = window.__game.race().state.car;
    Object.assign(car, { x: 4, y: 2.5, heading: Math.PI / 2, speed: 1.5, vx: 1.5, vy: 0 });
    window.__game.step(go);
    const inside = window.__game.tracks().count;
    for (let i = 0; i < 60; i++) window.__game.step(go);
    return { inside, ...window.__game.tracks() };
  });
  expect(after.inside).toBe(0);
  expect(after.count).toBeGreaterThan(0);
  expect(after.colours).toEqual([TRACK_COLOURS.honey]);
  await expect.poll(async () => (await scene(page)).tracks).toBeGreaterThan(0);
  const faded = await page.evaluate(() => {
    for (let i = 0; i < 300; i++) window.__game.step();
    return window.__game.tracks().count;
  });
  expect(faded).toBe(0);
  expect(problems).toEqual([]);
});
