import { expect, test } from "@playwright/test";
import { open, tap, toHome, toRace } from "./helpers.js";

// Spec 08-01: a "?" in Settings opens "What's new": the running build and whether it is the live one.

/** The version the running build was stamped with. */
const running = (page) => page.evaluate(() => fetch("./version.json").then((r) => r.json()));

/** Answer the live check with this version.json, and note each request made for it. */
async function live(page, body) {
  const seen = [];
  await page.route("**/version.json*", async (route) => {
    seen.push(route.request());
    if (body === "fail") await route.abort();
    else await route.fulfill({ json: body });
  });
  return seen;
}

async function openPanel(page) {
  await tap(page, "Settings");
  await tap(page, "What's new");
  await expect(page.getByRole("heading", { name: "What's new" })).toBeVisible();
}

test("opens from Settings: the running build's ref and time, and the changelog", async ({
  page,
}) => {
  await open(page);
  await live(page, "fail");
  await openPanel(page);
  await expect(page.locator("#version-line")).toHaveText(
    /^Version ([0-9a-f]{7,}( \+ local changes)?|unknown) · built \d{4}-\d\d-\d\d \d\d:\d\d UTC$/,
  );
  expect(await page.locator("#changelog li").count()).toBeGreaterThan(0);
  await expect(page.locator("#changelog li").first()).toHaveText(/ · \d{4}-\d\d-\d\d$/);
});

test("a PC pointer resting on the ? shows the ref without a click", async ({ page }) => {
  await open(page);
  const { ref } = await running(page);
  await live(page, { ref: "abcdef1", built: "2026-12-13T10:00Z" });
  await tap(page, "Settings");
  await expect(page.locator("#open-version + .tip")).toBeHidden();
  await page.locator("#open-version").hover();
  await expect(page.locator("#open-version + .tip")).toBeVisible();
  await expect(page.locator("#open-version + .tip")).toContainText(ref.split(" ")[0]);
  await expect(page.locator("#open-version + .tip")).toContainText("abcdef1");
});

test("Latest: the live version.json holds the same ref", async ({ page }) => {
  await open(page);
  const { ref, built } = await running(page);
  await live(page, { ref: ref.split(" ")[0], built });
  await openPanel(page);
  // A build with local changes is not what is live, so only a clean one can say Latest.
  if (ref.includes("local changes") || ref === "unknown") {
    await expect(page.locator("#version-live")).toBeHidden();
  } else {
    await expect(page.locator("#version-answer")).toHaveText("Latest");
    await expect(page.getByRole("button", { name: "Reload" })).toBeHidden();
  }
});

test("newer is live: names the ref, and Reload reloads the page", async ({ page }) => {
  await open(page);
  await live(page, { ref: "abcdef1", built: "2026-12-13T10:00Z" });
  await openPanel(page);
  await expect(page.locator("#version-live")).toContainText("A newer version is live (abcdef1)");
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
  await Promise.all([page.waitForEvent("load"), tap(page, "Reload")]);
});

test("a live ref that is not 7 to 40 hex characters counts as a failed check", async ({ page }) => {
  await open(page);
  await live(page, { ref: "<b>x</b>", built: "2026-12-13T10:00Z" });
  await openPanel(page);
  await page.waitForTimeout(500);
  await expect(page.locator("#version-live")).toBeHidden();
  await expect(page.locator("#version-line")).toBeVisible();
});

test("no cache: opening twice asks twice, each time with a different query", async ({ page }) => {
  await open(page);
  const seen = await live(page, { ref: "abcdef1", built: "2026-12-13T10:00Z" });
  await openPanel(page);
  await expect.poll(() => seen.length).toBe(1);
  await tap(page, "Back");
  await tap(page, "What's new");
  await expect.poll(() => seen.length).toBe(2);
  const [a, b] = seen.map((r) => new URL(r.url()).search);
  expect(a).toMatch(/^\?\w+/);
  expect(a).not.toBe(b);
});

test("offline: the ref and the changelog show with nothing extra", async ({ page }) => {
  await open(page);
  await live(page, "fail");
  await openPanel(page);
  await expect(page.locator("#version-line")).toBeVisible();
  expect(await page.locator("#changelog li").count()).toBeGreaterThan(0);
  await expect(page.locator("#version-live")).toBeHidden();
  await expect(page.getByRole("button", { name: "Reload" })).toBeHidden();
});

