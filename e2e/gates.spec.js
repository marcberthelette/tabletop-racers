// A track's gates on the phone (spec 36-04): saved, shared by link and raced, with its best times
// kept true to them.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { withGates } from "../src/game/gates.js";
import { writeGhost } from "../src/game/ghost.js";
import { writeLayers } from "../src/game/layers.js";
import { RULES_VERSION } from "../src/game/rules.js";
import { checkTrack } from "../src/game/track.js";
import { autopilot } from "../tests/autopilot.js";
import { KITCHEN, hold, race, ready, tapId, toRace } from "./helpers.js";

const API = "http://127.0.0.1:4174";
const CODE = String(writeCode(KITCHEN, "laps"));
const checked = checkTrack(KITCHEN, "laps");
if (!checked.ok) throw new Error("not a track");
/** KITCHEN with two gates of its own. */
const PLACES = [8, 14];
const CUT = withGates(KITCHEN, checked, PLACES);
const LAYERS = String(writeLayers(CUT, "laps"));
const LINK = `#t=${CODE}.${LAYERS}`;
const BEST = `tabletop-racers:best:${CODE}:laps:1`;
const GHOST = `tabletop-racers:ghost:${CODE}:laps:1`;
/** Times set on the layout with the default gates. */
const TIMES = {
  [BEST]: "900",
  [GHOST]: writeGhost({ time: 900, samples: new Int16Array(451 * 4) }, 1),
};

/**
 * Open the game, at a link or not, with the given things stored the first time, and count the
 * calls for the player's own ghost.
 * @param {import("@playwright/test").Page} page
 * @param {{ hash?: string, stored?: Record<string, string> }} [how]
 */
async function openWith(page, { hash = "", stored = {} } = {}) {
  /** @type {string[]} */
  const fetched = [];
  await page.route(`${API}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
    };
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (path.endsWith("/version")) {
      return route.fulfill({ headers, json: { rules: RULES_VERSION } });
    }
    if (path.includes("/ghosts/")) fetched.push(path);
    return route.fulfill({ status: path.includes("/ghosts/") ? 204 : 503, headers });
  });
  await hold(page, "landscape");
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem(
      "tabletop-racers:account",
      JSON.stringify({ v: 1, id: crypto.randomUUID(), token: "t".repeat(43), choice: "sync" }),
    );
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, stored);
  await page.goto(`/?test&api=${API}${hash}`);
  await ready(page);
  return fetched;
}

const item = (/** @type {import("@playwright/test").Page} */ page, /** @type {string} */ key) =>
  page.evaluate((k) => localStorage.getItem(k), key);
/** The saved track's entry and name. @param {import("@playwright/test").Page} page */
const saved = (page) =>
  page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("tabletop-racers:track:")) {
        return JSON.parse(localStorage.getItem(key) ?? "{}");
      }
    }
    return null;
  });
const question = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#confirm-text");

test("a link with its own gates adds it so, and a race has them after a reload too", async ({
  page,
}) => {
  await openWith(page, { hash: LINK });
  await expect(question(page)).toHaveText(/^Add [^?]+\?$/);
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  expect((await saved(page)).layers).toBe(LAYERS);

  await page.reload();
  await ready(page);
  const { name } = await saved(page);
  await race(page, name, 1);
  const gates = await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    return r.course.gates;
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  await expect(page.locator("#finish-time")).toHaveText(/\d/);
  expect(gates).toEqual(PLACES);
  expect(JSON.parse(String(await item(page, `tabletop-racers:layers:${CODE}`))).layers).toBe(
    LAYERS,
  );
});

test("a link that would clear best times says so, and Cancel keeps them", async ({ page }) => {
  await openWith(page, { hash: LINK, stored: TIMES });
  await expect(question(page)).toHaveText(
    /^Add [^?]+\? Your best times for this track will be cleared$/,
  );
  await tapId(page, "#confirm-cancel");
  expect(await item(page, BEST)).toBe("900");
  expect(await item(page, GHOST)).not.toBeNull();
  expect(await saved(page)).toBeNull();
});

test("cleared times stay gone: no own ghost is fetched, also once deleted and added again", async ({
  page,
}) => {
  const fetched = await openWith(page, { hash: LINK, stored: TIMES });
  await expect(question(page)).toContainText("will be cleared");
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  expect(await item(page, BEST)).toBeNull();
  expect(await item(page, GHOST)).toBeNull();
  // The card already warned: no second one.
  await expect(question(page)).toBeHidden();
  expect(fetched).toEqual([]);

  // Deleted and added again.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("tabletop-racers:track:")) localStorage.removeItem(key);
    }
  });
  await page.goto(`/?test&api=${API}${LINK}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  await toRace(page);
  await page.waitForTimeout(500);
  expect(fetched).toEqual([]);
});

test("a race whose gates changed while it ran keeps no time", async ({ page }) => {
  await openWith(page, { hash: LINK });
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  const { name } = await saved(page);
  await race(page, name, 1);
  // Changed elsewhere meanwhile: the default gates again.
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("tabletop-racers:track:")) continue;
      const entry = JSON.parse(localStorage.getItem(key) ?? "{}");
      delete entry.layers;
      localStorage.setItem(key, JSON.stringify(entry));
    }
  });
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  expect(await item(page, BEST)).toBeNull();
  expect(await item(page, GHOST)).toBeNull();
});
