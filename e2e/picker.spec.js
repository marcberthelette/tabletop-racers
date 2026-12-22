// The track picker (spec 19-01), with the server's calls mocked.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { LONG_LOOP, SHORT_LOOP, TRACKS } from "../src/game/tracks.js";
import { hold, syncOn, tapId } from "./helpers.js";
import { API } from "./lobby-helpers.js";

const SHORT = writeCode(SHORT_LOOP, "laps");
const LONG = writeCode(LONG_LOOP, "laps");
const why = "Turn Sync on to find tracks";
const row = (over = {}) => ({
  code: SHORT,
  mode: "laps",
  laps: 3,
  author: "Zany Taco",
  builtIn: false,
  tries: 9,
  mine: false,
  ...over,
});
const three = [
  row(),
  row({ code: LONG, laps: 1, author: null, builtIn: true }),
  row({ code: LONG, laps: 2, author: null }),
];

const json = (route, body, status = 200) =>
  route.fulfill({
    status,
    headers: { "Access-Control-Allow-Origin": "*" },
    contentType: "application/json",
    body: JSON.stringify(body),
  });

/** A loop no built-in track has. */
const made = generateLap(1, SHORT_LOOP);
const tweaked = () => ({ cols: made.cols, rows: made.rows, tiles: made.tiles });
const tweakedCode = () => writeCode(made, "laps");

/** The menu, with Sync on unless `guest`; `list(query)` answers the list call. */
async function menu(page, { guest = false, list = () => ({ tracks: three }), authors = [] } = {}) {
  const asked = [];
  await page.route(/\/api\/v1\/tracks\/authors$/, (route) => {
    asked.push({ query: "authors" });
    return json(route, { authors });
  });
  await page.route(/\/api\/v1\/tracks(\?.*)?$/, (route) => {
    const query = new URL(route.request().url()).searchParams;
    asked.push({ query: query.toString(), headers: route.request().headers() });
    const answer = list(query);
    if (answer === null) return route.abort();
    if (answer.status) return json(route, answer.body, answer.status);
    return json(route, { page: Number(query.get("page") ?? 1), more: false, ...answer });
  });
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  if (!guest) await syncOn(page);
  return asked;
}

/** Saved tracks as storage holds them; the names are made from the lists, so none is renamed. */
const save = (page, entries) =>
  page.addInitScript((list) => {
    for (const [id, entry] of list) {
      localStorage.setItem(`tabletop-racers:track:${id}`, JSON.stringify(entry));
    }
  }, entries);
const unfinished = (name) => ({ version: 2, name, mode: "laps", tiles: [], cols: 12, rows: 8 });
const finished = (name, track) => ({ version: 1, name, mode: "laps", ...track });

const cards = (page) => page.locator("#picker-cards button");
const tab = (page, name) => page.locator(`#picker [data-tab="${name}"]`);
const open = async (page) => {
  await tapId(page, "#find-track");
  await expect(page.locator("#picker")).toBeVisible();
};
const openTab = async (page, name) => {
  await tapId(page, `#picker [data-tab="${name}"]`);
  await expect(tab(page, name)).toHaveAttribute("aria-pressed", "true");
};
/** A real tap: a card takes a click, so the grid can scroll under a finger. */
const tapCard = async (page, text) => {
  await page.waitForFunction(() => !window.__game.guarded());
  await cards(page).filter({ hasText: text }).first().tap();
};

