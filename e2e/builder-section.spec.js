// The Track Builder section (spec 19-04).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import {
  drag,
  hold,
  KITCHEN,
  loops,
  openBuilder,
  openInBuilder,
  saveAs,
  syncOn,
  tap,
  tapId,
  toBuilderMenu,
  toManual,
  touch,
} from "./helpers.js";
import { expectFits } from "./layout.js";
import { API } from "./lobby-helpers.js";

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const tiles = (page) => page.locator("#grid [data-type]");
const screen = (page) => page.evaluate(() => window.__game.screen());
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());
const entry = (name, track, version = 1) =>
  JSON.stringify({ version, name, mode: "laps", cols: 12, rows: 8, tiles: track.tiles });
const unfinished = () =>
  JSON.stringify({
    version: 2,
    name: "Fizzy Waffle",
    mode: "laps",
    cols: 12,
    rows: 8,
    tiles: KITCHEN.tiles.slice(1),
  });

async function open(page, saved = {}, address = "/?test") {
  await hold(page, "landscape");
  await page.addInitScript((items) => {
    // Once: a reload keeps what the game has written since.
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const [id, value] of Object.entries(items)) {
      localStorage.setItem(`tabletop-racers:track:${id}`, value);
    }
  }, saved);
  await page.goto(address);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
async function reload(page) {
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
const more = (page) => tap(page, "More");
const publish = (page) => page.getByRole("button", { name: "Publish", exact: true });

/** A phone on the builder with Sticky Toast saved and raced once, with Sync on unless not wanted. */
async function publishable(page, track, { sync = true } = {}) {
  const code = writeCode(track, "laps");
  await page.addInitScript(
    (key) => localStorage.setItem(key, "3600"),
    `tabletop-racers:best:${code}:laps:1`,
  );
  await open(page, { k: entry("Sticky Toast", track) }, `/?test&api=${API}`);
  if (sync) await syncOn(page);
  await openBuilder(page);
}

test("the first visit opens an empty grid, with the buttons of the spec and no header", async ({
  page,
}) => {
  await open(page);
  await openBuilder(page);
  await expect(tiles(page)).toHaveCount(0);
  await toBuilderMenu(page);
  const offered = ["Back", "Open", "Save", "More", "Race", "Manual builder", "Tiles", "Generate"];
  for (const name of offered) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  for (const name of ["New track", "Share", "Publish", "Delete track", "Menu"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
  }
});

test("Share a copy: an unchanged built-in copy offers Share under More", async ({ page }) => {
  await open(page);
  await openBuilder(page);
  await openInBuilder(page, "Short loop");
  await more(page);
  await expect(page.getByRole("button", { name: "Share", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Publish", exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Delete track", exact: true })).toBeHidden();
  await tap(page, "Close");
  await expect(page.locator("#more")).toBeHidden();
});

test("Unsaved changes: a saved track with a tile changed offers no Publish", async ({ page }) => {
  const [track] = loops(62).slice(61);
  await publishable(page, track);
  await openInBuilder(page, "Sticky Toast");
  await more(page);
  await expect(publish(page)).toBeVisible();
  await tap(page, "Close");
  const { x, y } = track.tiles[0];
  await touch(page, cell(page, x, y));
  await more(page);
  await expect(publish(page)).toBeHidden();
  await tap(page, "Close");
  // Turned back, it is the saved track again.
  for (let i = 0; i < 3; i++) await touch(page, cell(page, x, y));
  await more(page);
  await expect(publish(page)).toBeVisible();
});

test("Open: a saved track picked with Open is on the grid, and Back leaves the grid", async ({
  page,
}) => {
  await open(page, { k: entry("Sticky Toast", KITCHEN), u: unfinished() });
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await expect(page.locator("#problems")).toHaveText("Sticky Toast: ready to race");
  await expect(tiles(page)).toHaveCount(KITCHEN.tiles.length);
  await openInBuilder(page, "Fizzy Waffle");
  await expect(tiles(page)).toHaveCount(KITCHEN.tiles.length - 1);
  await tap(page, "Open");
  await expect(page.locator("#picker")).toBeVisible();
  await expect(page.locator('#picker [data-tab="online"]')).toBeHidden();
  await expect(page.locator('#picker-cards [aria-current="true"]')).toContainText("Fizzy Waffle");
  await tapId(page, "#picker-back");
  await expect(page.locator("#picker")).toBeHidden();
  expect(await screen(page)).toBe("builder-menu");
  await expect(tiles(page)).toHaveCount(KITCHEN.tiles.length - 1);
});

test("Open asks about unsaved changes before the picker opens", async ({ page }) => {
  await open(page);
  await openBuilder(page);
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 3, 2));
  await tap(page, "Open");
  await expect(page.getByText("Discard changes?")).toBeVisible();
  await expect(page.locator("#picker")).toBeHidden();
  await tap(page, "Keep editing");
  await expect(tiles(page)).toHaveCount(1);
});

