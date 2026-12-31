// The Leaderboard screen (spec 19-08), with the server's calls mocked.
import { expect, test } from "@playwright/test";
import { writeSamples } from "../src/game/ghost.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { drivenSamples } from "./ghost-run.js";
import { SIZES } from "./layout.js";
import { hold, race, tap, tapId, ready } from "./helpers.js";
import { API } from "./lobby-helpers.js";

const row = (rank) => ({
  rank,
  name: `Racer ${rank}`,
  time: 600 + rank,
  tries: rank,
  ghost: `g${rank}`,
});
/** A 3-lap ghost of 600 steps, through every gate, packed as the server answers one. */
const GHOST = { time: 600, ghost: writeSamples(drivenSamples(SHORT_LOOP, 3, 600)), at: null };

const answer = (route, body) =>
  route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    contentType: "application/json",
    body: JSON.stringify(body),
  });

/** The game with a full board; `ghosts(route)` answers a ghost's download. */
async function open(page, ghosts = (route) => answer(route, GHOST)) {
  await page.route(/\/api\/v1\/boards\//, (route) =>
    answer(route, {
      top: Array.from({ length: 10 }, (_, i) => row(i + 1)),
      you: row(14),
      builtIn: true,
    }),
  );
  await page.route(/\/api\/v1\/ghosts\//, ghosts);
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
}
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());
const screen = (page) => page.evaluate(() => window.__game.screen());
const rows = (page) => page.locator("#board-rows li");
const button = (page, rank) => page.locator(`#board-rows button[data-entry="g${rank}"]`);
const tapRow = async (page, rank) => {
  await settle(page);
  await button(page, rank).dispatchEvent("click");
};
const openBoard = async (page) => {
  await settle(page);
  await tap(page, "Leaderboard");
  await expect(rows(page)).toHaveCount(11);
};
/** A ghost download that answers only when `send` is called. */
function held() {
  let send;
  const gate = new Promise((resolve) => (send = resolve));
  const asked = [];
  return {
    asked,
    send: () => send(),
    route: async (route) => {
      asked.push(route.request().url());
      await gate;
      await answer(route, GHOST);
    },
  };
}

test("full screen: the track's name, laps and drawing, and every row with its button", async ({
  page,
}) => {
  await open(page);
  await openBoard(page);
  await expect(page.locator("#board-track")).toHaveText("Short loop · 3 laps");
  await expect(page.locator("#board-drawing > svg")).toBeVisible();
  await expect(page.locator("#board-by")).toHaveText("by Tabletop Racers");
  for (const part of ["1", "Racer 1", "0:10.01", "1 try"]) {
    await expect(rows(page).first()).toContainText(part);
  }
  await expect(page.locator("#board-rows button")).toHaveText(Array(11).fill("Race ghost"));
  await expect(rows(page).last()).toContainText("Racer 14");
  await expect(page.locator("#board-line")).toHaveText("");
});

test("Back while loading: no race starts, and the ghost is dropped", async ({ page }) => {
  const ghost = held();
  await open(page, ghost.route);
  await openBoard(page);
  await tapRow(page, 1);
  await expect(page.locator("#board-line")).toHaveText("Loading the ghost…");
  // A second tap while one loads asks for nothing.
  await tapRow(page, 2);
  await tap(page, "Back");
  const done = page.waitForResponse(/\/ghosts\//);
  ghost.send();
  await done;
  await page.waitForTimeout(300);
  expect(await screen(page)).toBe("menu");
  expect(await page.evaluate(() => window.__game.boardGhost())).toBeNull();
  expect(ghost.asked).toHaveLength(1);
});

test("One tap: Race ghost starts the race with that ghost", async ({ page }) => {
  await open(page);
  await openBoard(page);
  await tapRow(page, 2);
  await expect.poll(() => screen(page)).toBe("race");
  expect(await page.evaluate(() => window.__game.boardGhost())).toMatchObject({ name: "Racer 2" });
  await expect(page.locator("#board")).toBeHidden();
});

test("a failed download says so and the buttons work again", async ({ page }) => {
  let fail = true;
  await open(page, (route) => (fail ? route.abort() : answer(route, GHOST)));
  await openBoard(page);
  await tapRow(page, 1);
  await expect(page.locator("#board-line")).toHaveText("Not available right now");
  fail = false;
  await tapRow(page, 1);
  await expect.poll(() => screen(page)).toBe("race");
});

test("From pause: Resume goes on with the same race, with that ghost", async ({ page }) => {
  await open(page);
  await settle(page);
  await race(page, "Short loop", 3);
  await page.evaluate(() => {
    while (window.__game.race().state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 30; i++) window.__game.step(null);
  });
  const before = await page.evaluate(() => window.__game.race().state.time);
  await tap(page, "Pause");
  await settle(page);
  await tapId(page, "#pause-board");
  await expect(page.locator("#board-rows button")).toHaveText(Array(11).fill("Resume"));
  await tapRow(page, 3);
  await expect(page.locator("#board")).toBeHidden();
  await expect(page.locator("#paused")).toBeHidden();
  expect(await page.evaluate(() => window.__game.race().state.time)).toBeGreaterThanOrEqual(before);
  expect(await page.evaluate(() => window.__game.boardGhost())).toMatchObject({ name: "Racer 3" });
});

test("Clear ghost is in the header only for a picked ghost's own track and laps", async ({
  page,
}) => {
  await open(page);
  await openBoard(page);
  await expect(page.locator("#board-clear")).toBeHidden();
  await tapRow(page, 1);
  await expect.poll(() => screen(page)).toBe("race");
  await tap(page, "Pause");
  await settle(page);
  await tapId(page, "#pause-board");
  await expect(page.locator(".full-head #board-clear")).toBeVisible();
  await settle(page);
  await tapId(page, "#board-clear");
  await expect(page.locator("#board-clear")).toBeHidden();
  await expect(page.locator("#board-line")).toHaveText("The ghost is cleared.");
  expect(await page.evaluate(() => window.__game.boardGhost())).toBeNull();
});

test("Fits: a full board on 568x320, and only the list scrolls", async ({ page }) => {
  await open(page);
  const [width, height] = SIZES[0];
  await page.setViewportSize({ width, height });
  await openBoard(page);
  const scrolled = await page.locator("#board").evaluate((board) =>
    [board, ...board.querySelectorAll("*")]
      .filter((el) => el.scrollHeight > el.clientHeight + 1)
      .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))
      .map((el) => el.id),
  );
  expect(scrolled).toEqual(["board-list"]);
});