test("an answer after 3 seconds is too late: nothing extra shows", async ({ page }) => {
  await open(page);
  await page.route("**/version.json*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3600));
    await route.fulfill({ json: { ref: "abcdef1", built: "2026-12-13T10:00Z" } }).catch(() => {});
  });
  await openPanel(page);
  await page.waitForTimeout(4200);
  await expect(page.locator("#version-live")).toBeHidden();
});

test("nothing else is sent: one GET of version.json on the game's own address, no body", async ({
  page,
}) => {
  await open(page);
  await tap(page, "Settings");
  const sent = [];
  page.on("request", (request) => sent.push(request));
  await live(page, { ref: "abcdef1", built: "2026-12-13T10:00Z" });
  await tap(page, "What's new");
  await expect(page.locator("#version-live")).toContainText("abcdef1");
  expect(sent).toHaveLength(1);
  const [request] = sent;
  expect(request.method()).toBe("GET");
  expect(request.postData()).toBeNull();
  expect(new URL(request.url()).origin).toBe(new URL(page.url()).origin);
  expect(new URL(request.url()).pathname).toBe("/version.json");
});

test("Back and Esc return to Settings", async ({ page }) => {
  await open(page);
  await live(page, "fail");
  await openPanel(page);
  await tap(page, "Back");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await tap(page, "What's new");
  await expect(page.getByRole("heading", { name: "What's new" })).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "What's new" })).toBeHidden();
});

test("the ? is at least 44 by 44 pixels and reachable with Tab", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  const box = await page.locator("#open-version").boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.waitForFunction(() => !window.__game.guarded());
  // The three icons come first, then the rows; the ? is last.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    if (await page.locator("#open-version").evaluate((el) => el === document.activeElement)) break;
  }
  await expect(page.locator("#open-version")).toBeFocused();
  await expect(page.locator("#open-version")).toHaveAccessibleName("What's new");
});

const boxOf = (page, id) => page.locator(id).boundingBox();
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());

/** The "?" sits left of its neighbour, is a full touch target, and opens What's new and back. */
async function helpButton(page, id, neighbour) {
  const q = page.locator(id);
  await expect(q).toHaveText("?");
  await expect(q).toHaveAccessibleName("What's new");
  const [help, next] = await Promise.all([boxOf(page, id), boxOf(page, neighbour)]);
  expect(help.x + help.width).toBeLessThanOrEqual(next.x);
  expect(help.width).toBeGreaterThanOrEqual(44);
  expect(help.height).toBeGreaterThanOrEqual(44);
  const panel = page.getByRole("heading", { name: "What's new" });
  for (const back of [
    () => page.locator("#whatsnew-back").click(),
    () => page.keyboard.press("Escape"),
  ]) {
    await settle(page);
    await q.click();
    await expect(panel).toBeVisible();
    await settle(page);
    await back();
    await expect(panel).toBeHidden();
    await expect(q).toBeVisible();
  }
}

test("a ? left of Account on the main menu, Race, Settings and Account screens", async ({
  page,
}) => {
  await open(page);
  await live(page, "fail");
  await toHome(page);
  await helpButton(page, "#home-version", "#home-account");
  await settle(page);
  await page.locator("#home-account").click();
  await helpButton(page, "#account-version", "#account-settings");
  await settle(page);
  await page.locator("#account-settings").click();
  await helpButton(page, "#open-version", "#settings-account");
  await settle(page);
  await page.locator("#settings-back").click();
  await toRace(page);
  await helpButton(page, "#menu-version", "#open-account");
});

test("a ? left of Account on the Multiplayer screen", async ({ page }) => {
  await open(page);
  await live(page, "fail");
  await toHome(page);
  await settle(page);
  await page.locator("#multiplayer").click();
  await helpButton(page, "#lobby-entry-version", "#lobby-entry-account");
});

test("a PC pointer resting on the main menu's ? shows the ref", async ({ page }) => {
  await open(page);
  const { ref } = await running(page);
  await live(page, { ref: "abcdef1", built: "2026-12-13T10:00Z" });
  await toHome(page);
  await page.locator("#home-version").hover();
  await expect(page.locator("#home-version + .tip")).toContainText(ref.split(" ")[0]);
  await expect(page.locator("#home-version + .tip")).toContainText("abcdef1");
});