test("a guest gets in on Built in, with Online off and told why", async ({ page }) => {
  const asked = await menu(page, { guest: true });
  await open(page);
  await expect(tab(page, "builtIn")).toHaveAttribute("aria-pressed", "true");
  await expect(tab(page, "online")).toHaveAttribute("aria-disabled", "true");
  await tapId(page, '#picker [data-tab="online"]');
  await expect(page.locator("#picker-line")).toHaveText(why);
  await expect(tab(page, "builtIn")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#picker-line")).toHaveText("", { timeout: 6000 });
  expect(asked).toEqual([]);
});

test("Built in shows every loop drawn, with the best for the menu's laps", async ({ page }) => {
  await menu(page, { guest: true });
  await page.evaluate(
    (code) => localStorage.setItem(`tabletop-racers:best:${code}:laps:3`, "600"),
    SHORT,
  );
  await open(page);
  const loops = TRACKS.filter((t) => t.mode === "laps");
  await expect(cards(page)).toHaveCount(loops.length);
  for (const [i, { name, track }] of loops.entries()) {
    await expect(cards(page).nth(i)).toContainText(name);
    const drawn = await cards(page)
      .nth(i)
      .locator("svg > g")
      .evaluateAll((all) => all.map((g) => g.getAttribute("transform")));
    expect(drawn).toEqual(
      track.tiles.map((t) => `translate(${t.x} ${t.y}) rotate(${t.rotation} .5 .5)`),
    );
  }
  await expect(cards(page).filter({ hasText: "Short loop" })).toContainText("0:10.00");
  await expect(cards(page).filter({ hasText: "Long loop" })).toContainText("No best yet");
  await expect(cards(page).filter({ hasText: "Short loop" })).toHaveAttribute(
    "aria-current",
    "true",
  );
});

test("a Built in or saved card sets the menu's track; unfinished ones are off", async ({
  page,
}) => {
  await save(page, [
    ["a1", unfinished("Silly Cocoa Spoon")],
    ["b2", finished("Fizzy Waffle", tweaked())],
  ]);
  await menu(page, { guest: true });
  await open(page);
  await tapCard(page, "Long loop");
  await expect(page.locator("#picker")).toBeHidden();
  await expect(page.locator("#go-name")).toHaveText("Long loop");
  await open(page);
  await openTab(page, "mine");
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(1)).toContainText("Unfinished");
  await expect(cards(page).nth(1)).toBeDisabled();
  await tapCard(page, "Fizzy Waffle");
  await expect(page.locator("#go-name")).toHaveText("Fizzy Waffle");
});

test("Online: one list call, no times, titles and authors", async ({ page }) => {
  const asked = await menu(page, {
    list: () => ({ tracks: [row({ code: tweakedCode(), laps: 2 }), ...three] }),
  });
  await open(page);
  await expect(tab(page, "online")).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(4);
  await expect(cards(page).nth(0)).toContainText("Zany Taco's track");
  await expect(cards(page).nth(0)).toContainText("2 laps · by Zany Taco");
  await expect(cards(page).nth(1)).toContainText("Short loop");
  await expect(cards(page).nth(2)).toContainText("1 lap · by Tabletop Racers");
  await expect(cards(page).nth(3)).toContainText("by former racer");
  await expect(page.locator("#picker-cards")).not.toContainText(/best|\d:\d\d/i);
  expect(asked.map((a) => a.query)).toEqual(["mode=laps&page=1"]);
  expect(asked[0].headers["x-player-id"]).toBeTruthy();
  expect(asked[0].headers.authorization).toMatch(/^Bearer /);
});

test("Filter: the author box offers matches, and laps and author start again", async ({ page }) => {
  const asked = await menu(page, { authors: ["Goofy Yeti", "Zany Taco"] });
  await open(page);
  await expect(cards(page)).toHaveCount(3);
  await expect(page.locator("#picker-filters")).toBeHidden();
  await tapId(page, "#picker-filter");
  await page.locator("#picker-author").fill("ta");
  const offered = page.locator("#picker-suggestions button");
  await expect(offered).toHaveText(["Zany Taco"]);
  await tapId(page, "#picker-suggestions button");
  await expect(offered).toHaveCount(0);
  await expect.poll(() => asked.at(-1).query).toBe("mode=laps&author=Zany+Taco&page=1");
  await page.locator("#picker-author").fill("");
  await expect.poll(() => asked.at(-1).query).toBe("mode=laps&page=1");
  await page.locator("#picker-laps").fill("2");
  await expect.poll(() => asked.at(-1).query).toBe("laps=2&mode=laps&page=1");
});

