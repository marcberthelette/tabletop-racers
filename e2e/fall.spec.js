// Falling off the breakfast table (spec 03-04): no wall, a fall, and back on the road.
import { expect, test } from "@playwright/test";
import { BREAKFAST } from "../src/game/worlds.js";
import { open, race, skipCountdown, state } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
const time = (page) => page.evaluate(() => window.__game.race().state.time);

/** Start the Short loop, past the countdown, with the car facing south off the bottom row. */
async function faceTheEdge(page) {
  const problems = await open(page);
  await race(page);
  await skipCountdown(page);
  await page.evaluate(() =>
    Object.assign(window.__game.race().state.car, { y: 4.6, heading: Math.PI }),
  );
  return problems;
}

/** The colour of one CSS pixel of the screen, as [r, g, b]. */
async function pixel(page, x, y) {
  const png = (await page.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString("base64");
  return page.evaluate(async (data) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/png;base64,${data}`)).blob(),
    );
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    return [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, png);
}

test("seen on a phone: drive off the table, fall, come back on the road, and the clock ran", async ({
  page,
}) => {
  const problems = await faceTheEdge(page);
  const gas = page.getByRole("button", { name: "Gas" });
  await gas.dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch", isPrimary: true });
  await expect.poll(async () => (await state(page)).falling).toBe(true);
  await gas.dispatchEvent("pointerup", { pointerId: 1, pointerType: "touch", isPrimary: true });
  // When it fell, in steps: the race counts the steps since the fall began.
  const fell = await page.evaluate(() => {
    const { time, fall } = window.__game.race().state;
    return time - fall;
  });
  const off = await state(page);
  expect(off.y).toBeGreaterThan(5);
  await expect.poll(async () => (await state(page)).falling, { timeout: 10_000 }).toBe(false);
  const back = await state(page);
  expect(back.scale).toBe(1);
  expect(back.y).toBeLessThan(5);
  expect(back.y).toBeGreaterThan(4);
  expect(await time(page)).toBeGreaterThanOrEqual(fell + 90);
  expect(await page.locator("#timer").textContent()).not.toBe("0:00.00");
  expect(problems).toEqual([]);
});

test("the floor: past the table's edge the floor is drawn, and there is no rim", async ({
  page,
}) => {
  await faceTheEdge(page);
  const now = await scene(page);
  expect(now.layers).toEqual(["floor", "table", "track", "props", "rival", "ghost", "car"]);
  expect(now.floorColour).toBe(BREAKFAST.colours.floor);
  // The camera shows 4 tiles from top to bottom round the car, half a tile from the bottom edge
  // of the table: the bottom of the screen, between the pads, is floor.
  const { width, height } = page.viewportSize();
  const tile = height / 4;
  const [r, g, b] = await pixel(
    page,
    Math.round(width / 2 + tile / 4),
    Math.round(height - tile / 4),
  );
  const floor = BREAKFAST.colours.floor;
  const want = [floor >> 16, (floor >> 8) & 0xff, floor & 0xff];
  for (const [i, c] of [r, g, b].entries()) expect(Math.abs(c - want[i])).toBeLessThanOrEqual(8);
});
