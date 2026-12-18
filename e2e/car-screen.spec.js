// The Car screen (spec 13-03): from the Account screen (the look is kept with the account), pick the look; it is kept and drawn in the next race.
import { expect, test } from "@playwright/test";
import { makeCar } from "../src/game/cars.js";
import { open, race, skipCountdown, tap } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
const carScreen = (page) => page.locator("#car");
const pressed = (page, name) =>
  page.locator("#car").getByRole("button", { name, exact: true }).getAttribute("aria-pressed");
const settle = (page) => page.waitForTimeout(350);
/** The preview's fills, in drawing order. */
const fills = (page) =>
  page
    .locator("#car-preview [fill]")
    .evaluateAll((els) => els.map((el) => el.getAttribute("fill")));

async function openCar(page) {
  await open(page);
  await tap(page, "Account");
  await settle(page);
  await tap(page, "Car");
  await expect(carScreen(page)).toBeVisible();
  await settle(page);
}

test("open and back: the car large with the three rows and today's look marked; Back and Esc", async ({
  page,
}) => {
  const problems = await open(page);
  await tap(page, "Account");
  await settle(page);
  await tap(page, "Car");
  await expect(carScreen(page)).toBeVisible();
  await expect(page.locator("#account")).toBeHidden();
  for (const name of ["Red", "White", "Single"]) expect(await pressed(page, name)).toBe("true");
  for (const name of ["Green", "Blue", "Violet", "Black", "Yellow", "None", "Double", "Cross"])
    expect(await pressed(page, name)).toBe("false");
  await expect(page.locator("#car-preview svg")).toBeVisible();
  await settle(page);
  await tap(page, "Back");
  await expect(page.locator("#account")).toBeVisible();
  await expect(carScreen(page)).toBeHidden();
  await settle(page);
  await tap(page, "Car");
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#account")).toBeVisible();
  expect(problems).toEqual([]);
});

test("primary: tapping green makes the large car's body green and marks green", async ({
  page,
}) => {
  await openCar(page);
  await tap(page, "Green");
  expect(await pressed(page, "Green")).toBe("true");
  expect(await pressed(page, "Red")).toBe("false");
  const want = makeCar({ primary: "green", secondary: "white", pattern: "single" }).parts;
  expect(await fills(page)).toEqual(want.map((p) => "#" + p.colour.toString(16).padStart(6, "0")));
});

test("secondary and pattern: blue and double, then black turns the stripes black", async ({
  page,
}) => {
  await openCar(page);
  await tap(page, "Blue");
  await tap(page, "Double");
  await tap(page, "Black");
  const look = { primary: "blue", secondary: "black", pattern: "double" };
  const want = makeCar(look).parts.map((p) => "#" + p.colour.toString(16).padStart(6, "0"));
  expect(await fills(page)).toEqual(want);
});

test("none: no stripe, the secondary row marked unused, and kept for the next pattern", async ({
  page,
}) => {
  await openCar(page);
  await tap(page, "Yellow");
  await tap(page, "None");
  expect(await fills(page)).toEqual(
    makeCar({ primary: "red", secondary: "yellow", pattern: "none" }).parts.map(
      (p) => "#" + p.colour.toString(16).padStart(6, "0"),
    ),
  );
  await expect(page.locator("#car-secondary")).toHaveAttribute("data-unused", "true");
  expect(await pressed(page, "Yellow")).toBe("true");
  await tap(page, "Cross");
  await expect(page.locator("#car-secondary")).not.toHaveAttribute("data-unused", "true");
  const yellow = await page.locator("#car-preview [fill='#ffd60a']").count();
  expect(yellow).toBe(2);
});

test("in the race: violet, yellow and cross chosen are the car in the race, and after a reload", async ({
  page,
}) => {
  await openCar(page);
  await tap(page, "Violet");
  await tap(page, "Yellow");
  await tap(page, "Cross");
  const violet = makeCar({ primary: "violet", secondary: "yellow", pattern: "cross" }).parts;
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await skipCountdown(page);
  expect((await scene(page)).carParts).toEqual(violet);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  expect((await scene(page)).carParts).toEqual(violet);
  await tap(page, "Account");
  await settle(page);
  await tap(page, "Car");
  for (const name of ["Violet", "Yellow", "Cross"]) expect(await pressed(page, name)).toBe("true");
});

test("a small phone: the rows scroll and every button is at least 44 by 44", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await openCar(page);
  const sizes = await page
    .locator("#car-rows button")
    .evaluateAll((els) =>
      els.map((el) => [el.getAttribute("aria-label"), el.offsetWidth, el.offsetHeight]),
    );
  expect(sizes).toHaveLength(11);
  for (const [name, w, h] of sizes) {
    expect(w, name).toBeGreaterThanOrEqual(44);
    expect(h, name).toBeGreaterThanOrEqual(44);
  }
  const box = await page.locator("#car-card").boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(320);
  const overflow = await page.locator("#car-rows").evaluate((el) => getComputedStyle(el).overflowY);
  expect(overflow).toBe("auto");
  await page.locator("#car-rows").evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(
    page.locator("#car-rows").getByRole("button", { name: "Cross", exact: true }),
  ).toBeInViewport();
});

test("Settings has no Car row: the car is under Account", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await expect(page.getByRole("button", { name: "Car", exact: true })).toHaveCount(0);
});
