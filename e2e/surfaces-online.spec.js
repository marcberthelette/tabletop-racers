// Publishing and racing surfaced tracks online (spec 27-09), against the real server.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { writeCode } from "../src/game/code.js";
import { trackId } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { hold, loops, race, ready, syncOn, tap, tapId } from "./helpers.js";

const API = "http://127.0.0.1:4174";
// A layout no other test publishes: the server keeps what is published for the whole run.
const PLAIN = loops(31)[30];
const checked = checkTrack(PLAIN, "laps");
if (!checked.ok) throw new Error("not a track");
const spot = checked.path[3];
/** PLAIN on an open table, with honey on its road. */
const HONEY = {
  ...PLAIN,
  open: true,
  spots: [{ type: "honey-s", x: spot.x + 0.5, y: spot.y + 0.5 }],
};
const NAME = "Gooey Muffin";

/** The game on the test server, with the open honey track saved as the builder would. */
async function open(page) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  await page.evaluate(
    ([name, track]) =>
      localStorage.setItem(
        "tabletop-racers:track:honey",
        JSON.stringify({ version: 6, name, mode: "laps", ...track }),
      ),
    /** @type {const} */ ([NAME, HONEY]),
  );
  await page.reload();
  await ready(page);
}

async function drive(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

test("an open track with spots is published with its own board, and raced open elsewhere (spec 30-08)", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await open(page);
  await syncOn(page);
  await race(page, NAME, 1);
  expect(await page.evaluate(() => window.__game.scene().spills)).toEqual(["honey"]);
  await drive(page);
  const sent = page.waitForRequest(
    (r) => r.method() === "PUT" && r.url().startsWith(`${API}/api/v1/tracks/`),
  );
  await tapId(page, "#confirm-ok");
  const body = (await sent).postDataJSON();
  expect(`${body.code}.${body.surfaces}`).toBe(trackId(HONEY, "laps"));
  expect(body.layers).toBe("");
  await expect(page.locator("#confirm-text")).toHaveText("Published: anyone can now race it");
  await tapId(page, "#confirm-ok");
  await tap(page, "Menu");

  // Another phone and player: the track is in Online, and comes with its honey.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await ready(page);
  await syncOn(page, "512093");
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="online"]');
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  // Other tests publish too, so it may be some pages down the list.
  await expect(async () => {
    const more = page.locator("#picker-more");
    if ((await card.count()) === 0 && (await more.isVisible()))
      await more.dispatchEvent("pointerdown");
    await expect(card).toHaveCount(1, { timeout: 500 });
  }).toPass({ timeout: 30_000 });
  await expect(card.locator(".item-honey")).toHaveCount(1);
  await page.waitForFunction(() => !window.__game.guarded());
  await card.tap();
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const raced = await page.evaluate(() => window.__game.scene());
  expect(raced.spills).toEqual(["honey"]);
  expect(raced.road).toBe(false);
});

test("its plain layout is not published by it", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  const answer = await page.evaluate(
    async ([api, code]) => {
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
      const print = btoa(String.fromCharCode(...new Uint8Array(bytes)))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace("=", "");
      return (await fetch(`${api}/api/v1/boards/${print}/1`)).status;
    },
    [API, String(trackId(PLAIN, "laps"))],
  );
  expect(answer).toBe(404);
});

test("a row whose surfaces do not read says to update, and cannot be picked", async ({ page }) => {
  const code = String(writeCode(PLAIN, "laps"));
  const row = {
    code,
    surfaces: "S1__",
    mode: "laps",
    laps: 3,
    author: "Zany Taco",
    builtIn: false,
    tries: 1,
    mine: false,
    name: NAME,
    layers: "",
  };
  await page.route(/\/api\/v1\/tracks(\?.*)?$/, (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { tracks: [row], page: 1, more: false },
    }),
  );
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  await syncOn(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="online"]');
  const card = page.locator("#picker-cards button").filter({ hasText: NAME });
  await expect(card).toContainText("Update the game to race this");
  await expect(card).toBeDisabled();
});
