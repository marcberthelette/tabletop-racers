// The main menu (spec 19-03).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { LONG_LOOP, SHORT_LOOP } from "../tests/old-tracks.js";
import { hold, openBuilderMenu, pick, syncOn, tap, tapId, toHome, toRace } from "./helpers.js";
import { API } from "./lobby-helpers.js";

async function open(page, address = "/?test") {
  await hold(page, "landscape");
  await page.goto(address);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
const screen = (page) => page.evaluate(() => window.__game.screen());
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());
const name = (page) => page.locator("#name-value");
const tile = (page) => page.locator("#home-track");

test("Three sections: Race, Multiplayer and Track Builder, with Account and Settings and no Leaderboard", async ({
  page,
}) => {
  await open(page);
  expect(await screen(page)).toBe("home");
  for (const id of [
    "#home-race",
    "#multiplayer",
    "#track-editor",
    "#home-account",
    "#home-settings",
  ]) {
    await expect(page.locator(id)).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Leaderboard" })).toHaveCount(0);
  await expect(tile(page)).toHaveText("Short loop");
  const race = await page.locator("#home-race").boundingBox();
  const other = await page.locator("#multiplayer").boundingBox();
  expect(race.width * race.height).toBeGreaterThan(other.width * other.height);
});

test("Empty notices: the list takes no room", async ({ page }) => {
  await open(page);
  await expect(page.locator("#home-notices")).toBeAttached();
  expect(await page.locator("#home-notices").evaluate((el) => el.offsetHeight)).toBe(0);
});

test("Race: the last raced track is on the tile, and a tap shows it", async ({ page }) => {
  await open(page);
  await toRace(page);
  await pick(page, "Long loop");
  await settle(page);
  await tap(page, "Race");
  await expect.poll(() => screen(page)).toBe("race");
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await expect(tile(page)).toHaveText("Long loop");
  await toRace(page);
  await expect(name(page)).toHaveText("Long loop");
});

test("Picked, not raced: Back and then Race show the picked track", async ({ page }) => {
  await open(page);
  await toRace(page);
  await pick(page, "Long loop");
  await toHome(page);
  await expect(tile(page)).toHaveText("Long loop");
  await toRace(page);
  await expect(name(page)).toHaveText("Long loop");
});

test("Back: from each section's first screen, the main menu shows", async ({ page }) => {
  await open(page, `/?test&api=${API}`);
  await toRace(page);
  await toHome(page);
  await settle(page);
  await tapId(page, "#home-race");
  await settle(page);
  await page.keyboard.press("Escape");
  await expect.poll(() => screen(page)).toBe("home");

  await settle(page);
  await tapId(page, "#multiplayer");
  await expect(page.locator("#lobby-entry")).toBeVisible();
  await settle(page);
  await tapId(page, "#lobby-entry-back");
  await expect(page.locator("#home")).toBeVisible();

  await settle(page);
  await tapId(page, "#track-editor");
  await expect.poll(() => screen(page)).toBe("builder-menu");
  await settle(page);
  await tap(page, "Back");
  await expect.poll(() => screen(page)).toBe("home");
});

test("Enter opens the Race screen, and does not also start a race", async ({ page }) => {
  await open(page);
  await page.keyboard.down("Enter");
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect.poll(() => screen(page)).toBe("menu");
  await page.waitForTimeout(400);
  expect(await screen(page)).toBe("menu");
});

test("Shared link: once added, the Race screen shows that track", async ({ page }) => {
  await open(page);
  const code = writeCode(generateLap(1, SHORT_LOOP, { road: "skinny" }), "laps");
  await page.evaluate((hash) => (location.hash = hash), `t=${code}`);
  await expect(page.locator("#confirm-text")).toHaveText(/^Add .+\?$/);
  await tapId(page, "#confirm-ok");
  await expect.poll(() => screen(page)).toBe("menu");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  expect(await page.evaluate(() => window.__game.code())).toBe(code);
});

test("a link to a track the phone has opens the Race screen on it", async ({ page }) => {
  await open(page, `/?test#t=${writeCode(LONG_LOOP, "laps")}`);
  await expect.poll(() => screen(page)).toBe("menu");
  await expect(name(page)).toHaveText("Long loop");
  await expect(page.locator("#menu-message")).toContainText("You already have Long loop");
});

test("nothing is asked of the server from the main menu", async ({ page }) => {
  const asked = [];
  await page.route(/\/api\/v1\/(boards|players\/[^/]+\/ghosts)/, (route) => {
    asked.push(route.request().url());
    return route.abort();
  });
  await open(page, `/?test&api=${API}`);
  await syncOn(page);
  await toRace(page);
  await toHome(page);
  asked.length = 0;
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await page.waitForTimeout(1500);
  expect(asked).toEqual([]);
});

test("a lobby that connects after the player left is dropped", async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.WebSocket;
    // The socket's messages arrive late, so the player can leave first.
    window.WebSocket = class extends Real {
      addEventListener(type, handler) {
        super.addEventListener(
          type,
          type === "message" ? (e) => setTimeout(() => handler(e), 500) : handler,
        );
      }
    };
  });
  await open(page, `/?test&api=${API}`);
  await settle(page);
  await tapId(page, "#multiplayer");
  await tapId(page, "#home-race");
  await page.waitForTimeout(2500);
  expect(await screen(page)).toBe("menu");
  await expect(page.locator("#lobby")).toBeHidden();
});

test("the tiles say what they are, the Race tile its laps, and the header icons are drawn", async ({
  page,
}) => {
  await open(page);
  await toRace(page);
  await tapId(page, "#laps-less");
  await toHome(page);
  await expect(page.locator("#home-laps")).toHaveText("2 laps");
  for (const id of ["#multiplayer", "#track-editor"]) {
    await expect(page.locator(`${id} svg`)).toBeVisible();
    await expect(page.locator(`${id} .tile-line`)).not.toBeEmpty();
  }
  // No colour emoji among the header icons (#484).
  for (const id of ["#home-account", "#home-settings"]) {
    await expect(page.locator(`${id} svg`)).toBeVisible();
    await expect(page.locator(id)).toHaveText("");
  }
});

test("More: Close is outlined like the other Close buttons, and New track takes its own row", async ({
  page,
}) => {
  await open(page);
  await toHome(page);
  await openBuilderMenu(page);
  await tap(page, "More");
  const width = async (id) => (await page.locator(id).boundingBox()).width;
  expect(await width("#build-new")).toBe(await width("#more-switches"));
  await expect(page.locator("#more-close")).not.toHaveClass("main");
  await expect(page.locator("#more-close")).toHaveCSS("border-radius", "12px");
});
