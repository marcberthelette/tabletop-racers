// The Find a track screen (spec 17-02), with both calls mocked.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { LONG_LOOP, SHORT_LOOP } from "../src/game/tracks.js";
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
  row({ mine: true }),
  row({ code: LONG, laps: 1, author: null, builtIn: true, tries: 5 }),
  row({ code: LONG, laps: 2, author: null, tries: 2 }),
];

const json = (route, body, status = 200) =>
  route.fulfill({
    status,
    headers: { "Access-Control-Allow-Origin": "*" },
    contentType: "application/json",
    body: JSON.stringify(body),
  });

/** The menu, with Sync on unless `guest`; `list(query)` answers the list call. */
async function menu(page, { guest = false, list = () => ({ tracks: three }), authors = [] } = {}) {
  const asked = [];
  await page.route(/\/api\/v1\/tracks\/authors$/, (route) => json(route, { authors }));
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
const button = (page) => page.locator("#find-track");
const rows = (page) => page.locator("#find-rows button");
const open = async (page) => {
  await tapId(page, "#find-track");
  await expect(page.locator("#find")).toBeVisible();
};

test("a guest sees Find a track greyed out, is told why on tap and hover, and cannot open it", async ({
  page,
}) => {
  const asked = await menu(page, { guest: true });
  await expect(button(page)).toHaveAttribute("aria-disabled", "true");
  await tapId(page, "#find-track");
  await expect(page.locator("#menu-message")).toHaveText(why);
  await expect(page.locator("#find")).toBeHidden();
  await expect(page.locator("#menu-message")).toHaveText("", { timeout: 6000 });
  await button(page).dispatchEvent("pointerenter", { pointerType: "mouse" });
  await expect(page.locator("#menu-message")).toHaveText(why);
  await button(page).dispatchEvent("pointerleave", { pointerType: "mouse" });
  await expect(page.locator("#menu-message")).toHaveText("");
  expect(asked).toEqual([]);
});

test("the list: order, authors, tries, best time from the server or the phone", async ({
  page,
}) => {
  const asked = await menu(page);
  await page.evaluate(
    (code) => localStorage.setItem(`tabletop-racers:best:${code}:laps:2`, "600"),
    LONG,
  );
  await open(page);
  await expect(rows(page)).toHaveCount(3);
  await expect(rows(page).nth(0)).toContainText("Zany Taco");
  await expect(rows(page).nth(0)).toContainText("Short loop");
  await expect(rows(page).nth(0)).toContainText("3 laps");
  await expect(rows(page).nth(0)).toContainText("9 tries");
  await expect(rows(page).nth(0)).toContainText("Best time");
  await expect(rows(page).nth(1)).toContainText("Tabletop Racers");
  await expect(rows(page).nth(1)).toContainText("1 lap ·");
  await expect(rows(page).nth(1)).toContainText("No best yet");
  await expect(rows(page).nth(2)).toContainText("former racer");
  await expect(rows(page).nth(2)).toContainText("Best time");
  expect(asked[0].query).toBe("mode=laps&page=1");
  expect(asked[0].headers["x-player-id"]).toBeTruthy();
  expect(asked[0].headers.authorization).toMatch(/^Bearer /);
});

test("author box: offers matches, and choosing one loads page 1 for that author", async ({
  page,
}) => {
  const asked = await menu(page, { authors: ["Goofy Yeti", "Zany Taco"] });
  await open(page);
  await expect(rows(page)).toHaveCount(3);
  await page.locator("#find-author").fill("ta");
  const offered = page.locator("#find-suggestions button");
  await expect(offered).toHaveText(["Zany Taco"]);
  await tapId(page, "#find-suggestions button");
  await expect(page.locator("#find-author")).toHaveValue("Zany Taco");
  await expect(offered).toHaveCount(0);
  await expect.poll(() => asked.at(-1).query).toBe("mode=laps&author=Zany+Taco&page=1");
  await page.locator("#find-author").fill("");
  await expect.poll(() => asked.at(-1).query).toBe("mode=laps&page=1");
});

test("More adds the next page without repeats, and a filter change starts again", async ({
  page,
}) => {
  const asked = await menu(page, {
    list: (query) =>
      query.get("page") === "2"
        ? { tracks: [three[0], row({ laps: 5, tries: 1 })], more: false }
        : { tracks: three, more: true },
  });
  await open(page);
  await expect(rows(page)).toHaveCount(3);
  await tapId(page, "#find-more");
  await expect(rows(page)).toHaveCount(4);
  await expect(page.locator("#find-more")).toBeHidden();
  await page.locator("#find-laps").fill("2");
  await expect.poll(() => asked.at(-1).query).toBe("laps=2&mode=laps&page=1");
  await expect(rows(page)).toHaveCount(3);
});

test("a row races its track under its code, and Menu comes back to the list", async ({ page }) => {
  await menu(page);
  await open(page);
  // A real tap: a row takes a click, so the list can scroll under a finger.
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#find-rows li:nth-child(2) button").tap();
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const setup = await page.evaluate(() => window.__game.setup());
  expect(setup).toMatchObject({ code: LONG, laps: 1, mode: "laps", name: "Long loop" });
  expect(setup.best).toContain(LONG);
  expect(setup.ghost).toContain(LONG);
  await tapId(page, "#pause");
  await tapId(page, "#paused [data-to-menu]");
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#find")).toBeVisible();
  await expect(rows(page)).toHaveCount(3);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
});

test("server off: Not available right now, and the menu still races", async ({ page }) => {
  await menu(page, { list: () => null });
  await open(page);
  await expect(page.locator("#find-line")).toHaveText("Not available right now");
  await tapId(page, "#find-back");
  await tapId(page, "#go");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("a server without the list: Not available, and still logged in", async ({ page }) => {
  await menu(page, { list: () => ({ status: 404, body: { error: "not found" } }) });
  await open(page);
  await expect(page.locator("#find-line")).toHaveText("Not available right now");
  expect(await page.evaluate(() => window.__game.account().token)).toBeTruthy();
});

test("a refused token logs the phone out and shows the menu, greyed", async ({ page }) => {
  await menu(page, { list: () => ({ status: 401, body: { error: "unauthorised" } }) });
  await tapId(page, "#find-track");
  await expect(page.locator("#menu")).toBeVisible();
  await expect(button(page)).toHaveAttribute("aria-disabled", "true");
  expect(await page.evaluate(() => window.__game.account().token)).toBeNull();
});

test("nothing found", async ({ page }) => {
  await menu(page, { list: () => ({ tracks: [] }) });
  await open(page);
  await expect(page.locator("#find-line")).toHaveText("No tracks found");
});

// The fullest row: Share and Publish beside the other three and Race.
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
