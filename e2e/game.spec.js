import { expect, test } from "@playwright/test";

/** @param {import("@playwright/test").Page} page */
async function open(page, seed = 1) {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await page.goto(`/?test&seed=${seed}`);
  await page.waitForFunction(() => window.__game && window.__game.state().tick > 2);
  return problems;
}

const state = (page) => page.evaluate(() => window.__game.state());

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

test("draws something", async ({ page }) => {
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

test("tapping a target walks the player there and scores", async ({ page }) => {
  await open(page);
  const { targets } = await state(page);
  const at = await page.evaluate(
    ([x, y]) => window.__game.toScreen(x, y),
    [targets[0].x, targets[0].y],
  );
  await page.touchscreen.tap(at.x, at.y);
  await expect.poll(async () => (await state(page)).score, { timeout: 10_000 }).toBeGreaterThan(0);
});

test("turning the phone keeps the game running and filling the screen", async ({ page }) => {
  await open(page);
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect
    .poll(async () => Math.round((await page.locator("canvas").boundingBox()).width))
    .toBe(height);
  const before = (await state(page)).tick;
  await expect.poll(async () => (await state(page)).tick).toBeGreaterThan(before);
});
