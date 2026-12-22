// The Race screen (spec 19-02), with the server's board mocked.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { LONG_LOOP, SHORT_LOOP } from "../src/game/tracks.js";
import { RUN, hold, pick, syncOn, tap, tapId } from "./helpers.js";
import { API } from "./lobby-helpers.js";

const LONG = writeCode(LONG_LOOP, "laps");
const OTHER = writeCode(generateLap(1, SHORT_LOOP), "laps");

/** The Race screen, with every board call answered by `board` and noted. */
async function open(page, { board = () => ({ status: 404 }), guest = true } = {}) {
  const asked = [];
  await page.route(/\/api\/v1\/boards\//, (route) => {
    asked.push({ url: route.request().url(), headers: route.request().headers() });
    const { status = 200, ...body } = board();
    return route.fulfill({
      status,
      headers: { "Access-Control-Allow-Origin": "*" },
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  if (!guest) await syncOn(page);
  return asked;
}
const screen = (page) => page.evaluate(() => window.__game.screen());
const name = (page) => page.locator("#name-value");
const best = (page) => page.locator("#race-best");
const record = (page) => page.locator("#race-record");
const holder = (page) => page.locator("#race-holder");
const save = (page, entry) =>
  page.addInitScript((text) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("tabletop-racers:track:a1", text);
    }
  }, JSON.stringify(entry));
const again = async (page) => {
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
};
const fizzy = () => {
  const { cols, rows, tiles } = generateLap(1, SHORT_LOOP);
  return { version: 1, name: "Fizzy Waffle", mode: "laps", cols, rows, tiles };
};

test("first opened: Short loop, 3 laps, drawn, with no best and no options but Laps", async ({
  page,
}) => {
  await open(page);
  await expect(name(page)).toHaveText("Short loop");
  await expect(page.locator("#laps-value")).toHaveText("3");
  await expect(best(page)).toHaveText("–");
  await expect(page.locator("#race-drawing svg > g")).toHaveCount(SHORT_LOOP.tiles.length);
  await expect(page.locator("#race-options .option")).toHaveCount(1);
  for (const hidden of ["Share", "Publish", "Back"]) {
    await expect(page.getByRole("button", { name: hidden, exact: true })).toHaveCount(0);
  }
});

test("Nothing sent without Sync: the record is a dash", async ({ page }) => {
  const asked = await open(page);
  await pick(page, "Long loop");
  await page.waitForTimeout(1500);
  await expect(record(page)).toHaveText("–");
  await expect(holder(page)).toHaveText("Turn Sync on");
  expect(asked).toEqual([]);
});

test("Record with Sync on: holder and time, asked without the player's ID", async ({ page }) => {
  const asked = await open(page, {
    guest: false,
    board: () => ({ top: [{ rank: 1, name: "Zany Taco", time: 600, tries: 1, ghost: "g" }] }),
  });
  await expect(record(page)).toHaveText("0:10.00");
  await expect(holder(page)).toHaveText("Zany Taco");
  expect(asked).toHaveLength(1);
  expect(asked[0].headers["x-player-id"]).toBeUndefined();
  expect(asked[0].headers.authorization).toBeUndefined();
});

test("an unpublished track says so", async ({ page }) => {
  await open(page, { guest: false });
  await expect(holder(page)).toHaveText("Not published");
});

test("Laps: + shows 4 laps, with that lap count's best and record", async ({ page }) => {
  const asked = await open(page, {
    guest: false,
    board: () => ({ top: [] }),
  });
  await expect(holder(page)).toHaveText("No times yet");
  const code = writeCode(SHORT_LOOP, "laps");
  await page.evaluate(
    (key) => localStorage.setItem(key, "1200"),
    `tabletop-racers:best:${code}:laps:4`,
  );
  await tapId(page, "#laps-more");
  await expect(page.locator("#laps-value")).toHaveText("4");
  await expect(best(page)).toHaveText("0:20.00");
  await expect.poll(() => asked.at(-1).url).toMatch(/\/4$/);
});

test("Change track: the card tapped is shown", async ({ page }) => {
  await open(page);
  await pick(page, "Long loop");
  await expect(name(page)).toHaveText("Long loop");
  await expect(page.locator("#race-drawing svg > g")).toHaveCount(LONG_LOOP.tiles.length);
});

test("Unfinished: picked with Change track, it opens in the builder", async ({ page }) => {
  await save(page, {
    version: 2,
    name: "Silly Cocoa Spoon",
    mode: "laps",
    tiles: [],
    cols: 12,
    rows: 8,
  });
  await open(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#picker-cards button").first().tap();
  await expect.poll(() => screen(page)).toBe("builder");
});

test("Race against: the number chosen races, and Settings has no opponents", async ({ page }) => {
  await open(page);
  await tapId(page, "#open-against");
  await tapId(page, '#against [data-opponents="2"]');
  await tapId(page, '#against [data-level="hard"]');
  await tapId(page, "#against-done");
  await expect(page.locator("#against")).toBeHidden();
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.opponents().length)).toBe(2);
  await expect(page.locator("#slide-opponents, #slide-level")).toHaveCount(0);
});