test("Fits: with a saved track on 568x320, every button is wholly on screen", async ({ page }) => {
  await open(page, { k: entry("Sticky Toast", KITCHEN) });
  await page.setViewportSize({ width: 568, height: 320 });
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await expectFits(page);
  await more(page);
  await expectFits(page);
  await expect(page.getByRole("button", { name: "Delete track", exact: true })).toBeVisible();
});

test("the last track opened or saved is remembered, across a reload", async ({ page }) => {
  await open(page, { k: entry("Sticky Toast", KITCHEN) });
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await reload(page);
  await openBuilder(page);
  await expect(page.locator("#problems")).toHaveText("Sticky Toast: ready to race");

  // A built-in opened and never saved comes back as a fresh copy.
  await openInBuilder(page, "Short loop");
  await reload(page);
  await openBuilder(page);
  await expect(cell(page, 3, 4)).toHaveAttribute("data-type", "startFinish");
  await more(page);
  await expect(page.getByRole("button", { name: "Delete track", exact: true })).toBeHidden();
});

test("a saved new track is remembered; New track and Delete track leave the builder empty", async ({
  page,
}) => {
  await open(page);
  await openBuilder(page);
  await page.evaluate(() => window.__game.generate(11));
  await saveAs(page, "Sticky Toast");
  await reload(page);
  await openBuilder(page);
  await expect(page.locator("#problems")).toHaveText("Sticky Toast: ready to race");
  await more(page);
  await tap(page, "New track");
  await toManual(page);
  await expect(tiles(page)).toHaveCount(0);
  await toHomeFromBuilder(page);
  await openBuilder(page);
  await expect(tiles(page)).toHaveCount(0);

  await openInBuilder(page, "Sticky Toast");
  await more(page);
  await tap(page, "Delete track");
  await tap(page, "Delete");
  await expect.poll(() => screen(page)).toBe("home");
  await openBuilder(page);
  await expect(tiles(page)).toHaveCount(0);
});

async function toHomeFromBuilder(page) {
  await toBuilderMenu(page);
  await tapId(page, "#build-menu");
  await expect.poll(() => screen(page)).toBe("home");
}

test("a last track that is gone gives an empty grid", async ({ page }) => {
  await open(page, { k: entry("Sticky Toast", KITCHEN) });
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await page.evaluate(() => localStorage.removeItem("tabletop-racers:track:k"));
  await reload(page);
  await openBuilder(page);
  await expect(tiles(page)).toHaveCount(0);
});

test("the Race screen's Change track opens no unfinished track", async ({ page }) => {
  await open(page, { u: unfinished() });
  await toRaceFromHome(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  await expect(page.locator("#picker-cards button")).toBeDisabled();
});

async function toRaceFromHome(page) {
  await settle(page);
  await tapId(page, "#home-race");
  await settle(page);
}

test("Publish: a finished saved track with a best time is published from the builder", async ({
  page,
}) => {
  const [track] = loops(61).slice(60);
  await publishable(page, track);
  await openInBuilder(page, "Sticky Toast");
  await more(page);
  await tap(page, "Publish");
  await expect(page.locator("#more")).toBeHidden();
  await expect(page.locator("#menu-problems")).toHaveText("Published: anyone can now race it");
  await more(page);
  await expect(publish(page)).toBeHidden();
});

test("Publish with Sync off opens Account, which returns to the builder and publishes nothing", async ({
  page,
}) => {
  const [track] = loops(63).slice(62);
  await publishable(page, track, { sync: false });
  await openInBuilder(page, "Sticky Toast");
  const puts = [];
  page.on("request", (r) => r.method() === "PUT" && r.url().includes("/tracks/") && puts.push(1));
  await more(page);
  await tap(page, "Publish");
  await expect(page.locator("#account")).toBeVisible();
  const menu = page.locator("#builder-menu");
  await expect(menu).toBeHidden();
  expect(await menu.evaluate((el) => el.inert)).toBe(true);
  await tapId(page, "#account-back");
  await expect(page.locator("#account")).toBeHidden();
  await expect(menu).toBeVisible();
  await expect(page.locator("#menu-problems")).toHaveText("Sticky Toast: ready to race");
  expect(await menu.evaluate((el) => el.inert)).toBe(false);
  expect(puts).toEqual([]);

  // Esc is Back there too.
  await more(page);
  await tap(page, "Publish");
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(menu).toBeVisible();
});

test("a double tap on More or Open opens it once and presses nothing in it", async ({ page }) => {
  await open(page, { k: entry("Sticky Toast", KITCHEN) });
  await openBuilder(page);
  const twice = (selector) =>
    page.evaluate((selector) => {
      const down = () => new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" });
      document.querySelector(selector).dispatchEvent(down());
      document.querySelector("#more-new, #picker-back")?.dispatchEvent(down());
    }, selector);
  await twice("#build-more");
  await expect(page.locator("#more")).toBeVisible();
  await tap(page, "Close");
  await settle(page);
  await twice("#build-open");
  await expect(page.locator("#picker")).toBeVisible();
});