test("More adds the next page without repeats", async ({ page }) => {
  await menu(page, {
    list: (query) =>
      query.get("page") === "2"
        ? { tracks: [three[0], row({ laps: 5 })], more: false }
        : { tracks: three, more: true },
  });
  await open(page);
  await expect(cards(page)).toHaveCount(3);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#picker-more").tap();
  await expect(cards(page)).toHaveCount(4);
  await expect(page.locator("#picker-more")).toBeHidden();
});

test("an online card races, and Menu comes back to the picker as it was", async ({ page }) => {
  const asked = await menu(page);
  await open(page);
  await expect(cards(page)).toHaveCount(3);
  await page.waitForFunction(() => !window.__game.guarded());
  await cards(page).nth(2).tap();
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const setup = await page.evaluate(() => window.__game.setup());
  expect(setup).toMatchObject({ code: LONG, laps: 2, mode: "laps", name: "Long loop" });
  expect(setup.best).toContain(LONG);
  expect(setup.ghost).toContain(LONG);
  await tapId(page, "#pause");
  await tapId(page, "#paused [data-to-menu]");
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#picker")).toBeVisible();
  await expect(tab(page, "online")).toHaveAttribute("aria-pressed", "true");
  await expect(cards(page)).toHaveCount(3);
  expect(asked).toHaveLength(1);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
});

test("server off: Not available right now, and the menu still races", async ({ page }) => {
  await menu(page, { list: () => null });
  await open(page);
  await expect(page.locator("#picker-line")).toHaveText("Not available right now");
  await tapId(page, "#picker-back");
  await tapId(page, "#go");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("a refused token logs the phone out and shows the menu", async ({ page }) => {
  await menu(page, { list: () => ({ status: 401, body: { error: "unauthorised" } }) });
  await tapId(page, "#find-track");
  await expect(page.locator("#menu")).toBeVisible();
  await expect(page.locator("#picker")).toBeHidden();
  expect(await page.evaluate(() => window.__game.account().token)).toBeNull();
});

test("nothing found, and no saved tracks", async ({ page }) => {
  await menu(page, { list: () => ({ tracks: [] }) });
  await open(page);
  await expect(page.locator("#picker-line")).toHaveText("No tracks found");
  await openTab(page, "mine");
  await expect(page.locator("#picker-line")).toHaveText("No saved tracks");
});

// The menu's fullest row: Share and Publish beside the other three and Race.
for (const [width, height] of [
  [640, 320],
  [915, 412],
]) {
  test(`the menu's buttons fit their words and do not overlap at ${width} by ${height}`, async ({
    page,
  }) => {
    await menu(page, { guest: true });
    await page.setViewportSize({ width, height });
    await page.evaluate(() => (document.getElementById("publish").hidden = false));
    const bad = await page.evaluate(() => {
      const card = document.getElementById("menu-card").getBoundingClientRect();
      const shown = [...document.querySelectorAll("#menu-actions button")].filter((b) => !b.hidden);
      const boxes = shown.map((b) => b.getBoundingClientRect());
      return shown.flatMap((b, i) => [
        ...(b.scrollWidth > b.clientWidth ? [`${b.id} is cut`] : []),
        ...(boxes[i].left < card.left || boxes[i].right > card.right ? [`${b.id} is out`] : []),
        ...(i && boxes[i].left < boxes[i - 1].right ? [`${b.id} overlaps`] : []),
        ...(boxes[i].height < 44 ? [`${b.id} is low`] : []),
      ]);
    });
    expect(bad).toEqual([]);
    const card = await page.locator("#menu-card").boundingBox();
    expect(card.y).toBeGreaterThanOrEqual(0);
    expect(card.y + card.height).toBeLessThanOrEqual(height);
  });
}
