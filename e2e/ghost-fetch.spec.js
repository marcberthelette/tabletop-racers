// With Sync on the phone is a cache of the server's ghosts (spec 18-02). The server is played by
// the test here; spec 18-01's own tests hold the real one.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { writeGhost, writeSamples } from "../src/game/ghost.js";
import { RULES_VERSION } from "../src/game/rules.js";
import { SHORT_LOOP } from "../src/game/tracks.js";
import { hold, loops, pick, pickLaps, race, tap } from "./helpers.js";

const API = "http://127.0.0.1:4174";
const CODE = writeCode(SHORT_LOOP, "laps");
const GHOST = `tabletop-racers:ghost:${CODE}:laps:1`;
const SHORT_PRINT = "/ghosts/";
const MESSAGE = "Downloading latest ghost...";
const SYNCED = { token: "t".repeat(43), choice: "sync" };

/** A ghost that sits still for `time` steps, starting on the table's middle. @param {number} time */
const samples = (time) =>
  Int16Array.from({ length: (Math.floor(time / 2) + 1) * 4 }, (_, i) => (i % 4 < 2 ? 300 : 0));
/** The server's answer for a ghost of `time` steps. @param {number} time */
const found = (time) => ({
  status: 200,
  body: { time, ghost: writeSamples(samples(time)), at: null },
});

/**
 * Open the game with a logged-in phone, the server played by `answer`, and record the ghost calls.
 * @param {import("@playwright/test").Page} page
 * @param {{
 *   answer?: () => { status: number, body?: unknown, wait?: number },
 *   account?: Record<string, unknown>,
 *   stored?: Record<string, string>,
 * }} [how]
 */
