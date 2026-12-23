// Publishing a track the player saved (spec 09-06 part b) against the real server, its database in
// memory: the question after the first best time, the Leaderboard's Publish button, and Sync off.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { writeCode } from "../src/game/code.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { hold, loops, pick, pickLaps, race, syncOn, tap, tapId, ready } from "./helpers.js";

const API = "http://127.0.0.1:4174";
// The server keeps what is published for the whole run: each test that publishes has a layout of its own.
const [OWN, SECOND, THIRD, FOURTH, FIFTH, LINKED] = loops(6);
// Past the layouts of published-names.spec.js, which shares the server.
const CUT = loops(21)[20];

/** Open the game on the test server with one saved track; a published name is held by one track, so
 * each test that publishes has its own. @param {import("@playwright/test").Page} page @param {typeof OWN} track */
async function open(page, track, name = "Sticky Toast") {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  await page.evaluate(([track, name]) => {
    localStorage.setItem(
      "tabletop-racers:track:kitchen",
      JSON.stringify({
        version: 1,
        name,
        mode: "laps",
        cols: track.cols,
        rows: track.rows,
        tiles: track.tiles,
      }),
    );
  }, /** @type {const} */ ([track, name]));
  await page.reload();
  await ready(page);
}

/** Drive the race on screen to its finish panel. @param {import("@playwright/test").Page} page */
async function drive(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

/** Open the Race screen's board, as a player would a moment later. @param {import("@playwright/test").Page} page */
async function board(page) {
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "Leaderboard");
  await expect(page.locator("#board")).toBeVisible();
}

const question = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#confirm-text");

test("the first best time on a saved track asks once, and Not now leaves the board's Publish", async ({
  page,
}) => {
  await open(page, OWN);
  await syncOn(page);
  await race(page, "Sticky Toast", 1);
  await drive(page);
  await expect(question(page)).toHaveText(
    "Publish this track? Anyone can then race it on its leaderboard",
  );
  await tapId(page, "#confirm-cancel");
  await expect(question(page)).toBeHidden();
  // Not asked again for this track.
  await tap(page, "Race again");
  await drive(page);
  await page.waitForTimeout(500);
  await expect(question(page)).toBeHidden();
  await tap(page, "Menu");
  await board(page);
  await expect(page.locator("#board-publish")).toBeVisible();
});

test("the question's Publish puts the track on the server and says so", async ({ page }) => {
  await open(page, SECOND, "Soggy Toast");
  await syncOn(page);
  /** @type {number[]} */
  const answers = [];
  page.on("response", (r) => {
    if (r.request().method() === "PUT" && r.url().includes("/tracks/")) answers.push(r.status());
  });
  await race(page, "Soggy Toast", 1);
  await drive(page);
  await tapId(page, "#confirm-ok");
  await expect(question(page)).toHaveText("Published: anyone can now race it");
  expect(answers).toEqual([201]);
  await tapId(page, "#confirm-ok");
  await tap(page, "Menu");
  await board(page);
  await expect(page.locator("#board-by")).toBeVisible();
  await expect(page.locator("#board-publish")).toBeHidden();
});

test("the board's Publish publishes, and a second phone is not asked again", async ({ page }) => {
  test.setTimeout(60_000);
  await open(page, THIRD, "Crispy Toast");
  await syncOn(page);
  await race(page, "Crispy Toast", 1);
  await drive(page);
  await tapId(page, "#confirm-cancel");
  await tap(page, "Menu");
  await board(page);
  await tapId(page, "#board-publish");
  await expect(page.locator("#board-line")).toHaveText("Published: anyone can now race it");
  await expect(page.locator("#board-publish")).toBeHidden();

  // Another phone, another player, the same layout: the board it sees says it is published, under
  // the published name, so nothing is asked or offered and the first publisher stays the author.
  await page.evaluate(() => localStorage.clear());
  await open(page, THIRD, "Soggy Waffle");
  await syncOn(page, "512093");
  await race(page, "Soggy Waffle", 1);
  await drive(page);
  await expect(page.locator("#finish-board")).toBeVisible();
  await page.waitForTimeout(500);
  await expect(question(page)).toBeHidden();
  await tap(page, "Menu");
  await board(page);
  await expect(page.locator("#board-track")).toHaveText("Crispy Toast · 1 lap");
  await expect(page.locator("#board-publish")).toBeHidden();
});