test("Start at once: openRace with a ghost races it", async ({ page }) => {
  await open(page);
  await tapId(page, "#open-against");
  await tapId(page, '#against [data-ghost="off"]');
  await tapId(page, "#against-done");
  await page.waitForFunction(() => !window.__game.guarded());
  await page.evaluate((code) => {
    const ghost = { time: 600, samples: new Int16Array(60), at: null, name: "Zany Taco" };
    window.__game.openRace({ code, mode: "laps", laps: 2, ghost, start: true });
  }, LONG);
  await expect.poll(() => screen(page)).toBe("race");
  expect(await page.evaluate(() => window.__game.setup())).toMatchObject({ code: LONG, laps: 2 });
  expect(await page.evaluate(() => window.__game.boardGhost())).toMatchObject({
    name: "Zany Taco",
  });
  await tapId(page, "#pause");
  await expect(page.locator("#pause-ghost")).toContainText("Zany Taco");
});

test("a picked ghost is named in Race against and can be cleared there", async ({ page }) => {
  await open(page);
  await page.evaluate((code) => {
    const ghost = { time: 600, samples: new Int16Array(60), at: null, name: "Zany Taco" };
    window.__game.openRace({ code, mode: "laps", laps: 2, ghost });
  }, LONG);
  expect(await screen(page)).toBe("menu");
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#open-against");
  await expect(page.locator("#against-name")).toHaveText("Picked: Zany Taco's ghost");
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#against-clear");
  await expect(page.locator("#against-picked")).toBeHidden();
});

test("openRace: an online track under its name, a message, and Track Builder copies it", async ({
  page,
}) => {
  await open(page);
  await page.evaluate((code) => {
    window.__game.openRace({ code, mode: "laps", laps: 5, name: "<b>Theirs</b>", message: "Hi" });
  }, OTHER);
  await expect(name(page)).toHaveText("<b>Theirs</b>");
  await expect(page.locator("#laps-value")).toHaveText("5");
  await expect(page.locator("#menu-message")).toHaveText("Hi");
  expect(await page.evaluate(() => window.__game.currentTrack())).toEqual({
    code: OTHER,
    mode: "laps",
    laps: 5,
    name: "<b>Theirs</b>",
  });
  await tap(page, "Track Builder");
  await expect.poll(() => screen(page)).toBe("builder");
});

test("the last track raced comes back after a reload; a deleted one is Short loop", async ({
  page,
}) => {
  await save(page, fizzy());
  await open(page);
  await pick(page, "Fizzy Waffle");
  await tapId(page, "#laps-less");
  await tap(page, "Race");
  await expect.poll(() => screen(page)).toBe("race");
  await again(page);
  await expect(name(page)).toHaveText("Fizzy Waffle");
  await expect(page.locator("#laps-value")).toHaveText("2");
  expect(await page.evaluate(() => window.__game.lastRaced())).toMatchObject({ laps: 2 });
  await page.evaluate(() => localStorage.removeItem("tabletop-racers:track:a1"));
  await again(page);
  await expect(name(page)).toHaveText("Short loop");
  await expect(page.locator("#laps-value")).toHaveText("3");
});

test("A to B is off: a saved one is not offered by Change track, and nothing is deleted", async ({
  page,
}) => {
  await save(page, { version: 1, name: "Wobbly Jar", mode: "aToB", ...RUN });
  await open(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  await expect(page.locator("#picker-line")).toHaveText("No saved tracks");
  expect(
    await page.evaluate(() => localStorage.getItem("tabletop-racers:track:a1")),
  ).not.toBeNull();
});

test("the shown track deleted in the builder gives way to Short loop, table and all", async ({
  page,
}) => {
  await save(page, fizzy());
  await open(page);
  const table = () => page.evaluate(() => window.__game.shown().key);
  const short = await table();
  await pick(page, "Fizzy Waffle");
  expect(await table()).not.toBe(short);
  await tap(page, "Track Builder");
  await tap(page, "Delete track");
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "Delete");
  await expect(name(page)).toHaveText("Short loop");
  expect(await table()).toBe(short);
});