async function openWith(
  page,
  { answer = () => ({ status: 204 }), account = SYNCED, stored = {} } = {},
) {
  /** @type {URL[]} */
  const calls = [];
  await page.route(`${API}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (url.pathname.endsWith("/version")) {
      return route.fulfill({ headers: cors, json: { rules: RULES_VERSION } });
    }
    if (!url.pathname.includes(SHORT_PRINT)) return route.fulfill({ status: 503, headers: cors });
    calls.push(url);
    const { status, body, wait = 0 } = answer();
    if (wait) await new Promise((done) => setTimeout(done, wait));
    return body
      ? route.fulfill({ status, headers: cors, json: body })
      : route.fulfill({ status, headers: cors });
  });
  await hold(page, "landscape");
  await page.addInitScript(
    ([account, stored]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(
        "tabletop-racers:account",
        JSON.stringify({ v: 1, id: crypto.randomUUID(), ...account }),
      );
      for (const [key, value] of Object.entries(stored)) localStorage.setItem(key, value);
    },
    [account, stored],
  );
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  return calls;
}

const held = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.time ?? null, GHOST);
/** Choose Short loop at 1 lap, the choice the tests look at. */
const choose = async (page, laps = 1) => {
  await pick(page, "Short loop");
  await pickLaps(page, laps);
};
/** How many calls were for one lap. @param {URL[]} calls */
const oneLap = (calls) => calls.filter((u) => u.pathname.endsWith("/1"));
const old = { [GHOST]: writeGhost({ time: 900, samples: samples(900) }, 1) };

test("a missing ghost is downloaded, and the next race shows it", async ({ page }) => {
  const calls = await openWith(page, { answer: () => found(600) });
  await choose(page);
  await expect.poll(() => held(page)).toBe(600);
  expect(oneLap(calls)[0].search).toBe("");
  await race(page, "Short loop", 1);
  await expect.poll(() => page.evaluate(() => window.__game.ghost())).not.toBeNull();
});

test("a slower ghost on the phone is replaced by the server's", async ({ page }) => {
  const calls = await openWith(page, { answer: () => found(600), stored: old });
  await choose(page);
  await expect.poll(() => held(page)).toBe(600);
  expect(oneLap(calls)[0].search).toBe("?have=900");
});

test("up to date: the ghost is kept and no message shows", async ({ page }) => {
  const calls = await openWith(page, { stored: old });
  await choose(page);
  await expect.poll(() => oneLap(calls).length).toBe(1);
  await page.waitForTimeout(700);
  expect(await held(page)).toBe(900);
  await expect(page.locator("#menu-message")).toHaveText("");
});

test("a slow download says so, and the race does not wait for it", async ({ page }) => {
  const calls = await openWith(page, { answer: () => ({ ...found(600), wait: 4000 }) });
  await choose(page);
  await expect(page.locator("#menu-message")).toHaveText(MESSAGE);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await expect(page.locator("#ghost-note")).toBeVisible();
  await expect.poll(() => held(page), { timeout: 10_000 }).toBe(600);
  await expect(page.locator("#ghost-note")).toBeHidden();
  expect(oneLap(calls).length).toBe(1);
});

test("every time a track is chosen it is checked again", async ({ page }) => {
  const calls = await openWith(page);
  await choose(page);
  await expect.poll(() => oneLap(calls).length).toBe(1);
  await choose(page, 2);
  await expect.poll(() => calls.filter((u) => u.pathname.endsWith("/2")).length).toBe(1);
  await choose(page);
  await expect.poll(() => oneLap(calls).length).toBe(2);
});

test("a refused login logs the phone out", async ({ page }) => {
  await openWith(page, { answer: () => ({ status: 401, body: { error: "unauthorised" } }) });
  await choose(page);
  await expect.poll(() => page.evaluate(() => window.__game.account().token)).toBeNull();
});

for (const [name, how] of /** @type {const} */ ([
  ["a guest", { account: { token: null, choice: "pause" } }],
  ["Sync paused", { account: { ...SYNCED, choice: "pause" } }],
  ["Ghost off", { stored: { "tabletop-racers:settings": JSON.stringify({ v: 1, ghost: false }) } }],
])) {
  test(`${name}: nothing is asked`, async ({ page }) => {
    const calls = await openWith(page, how);
    await choose(page);
    await page.waitForTimeout(1800);
    expect(calls).toEqual([]);
  });
}

test("a server that fails changes nothing", async ({ page }) => {
  const calls = await openWith(page, { answer: () => ({ status: 503 }), stored: old });
  await choose(page);
  await expect.poll(() => oneLap(calls).length).toBe(1);
  await race(page, "Short loop", 1);
  expect(await held(page)).toBe(900);
  await expect(page.locator("#menu-message")).toHaveText("");
});

test("it fits: 3 MB of ghosts, and 50 tracks still save", async ({ page }) => {
  await openWith(page, { account: { token: null, choice: "pause" } });
  const tracks = loops(50).map((t) => writeCode(t, "laps"));
  const saved = await page.evaluate(async (codes) => {
    const { createGhosts, createTracks, GHOST_LIMIT } = await import("./src/storage.js");
    const { readCode } = await import("./src/game/code.js");
    const ghosts = createGhosts(() => localStorage);
    const run = new Int16Array(30_000).fill(7);
    for (let i = 0; i < 40; i++) ghosts.finish(`tabletop-racers:ghost:t${i}:laps:1`, 14_998, run);
    const used = Object.keys(localStorage)
      .filter((k) => k.includes(":ghost:"))
      .reduce((n, k) => n + (localStorage.getItem(k)?.length ?? 0), 0);
    const mine = createTracks(() => localStorage);
    let n = 0;
    for (const code of codes) {
      const read = /** @type {any} */ (readCode(code));
      if (mine.save({ name: mine.freeName(Math.random), mode: "laps", track: read.track }).ok) n++;
    }
    return { n, used, limit: GHOST_LIMIT };
  }, tracks);
  expect(saved.used).toBeGreaterThan(saved.limit * 0.9);
  expect(saved.used).toBeLessThanOrEqual(saved.limit);
  expect(saved.n).toBe(50);
});
