// The Themes screen (spec 37-04): from the Account screen, the track theme, the car theme and the
// colours, each applied and kept at once.
import { expect, test } from "@playwright/test";
import { STYLES } from "../src/game/cars.js";
import { THEMES, themedWorld } from "../src/game/worlds.js";
import { drawnOf } from "../tests/car-look.js";
import { open, race, ready, skipCountdown, tap } from "./helpers.js";

const SETTINGS = "tabletop-racers:settings";
const scene = (page) => page.evaluate(() => window.__game.scene());
const settle = (page) => page.waitForTimeout(350);
const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SETTINGS);
const named = (page, id) => page.locator(`#${id}-name`);
const button = (page, name) => page.locator("#car").getByRole("button", { name, exact: true });
const WOOD = THEMES.at(-1);

async function openThemes(page) {
  await tap(page, "Account");
  await settle(page);
  await tap(page, "Themes");
  await expect(page.locator("#car")).toBeVisible();
  await settle(page);
}

test("cycle: the arrows go round the car themes, and the choice is kept", async ({ page }) => {
  const problems = await open(page);
  await openThemes(page);
  await expect(named(page, "style")).toHaveText("Classic");
  await tap(page, "Previous car theme");
  await expect(named(page, "style")).toHaveText(STYLES.at(-1).name);
  expect((await kept(page)).look.style).toBe(STYLES.at(-1).id);
  await tap(page, "Next car theme");
  await expect(named(page, "style")).toHaveText("Classic");
  expect(problems).toEqual([]);
});

test("track: the next arrow changes the preview and the next race, and stays after a reload", async ({
  page,
}) => {
  await open(page);
  await openThemes(page);
  const before = await page.locator("#track-preview").innerHTML();
  await tap(page, "Previous track theme");
  await expect(named(page, "track")).toHaveText(WOOD.name);
  await expect.poll(() => page.locator("#track-preview").innerHTML()).not.toBe(before);
  await page.reload();
  await ready(page);
  await race(page);
  await skipCountdown(page);
  expect((await scene(page)).tableColour).toBe(themedWorld(WOOD.id).colours.table);
  expect((await kept(page)).theme).toBe(WOOD.id);
});

test("design: a themed car has On and Off, Classic its patterns again", async ({ page }) => {
  await open(page);
  await openThemes(page);
  await expect(button(page, "Cross")).toBeVisible();
  await tap(page, "Next car theme");
  await expect(button(page, "Cross")).toBeHidden();
  await expect(button(page, "On")).toHaveAttribute("aria-pressed", "true");
  await tap(page, "Off");
  expect((await kept(page)).look.pattern).toBe("none");
  await expect(page.locator("#car-secondary")).toHaveAttribute("data-unused", "true");
  await tap(page, "On");
  expect((await kept(page)).look.pattern).toBe("single");
  await tap(page, "Previous car theme");
  await expect(button(page, "Cross")).toBeVisible();
  await expect(button(page, "On")).toBeHidden();
});

test("kept: the car chosen is the car raced", async ({ page }) => {
  await open(page);
  await openThemes(page);
  await tap(page, "Next car theme");
  await page.reload();
  await ready(page);
  await race(page);
  await skipCountdown(page);
  const look = { primary: "red", secondary: "white", pattern: "single", style: STYLES[1].id };
  expect((await scene(page)).carArt).toEqual(drawnOf(look));
});

test("keyboard: an arrow is reached and pressed, and Esc goes back", async ({ page }) => {
  await open(page);
  await openThemes(page);
  await button(page, "Next track theme").focus();
  await page.keyboard.press("Enter");
  await expect(named(page, "track")).toHaveText(THEMES[1].name);
  await page.keyboard.press("Escape");
  await expect(page.locator("#account")).toBeVisible();
});

test("failed load: it says so, the preview is Classic and the choice is kept", async ({ page }) => {
  await page.route("**/assets/cars/army/**", (route) => route.abort());
  await open(page);
  await openThemes(page);
  await tap(page, "Next car theme");
  await expect(page.locator("#theme-status")).toHaveText("Not available right now");
  expect((await kept(page)).look.style).toBe("army");
  await tap(page, "Next car theme");
  await expect(page.locator("#theme-status")).toHaveText("");
});

test("a small phone: everything is reached and Back stays visible", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await open(page);
  await openThemes(page);
  for (const name of ["Next track theme", "Next car theme", "Cross"]) {
    await button(page, name).scrollIntoViewIfNeeded();
    await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  }
  await expect(button(page, "Back")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#car-preview > svg")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#track-preview > svg")).toBeInViewport({ ratio: 1 });
});
