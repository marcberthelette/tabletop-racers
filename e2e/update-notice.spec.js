import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { open, pick, race, tap, newTrack, toHome } from "./helpers.js";

// Spec 08-02: a notice with an Update button when a newer version is live, and versioned files.

const NEWER = { ref: "abcdef1", built: "2026-12-13T10:00Z" };
const notice = (page, screen) => page.locator(`#${screen}-update`);

/** Answer the live check, and note each request made for it. Install before the page opens. */
async function live(page, body) {
  const seen = [];
  await page.route("**/version.json*", async (route) => {
    seen.push(route.request());
    if (body === "fail") await route.abort();
    else await route.fulfill({ json: body });
  });
  return seen;
}

/** Finish the race on screen at once with the test driver. */
async function finishRace(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

test("menu notice: a different live version shows New version available · Update", async ({
  page,
}) => {
  await live(page, NEWER);
  const problems = await open(page);
  await toHome(page);
  await expect(notice(page, "menu")).toBeVisible();
  await expect(notice(page, "menu")).toContainText("New version available");
  const box = await notice(page, "menu").getByRole("button", { name: "Update" }).boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(problems).toEqual([]);
});

test("finish notice: the line shows on the finish card of a menu race", async ({ page }) => {
  await live(page, NEWER);
  await open(page);
  await race(page, "Short loop", 1);
  await expect(notice(page, "finish")).toBeHidden();
  await finishRace(page);
  await expect(notice(page, "finish")).toBeVisible();
  await expect(notice(page, "finish")).toContainText("New version available");
});

test("same version: no notice on the menu or the finish card", async ({ page }) => {
  // Let the real file answer: the live version is the running one.
  const seen = [];
  await page.route("**/version.json*", async (route) => {
    seen.push(1);
    await route.continue();
  });
  await open(page);
  await expect.poll(() => seen.length).toBe(1);
  await expect(notice(page, "menu")).toBeHidden();
  await race(page, "Short loop", 1);
  await finishRace(page);
  await expect(notice(page, "finish")).toBeHidden();
});

for (const [name, body] of [
  ["fails", "fail"],
  ["is not a ref", { ref: "<b>x</b>", built: "x" }],
]) {
  test(`the check ${name}: no notice, and the menu works at once`, async ({ page }) => {
    await live(page, body);
    await open(page);
    await expect(notice(page, "menu")).toBeHidden();
    await race(page, "Short loop", 1);
  });
}

test("a slow check never blocks the menu, and an answer after 3 seconds shows nothing", async ({
  page,
}) => {
  await page.route("**/version.json*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3600));
    await route.fulfill({ json: NEWER }).catch(() => {});
  });
  await open(page);
  await pick(page, "Jam jar");
  await page.waitForTimeout(4200);
  await expect(notice(page, "menu")).toBeHidden();
});

test("not in a race, and an answer that comes during one shows nothing there", async ({ page }) => {
  await live(page, NEWER);
  await open(page);
  await race(page, "Short loop", 1);
  await expect(page.locator("#race .update-line, #pause .update-line")).toHaveCount(0);
  await expect(page.locator(".update-line:visible")).toHaveCount(0);
});

test("not after a test drive: the builder's finish card has no notice and sends no check", async ({
  page,
}) => {
  const seen = await live(page, NEWER);
  await open(page);
  await expect.poll(() => seen.length).toBe(1);
  await newTrack(page);
  await expect(page.locator(".update-line:visible")).toHaveCount(0);
  await page.evaluate(() => window.__game.generate(11));
  await tap(page, "Race");
  await finishRace(page);
  await expect(notice(page, "finish")).toBeHidden();
  expect(seen.length).toBe(1);
});

test("Update: loads the same address with v=<live ref>, keeps ?test and leaves no history", async ({
  page,
}) => {
  await live(page, NEWER);
  await open(page);
  await toHome(page);
  const before = await page.evaluate(() => history.length);
  await Promise.all([
    page.waitForURL(/[?&]v=abcdef1/),
    notice(page, "menu").getByRole("button", { name: "Update" }).dispatchEvent("pointerdown", {
      pointerType: "touch",
      isPrimary: true,
    }),
  ]);
  const url = new URL(page.url());
  expect(url.searchParams.has("test")).toBe(true);
  expect(url.searchParams.get("v")).toBe("abcdef1");
  expect(await page.evaluate(() => history.length)).toBe(before);
});

test("once a minute: a second screen within 60 seconds reuses the answer, a later one asks again", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const real = Date.now;
    window.__skew = 0;
    Date.now = () => real() + window.__skew;
  });
  const seen = await live(page, NEWER);
  await open(page);
  await expect.poll(() => seen.length).toBe(1);
  await race(page, "Short loop", 1);
  await finishRace(page);
  await expect(notice(page, "finish")).toBeVisible();
  expect(seen.length).toBe(1);
  await page.evaluate(() => (window.__skew = 61000));
  await tap(page, "Menu");
  await toHome(page);
  await expect.poll(() => seen.length).toBe(2);
  await expect(notice(page, "menu")).toBeVisible();
});

test("nothing else is sent: a GET of version.json, no body, never from a cache", async ({
  page,
}) => {
  const seen = await live(page, NEWER);
  await open(page);
  await expect.poll(() => seen.length).toBe(1);
  const request = seen[0];
  expect(request.method()).toBe("GET");
  expect(request.postData()).toBeNull();
  expect(new URL(request.url()).pathname).toBe("/version.json");
  expect(new URL(request.url()).search).toMatch(/^\?t=\d+$/);
});

test("one version loads: every module and the page's script carry the same v", async ({ page }) => {
  const modules = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (/\/(src|vendor)\//.test(u.pathname) && /\.m?js$/.test(u.pathname)) modules.push(u);
  });
  await open(page);
  expect(modules.length).toBeGreaterThan(10);
  const versions = new Set(modules.map((u) => u.searchParams.get("v")));
  expect(versions.size).toBe(1);
  expect([...versions][0]).toMatch(/^[A-Za-z0-9-]+$/);
});

test("a newer version makes the ? glow and say so", async ({ page }) => {
  await live(page, NEWER);
  await open(page);
  await toHome(page);
  const q = page.locator("#home-version");
  await expect(q).toHaveAccessibleName("What's new: update available");
  expect(await q.evaluate((el) => getComputedStyle(el).boxShadow)).not.toBe("none");
});

test("no newer version: the ? does not glow", async ({ page }) => {
  await live(page, "fail");
  await open(page);
  await toHome(page);
  const q = page.locator("#home-version");
  await expect(q).toHaveAccessibleName("What's new");
  expect(await q.evaluate((el) => getComputedStyle(el).boxShadow)).toBe("none");
});