test("with Sync off the board offers no Publish", async ({ page }) => {
  await open(page, OWN);
  await race(page, "Sticky Toast", 1);
  await drive(page);
  // A guest is never asked.
  await expect(question(page)).toBeHidden();
  await tap(page, "Menu");
  await board(page);
  await expect(page.locator("#board-line")).not.toHaveText("Loading…");
  await expect(page.locator("#board-publish")).toBeHidden();
});

const TOUCH = { pointerType: "touch", isPrimary: true };

test("a friend opens the board of a published track, sees its author and races its ghost", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, FOURTH, "Crunchy Toast");
  await syncOn(page);
  await race(page, "Crunchy Toast", 1);
  await drive(page);
  await tapId(page, "#confirm-ok");
  await expect(question(page)).toHaveText("Published: anyone can now race it");
  const author = (await page.evaluate(() => window.__game.account())).name;
  await tapId(page, "#confirm-ok");

  // The friend's phone: the same layout, never raced, Sync on.
  await page.evaluate(() => localStorage.clear());
  await open(page, FOURTH, "Crunchy Toast");
  await syncOn(page, "512093");
  await pick(page, "Crunchy Toast");
  await pickLaps(page, 1);
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-track")).toHaveText("Crunchy Toast · 1 lap");
  await expect(page.locator("#board-by")).toHaveText(`by ${author}`);
  await expect(page.locator("#board-rows li")).toHaveCount(1);
  await expect(page.locator("#board-rows li")).toContainText(author);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-rows li button").first().dispatchEvent("click");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(await page.evaluate(() => window.__game.boardGhost())).not.toBeNull();
});

test("an unpublished track says so on its board, and Publish there publishes it", async ({
  page,
}) => {
  test.setTimeout(60_000);
  await open(page, FIFTH, "Buttery Toast");
  await syncOn(page);
  await race(page, "Buttery Toast", 1);
  await drive(page);
  await tapId(page, "#confirm-cancel");
  await tap(page, "Menu");
  await pickLaps(page, 1);
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-line")).toHaveText("Not published yet");
  await expect(page.locator("#board-rows li")).toHaveCount(0);
  const name = (await page.evaluate(() => window.__game.account())).name;
  await page.waitForFunction(() => !window.__game.guarded());
  await page.locator("#board-publish").dispatchEvent("pointerdown", TOUCH);
  await expect(page.locator("#board-by")).toHaveText(`by ${name}`);
  await expect(page.locator("#board-rows li.mine")).toContainText(name);
  await expect(page.locator("#board-publish")).toBeHidden();
  await tap(page, "Back");
  await expect(page.locator("#publish")).toBeHidden();
});

test("a built-in track's board is by Tabletop Racers", async ({ page }) => {
  await open(page, OWN);
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-by")).toHaveText("by Tabletop Racers");
});

test("a track opened from a link is never offered for publishing", async ({ page }) => {
  test.setTimeout(60_000);
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}#t=${writeCode(LINKED, "laps")}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await syncOn(page);
  const shared = String(await page.locator("#name-value").textContent());
  expect(shared).toMatch(/^\w+( \w+){1,3}$/);
  await race(page, shared, 1);
  await drive(page);
  // A best time on a track of the player's own would ask; this one came from a link.
  await page.waitForTimeout(500);
  await expect(question(page)).toBeHidden();
  await tap(page, "Menu");
  await expect(page.locator("#publish")).toBeHidden();
  await pickLaps(page, 1);
  await tap(page, "Leaderboard");
  await expect(page.locator("#board-line")).toHaveText("Not published yet");
  await expect(page.locator("#board-publish")).toBeHidden();
});

test("publishing a track with a removed waypoint sends its layers", async ({ page }) => {
  const checked = checkTrack(CUT, "laps");
  if (!checked.ok) throw new Error("not a track");
  const at = checked.path.findIndex((t, i) => i > 0 && t.type !== "startFinish");
  const track = {
    ...CUT,
    tiles: CUT.tiles.map((t) => (t === checked.path[at] ? { ...t, skip: true } : t)),
  };
  await open(page, track, "Wobbly Waffle");
  await syncOn(page);
  await race(page, "Wobbly Waffle", 1);
  await drive(page);
  const sent = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().startsWith(`${API}/api/v1/tracks/`),
  );
  await tapId(page, "#confirm-ok");
  expect((await sent).postDataJSON().layers).toBe(writeLayers(track, "laps"));
});
