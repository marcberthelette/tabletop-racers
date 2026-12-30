// Car themes (spec 37-02): the car drawn from the theme the kept look names, its files fetched only
// when needed, and today's car when they cannot be.
import { expect, test } from "@playwright/test";
import { leaveAll, phone, ready as setReady, room, tapMultiplayer } from "./lobby-helpers.js";
import { drawnOf } from "../tests/car-look.js";
import { open, race, ready, skipCountdown, tapId } from "./helpers.js";

const SETTINGS = "tabletop-racers:settings";
const PIXEL = { primary: "violet", secondary: "yellow", pattern: "cross", style: "pixel" };
const PLAIN = { primary: "violet", secondary: "yellow", pattern: "cross" };
const scene = (page) => page.evaluate(() => window.__game.scene());

/** The car art the page has asked for, by theme folder. */
function asked(page) {
  const folders = new Set();
  page.on("request", (request) => {
    const found = /\/assets\/cars\/([^/]+)\//.exec(request.url());
    if (found) folders.add(found[1]);
  });
  return folders;
}

/** Keep a look on the phone, then load the game again, as a player's phone has it. */
async function openWith(page, look) {
  await open(page);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [SETTINGS, { v: 1, look }],
  );
  await page.reload();
  await ready(page);
}

test("themed race: the car is drawn from its theme's files, design and all", async ({ page }) => {
  await openWith(page, PIXEL);
  const folders = asked(page);
  await race(page);
  await skipCountdown(page);
  expect((await scene(page)).carArt).toEqual(drawnOf(PIXEL));
  expect(drawnOf(PIXEL).map((f) => f.file)).toContain("livery");
  await page.reload();
  await ready(page);
  expect([...folders].sort()).toEqual(["pixel", "toy"]);
});

test("computer cars and the own ghost wear the theme", async ({ page }) => {
  await openWith(page, PIXEL);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [SETTINGS, { v: 1, look: PIXEL, opponents: 3 }],
  );
  await page.reload();
  await ready(page);
  await race(page);
  await skipCountdown(page);
  const now = await scene(page);
  expect(now.opponentArt).toHaveLength(3);
  for (const art of now.opponentArt) {
    expect(art.map((f) => f.file)).toEqual(drawnOf(PIXEL).map((f) => f.file));
  }
  expect(now.ghostArt).toEqual(drawnOf(PIXEL));
});

test("only when needed: a Classic look asks for no themed file", async ({ page }) => {
  const folders = asked(page);
  await openWith(page, PLAIN);
  await race(page);
  await skipCountdown(page);
  expect([...folders]).toEqual(["toy"]);
});

test("failed load: the race has today's car in the same colours, and the choice stays", async ({
  page,
}) => {
  await page.route("**/assets/cars/pixel/**", (route) => route.abort());
  await openWith(page, PIXEL);
  await race(page);
  await skipCountdown(page);
  expect((await scene(page)).carArt).toEqual(drawnOf(PLAIN));
  const kept = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SETTINGS);
  expect(kept.look.style).toBe("pixel");
});

test("friend: a member's theme is what their car is drawn from, on every phone", async ({
  browser,
}, testInfo) => {
  const host = await phone(browser, testInfo);
  const guest = await phone(browser, testInfo);
  const candy = { ...PLAIN, primary: "green", style: "candy" };
  await guest.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [SETTINGS, { v: 1, look: candy }],
  );
  await guest.reload();
  await guest.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await tapMultiplayer(host);
  await tapId(host, "#lobby-create");
  await expect(room(host)).toBeVisible();
  const code = (await host.locator("#lobby-code-big").textContent()).trim();
  await tapMultiplayer(guest);
  await tapId(guest, "#lobby-join");
  await guest.locator("#lobby-code").fill(code);
  await tapId(guest, "#lobby-join-go");
  await expect(room(guest)).toBeVisible();
  await setReady(guest);
  await expect(host.locator("#lobby-start")).toBeEnabled();
  await tapId(host, "#lobby-start");
  await expect
    .poll(async () => (await scene(host)).remoteArt, { timeout: 15_000 })
    .toEqual([drawnOf(candy)]);
  expect((await scene(guest)).carArt).toEqual(drawnOf(candy));
  await leaveAll(browser);
});
