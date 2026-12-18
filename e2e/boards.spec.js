// The leaderboard of a built-in track (spec 09-02) against the real server, its database in memory.
// Each test races Short loop with its own number of laps, so each has a board of its own: the top 10
// is cached for 10 seconds, and a board another test filled would hide this test's time.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { KITCHEN, hold, pick, race, release, slide, sure, tap, syncOn } from "./helpers.js";

const API = "http://127.0.0.1:4174";

/** Open the game talking to the test server. @param {import("@playwright/test").Page} page */
async function open(page) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}

/**
 * Drive the race on screen to its finish panel. The car waits a moment at the start, a different
 * one each time: the server refuses a ghost that is another player's copy, and the autopilot
 * always drives the same race.
 * @param {import("@playwright/test").Page} page
 */
async function drive(page) {
  await page.evaluate(
    ([source, wait]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      while (r.state.phase === "countdown") window.__game.step(null);
      for (let i = 0; i < wait; i++) window.__game.step(null);
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    },
    [autopilot.toString(), Math.floor(Math.random() * 40)],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

test("with Sync on the finish panel shows the board with the new time, and the board screen the same", async ({
  page,
}) => {
  await open(page);
  await syncOn(page);
  await race(page, "Short loop", 5);
  await drive(page);
  const { name } = await page.evaluate(() => window.__game.account());
  const panel = page.locator("#finish-board");
  await expect(panel).toBeVisible();
  await expect(panel.locator("li.mine")).toContainText(name);

  await tap(page, "Menu");
  await tap(page, "Leaderboard");
  await expect(page.locator("#board")).toBeVisible();
  await expect(page.locator("#board-title")).toHaveText("Leaderboard - Short loop - 5 laps");
  await expect(page.locator("#board-rows li.mine")).toContainText(name);
  await tap(page, "Back");
  await expect(page.locator("#board")).toBeHidden();
});

test("without Sync the board opens with no ID sent, and the player's row is found by name", async ({
  page,
}) => {
  await open(page);
  await syncOn(page);
  await race(page, "Short loop", 4);
  await drive(page);
  // Once the board shows, the time has reached the server.
  await expect(page.locator("#finish-board")).toBeVisible();
  await tap(page, "Menu");
  // Pause keeps the entry on the board.
  const { name } = await page.evaluate(() => window.__game.account());
  await tap(page, "Account");
  await release(page, "slide-sync", 1);
  await tap(page, "Back");

  /** @type {Record<string, string>[]} */
  const asked = [];
  page.on("request", (r) => {
    if (r.url().includes("/boards/")) asked.push(r.headers());
  });
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-rows li.mine")).toContainText(name);
  expect(asked.length).toBeGreaterThan(0);
  for (const headers of asked) expect(headers["x-player-id"]).toBeUndefined();
});

test("a board ghost races beside the player", async ({ page }) => {
  await open(page);
  await syncOn(page);
  await race(page, "Short loop", 2);
  await drive(page);
  await tap(page, "Menu");
  await tap(page, "Leaderboard");
  const touch = { pointerType: "touch", isPrimary: true };
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-rows li button").first().dispatchEvent("pointerdown", touch);
  await expect(page.locator("#board-race")).toBeEnabled();
  await page.locator("#board-race").dispatchEvent("pointerdown", touch);
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(await page.evaluate(() => window.__game.boardGhost())).not.toBeNull();
  await page.evaluate(() => {
    const r = window.__game.race();
    while (r.state.phase === "countdown")
      r.step({ left: false, right: false, gas: false, brake: false });
    for (let i = 0; i < 30; i++) window.__game.step(null);
  });
  await expect.poll(() => page.evaluate(() => window.__game.rival())).not.toBeNull();
  await expect.poll(() => page.evaluate(() => window.__game.scene().rivalVisible)).toBe(true);
});

test("server off: the board says Not available right now and the menu still works", async ({
  page,
}) => {
  await open(page);
  await page.route(`${API}/**`, (route) => route.abort());
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-line")).toHaveText("Not available right now");
  await tap(page, "Back");
  await expect(page.locator("#menu")).toBeVisible();
});

test("a custom track has no board", async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const tiles = JSON.parse(
      '[{"x":1,"y":1,"type":"startFinish","rotation":0},{"x":2,"y":1,"type":"straight","rotation":90}]',
    );
    localStorage.setItem(
      "tabletop-racers:track:cu",
      JSON.stringify({ version: 1, name: "Big Jam", mode: "laps", cols: 12, rows: 8, tiles }),
    );
  });
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await pick(page, "Big Jam");
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-line")).toContainText("Finish the track");
});

/**
 * Step the race on screen past the countdown and a little more, so it has reached Go.
 * @param {import("@playwright/test").Page} page
 */
const reachGo = (page) =>
  page.evaluate(() => {
    while (window.__game.race().state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 30; i++) window.__game.step(null);
  });

/**
 * Drive the race on screen to its finish after waiting a given number of steps at the start.
 * @param {import("@playwright/test").Page} page @param {number} wait
 */
