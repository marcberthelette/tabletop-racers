// Surfaces and objects in the real game (specs 27-03 to 27-05).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { trackId, writeLayers } from "../src/game/layers.js";
import { makeLink } from "../src/game/link.js";
import { ITEMS } from "../src/game/items.js";
import { checkTrack } from "../src/game/track.js";
import { TRACKS } from "../src/game/tracks.js";
import { createTracks } from "../src/storage.js";
import { hold, pick, race, ready, skipCountdown, tap, tapId, toRace, wait } from "./helpers.js";

const LOOP = TRACKS[1].track;
const check = checkTrack(LOOP, "laps");
if (!check.ok) throw new Error("Long loop cannot be raced");
/** Long loop with one of each item, on the first straights and curves after the line. */
const SPILT = {
  ...LOOP,
  tiles: LOOP.tiles.map((t) => {
    const item = ITEMS[check.path.indexOf(t) - 1];
    return item ? { ...t, item } : t;
  }),
};
const NAME = "Sticky Toast";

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
    () => "spilt",
  ).save({ name: NAME, mode: "laps", track: SPILT });
  return [...items].find(([key]) => key.includes(":track:"));
}

async function open(page, hash = "", saved = true) {
  if (saved) {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      /** @type {[string, string]} */ (entry()),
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

test("a saved track with each item is raced with every item drawn on its piece", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, NAME);
  const now = await scene(page);
  expect(now.spills.sort()).toEqual(["boost", "crumbs", "honey", "juice", "milk"]);
  // Two cups and five loops of cereal.
  expect(now.things).toHaveLength(7);
  expect(problems).toEqual([]);
});

test("a hit loop of cereal is drawn where it came to rest", async ({ page }) => {
  await open(page);
  await race(page, NAME);
  await skipCountdown(page);
  const before = (await scene(page)).things;
  await page.evaluate(() => {
    const things = window.__game.scene().things;
    const race = window.__game.race();
    const { car } = race.state;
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

test("the track picker's card shows the items", async ({ page }) => {
  await open(page);
  await toRace(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  for (const item of ["honey", "milk", "juice", "crumbs", "cup", "cereal"]) {
    await expect(card.locator(`.item-${item}`).first()).toBeAttached();
  }
});

test("each surfaced track keeps its own best time, and the plain one is unchanged", async ({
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

test("a shared surfaced track is added from its link with its items", async ({ page }) => {
  const link = makeLink("", String(writeCode(SPILT, "laps")), writeLayers(SPILT, "laps") ?? "");
  await open(page, link.slice(link.indexOf("#")), false);
  await expect(page.locator("#confirm-text")).toHaveText(/^Add /);
  await tap(page, "Add");
  await expect.poll(() => page.evaluate(() => window.__game.code())).toBe(trackId(SPILT, "laps"));
});
