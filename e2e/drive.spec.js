import { expect, test } from "@playwright/test";

/** Turn the emulated phone on its side (or upright), keeping its size. */
async function hold(page, orientation) {
  const { width, height } = page.viewportSize();
  const landscape = width > height;
  if ((orientation === "landscape") !== landscape) {
    await page.setViewportSize({ width: height, height: width });
  }
}

/** @param {import("@playwright/test").Page} page */
async function open(page, orientation = "landscape") {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await hold(page, orientation);
  await page.goto("/?test");
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  return problems;
}

const state = (page) => page.evaluate(() => window.__game.state());
const frames = (page) => page.evaluate(() => window.__game.frames());
/** Let a few more frames be drawn: enough for the game to step if it were running. CI draws slowly. */
async function wait(page, n = 3) {
  const from = await frames(page);
  await expect.poll(() => frames(page)).toBeGreaterThan(from + n);
}
/** Press and hold an on-screen button with its own finger. */
async function press(page, name, pointerId) {
  await page
    .getByRole("button", { name })
    .dispatchEvent("pointerdown", { pointerId, pointerType: "touch", isPrimary: pointerId === 1 });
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
  await open(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  const before = await state(page);
  await page.keyboard.down("ArrowUp");
  await wait(page);
  expect(await state(page)).toEqual(before);
});

test("back to landscape: the car stays put until the player taps to go on", async ({ page }) => {
  await open(page);
  await hold(page, "portrait");
  await expect(page.getByText("Turn your phone")).toBeVisible();
  await page.keyboard.down("ArrowUp");
  await hold(page, "landscape");
  const before = await state(page);
  await wait(page);
  expect(await state(page)).toEqual(before);
  await expect(page.getByText("Tap to go on")).toBeVisible();

  await page.getByText("Tap to go on").dispatchEvent("pointerdown", { pointerType: "touch" });
  await expect(page.getByText("Tap to go on")).toBeHidden();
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