async function driveAfter(page, wait) {
  await page.evaluate(
    ([source, steps]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      while (r.state.phase === "countdown") window.__game.step(null);
      for (let i = 0; i < steps; i++) window.__game.step(null);
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    },
    [autopilot.toString(), wait],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

test("Tries: a quit, a restart and a finish without a best add 3 tries, sent only at the finish", async ({
  page,
}) => {
  await open(page);
  await syncOn(page);
  await race(page, "Short loop", 1);
  await driveAfter(page, 20);
  await expect(page.locator("#finish-board li.mine")).toContainText("1 try");
  // The server counts no more races than there was time for: a real race takes 3 seconds at least.
  await page.waitForTimeout(7000);

  /** @type {string[]} */
  const sent = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/runs")) sent.push(r.postData() ?? "");
  });
  await tap(page, "Race again");
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await sure(page);
  await race(page, "Short loop", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Restart");
  await sure(page);
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(sent).toEqual([]);
  // Slower than the first time: no new best.
  await driveAfter(page, 150);
  await expect(page.locator("#finish-board li.mine")).toContainText("4 tries");
  expect(sent).toHaveLength(1);
  const body = JSON.parse(sent[0]);
  expect(body.runs).toEqual([]);
  expect(body.tries.reduce((n, t) => n + t.count, 0)).toBe(3);
});

test("Tries count on a player's own track too, sent by its fingerprint (spec 09-06)", async ({
  page,
}) => {
  await open(page);
  await page.evaluate((track) => {
    localStorage.setItem(
      "tabletop-racers:track:kitchen",
      JSON.stringify({
        version: 1,
        name: "Sticky Toast",
        mode: "laps",
        cols: track.cols,
        rows: track.rows,
        tiles: track.tiles,
      }),
    );
  }, KITCHEN);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await syncOn(page);
  /** @type {string[]} */
  const sent = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/runs")) sent.push(r.postData() ?? "");
  });
  await race(page, "Sticky Toast", 1);
  await reachGo(page);
  await tap(page, "Pause");
  await tap(page, "Restart");
  await sure(page);
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(sent).toEqual([]);
  await page.waitForTimeout(3500);
  await driveAfter(page, 20);
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  const body = JSON.parse(sent[0]);
  expect(body.tries.reduce((n, t) => n + t.count, 0)).toBe(2);
  expect(body.tries[0].track).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(body.runs).toHaveLength(1);
});

test("Out of step: a server on newer rules gets nothing, and the card says New version available", async ({
  page,
}) => {
  await page.route("**/version.json*", (route) =>
    route.fulfill({ json: { ref: "abcdef1", built: "2026-12-13T10:00Z" } }),
  );
  await page.route(`${API}/api/v1/version`, (route) => route.fulfill({ json: { rules: 99 } }));
  await open(page);
  await syncOn(page);
  /** @type {string[]} */
  const sent = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/runs")) sent.push(r.url());
  });
  await race(page, "Short loop", 1);
  await drive(page);
  await expect(page.locator("#finish-update")).toBeVisible();
  await expect(page.locator("#finish-update")).toContainText("New version available");
  await expect(page.locator("#finish-board")).toBeHidden();
  expect(sent).toEqual([]);
  expect(await page.evaluate(() => window.__game.account().owed)).toEqual({});
});

test("the board's title names the track and its laps", async ({ page }) => {
  await open(page);
  await page.route(`${API}/api/v1/boards/**`, (route) =>
    route.fulfill({ json: { top: [], you: null } }),
  );
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-title")).toHaveText("Leaderboard - Short loop - 3 laps");
  await tap(page, "Back");
  await pick(page, "Egg cup");
  await slide(page, "slide-laps", 1);
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-title")).toHaveText("Leaderboard - Egg cup - 1 lap");
});

test("a time with an unknown count shows a dash, a known one its tries", async ({ page }) => {
  await open(page);
  const row = (rank, tries) => ({
    rank,
    name: `Racer ${rank}`,
    time: 900 + rank,
    tries,
    ghost: `g${rank}`,
  });
  await page.route(`${API}/api/v1/boards/**`, (route) =>
    route.fulfill({ json: { top: [row(1, null), row(2, 1), row(3, 4)], you: null } }),
  );
  await tap(page, "Leaderboard");
  const tries = page.locator("#board-rows .tries");
  await expect(tries).toHaveText(["–", "1 try", "4 tries"]);
  await expect(page.locator("#board-rows li button").first()).toHaveAttribute(
    "aria-label",
    /tries unknown/,
  );
});

test("the player's own row is readable: dark text on a light gold, never gold on cream", async ({
  page,
}) => {
  await open(page);
  const { name } = await page.evaluate(() => window.__game.account());
  await page.route(`${API}/api/v1/boards/**`, (route) =>
    route.fulfill({
      json: {
        top: [
          { rank: 1, name: "Other Racer", time: 901, tries: 2, ghost: "g1" },
          { rank: 2, name, time: 902, tries: 3, ghost: "g2" },
        ],
        you: { rank: 2, name, time: 902, tries: 3, ghost: "g2" },
      },
    }),
  );
  await tap(page, "Leaderboard");
  const mine = page.locator("#board-rows li.mine > button");
  await expect(mine).toBeVisible();
  const colours = await mine.evaluate((el) => {
    const s = getComputedStyle(el);
    return { color: s.color, background: s.backgroundColor };
  });
  const [r, g, b] = colours.color.match(/\d+/g).map(Number);
  expect(r + g + b, "the text is dark").toBeLessThan(300);
  expect(colours.background).not.toBe("rgba(0, 0, 0, 0)");
});
