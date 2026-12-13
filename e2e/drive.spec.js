import { expect, test } from "@playwright/test";
import { hold, open as openMenu, press, race, skipCountdown, state, wait } from "./helpers.js";

/** Open the game and start a race on the built-in track, past the countdown. */
async function open(page) {
  const problems = await openMenu(page);
  await race(page);
  await skipCountdown(page);
  return problems;
}

test("loads with no errors and fills the screen without scrolling", async ({ page }) => {
  const problems = await open(page);
  expect(problems).toEqual([]);
  const size = page.viewportSize();
  const box = await page.locator("canvas").boundingBox();
  expect(Math.round(box.width)).toBe(size.width);
  expect(Math.round(box.height)).toBe(size.height);
  const scrolls = await page.evaluate(
    () =>
      document.documentElement.scrollWidth > innerWidth ||
      document.documentElement.scrollHeight > innerHeight,
  );
  expect(scrolls).toBe(false);
});

test("draws the track and the car", async ({ page }) => {
  await open(page);
  const png = (await page.screenshot()).toString("base64");
  const colours = await page.evaluate(async (data) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    const seen = new Set();
    for (let i = 0; i < pixels.length; i += 4 * 97)
      seen.add((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
    return seen.size;
  }, png);
  expect(colours).toBeGreaterThan(3);
});

test("four buttons of at least 44 by 44 CSS pixels sit in the bottom corners", async ({ page }) => {
  await open(page);
  const { width, height } = page.viewportSize();
  for (const [name, side] of [
    ["Left", "left"],
    ["Right", "left"],
    ["Brake", "right"],
    ["Gas", "right"],
  ]) {
    const box = await page.getByRole("button", { name }).boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
    expect(box.y).toBeGreaterThan(height / 2);
    if (side === "left") expect(box.x + box.width).toBeLessThan(width / 2);
    else expect(box.x).toBeGreaterThan(width / 2);
  }
});

test("phone: holding gas and right moves the car and turns it clockwise", async ({ page }) => {
  await open(page);
  const before = await state(page);
  await press(page, "Gas", 1);
  await press(page, "Right", 2);
  await expect
    .poll(async () => {
      const now = await state(page);
      return Math.hypot(now.x - before.x, now.y - before.y) > 0.2 && now.heading > before.heading;
    })
    .toBe(true);
});

test("portrait: shows Turn your phone and the car does not move", async ({ page }) => {
  await openMenu(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  await hold(page, "landscape");
  await race(page);
  await skipCountdown(page);
  await hold(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  const before = await state(page);
  await page.keyboard.down("ArrowUp");
  await wait(page);
  expect(await state(page)).toEqual(before);
});

test("back to landscape: the car stays put until the player taps Resume", async ({ page }) => {
  await open(page);
  await hold(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  await page.keyboard.down("ArrowUp");
  await hold(page, "landscape");
  const before = await state(page);
  await wait(page);
  expect(await state(page)).toEqual(before);
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();

  await page
    .getByRole("button", { name: "Resume" })
    .dispatchEvent("pointerdown", { pointerType: "touch" });
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
  await expect.poll(async () => (await state(page)).tick).toBeGreaterThan(before.tick);
  await expect.poll(async () => (await state(page)).speed).toBeGreaterThan(0);
});

test("keyboard: holding the up arrow moves the car", async ({ page }) => {
  await open(page);
  const before = await state(page);
  await page.keyboard.down("ArrowUp");
  await expect
    .poll(async () => {
      const now = await state(page);
      return Math.hypot(now.x - before.x, now.y - before.y);
    })
    .toBeGreaterThan(0.2);
});

test("phone: the four driving buttons show and there is no keyboard hint", async ({ page }) => {
  await openMenu(page);
  await race(page);
  for (const name of ["Left", "Right", "Brake", "Gas"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(page.locator("#hint")).toBeHidden();
});
