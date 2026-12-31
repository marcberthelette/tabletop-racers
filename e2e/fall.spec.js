// Falling off the breakfast table (spec 03-04): no wall, a fall, and back on the road.
import { expect, test } from "@playwright/test";
import { BREAKFAST } from "../src/game/worlds.js";
import { open, race, skipCountdown, state } from "./helpers.js";
import { artFills } from "../tests/art.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
const time = (page) => page.evaluate(() => window.__game.race().state.time);

/** Start the Short loop, past the countdown, with the car facing south off the bottom row. */
async function faceTheEdge(page) {
  const problems = await open(page);
  await race(page);
  await skipCountdown(page);
  await page.evaluate(() =>
    // Beside the start, clear of the finish line's post.
    Object.assign(window.__game.race().state.car, { x: 3.2, y: 4.6, heading: Math.PI }),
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

/** Whether a colour is near another, channel by channel. */
const near = ([r, g, b], colour, by = 12) =>
  [r, g, b].every((c, i) => Math.abs(c - ((colour >> (16 - 8 * i)) & 0xff)) <= by);

test("the floor: past the table's edge the diner floor is drawn, red and cream on the diagonal", async ({
  page,
}) => {
  await faceTheEdge(page);
  const now = await scene(page);
  // The rim is part of the table's layer, so the layers are the same as before.
  expect(now.layers).toEqual([
    "floor",
    "table",
    "track",
    "props",
    "gate-ground",
    "beams",
    "rival",
    "ghost",
    "flames",
    "car",
    "gates",
  ]);
  expect(now.floorColour).toBe(BREAKFAST.colours.floor);
  // The camera shows 4 tiles from top to bottom round the car; its middle is at the middle of the
  // screen, and the table's bottom edge is 0.4 tile below the car.
  const { width, height } = page.viewportSize();
  const tile = height / 4;
  const [red] = artFills("worlds/breakfast", "floor");
  const cream = BREAKFAST.colours.floor;
  // Across the floor, well below the table's shadow, both tile colours show and nothing else
  // does (today's plain floor is neither).
  // A sample on the soft edge between two tiles is a blend of the two, so most must match.
  const colours = new Set();
  let samples = 0;
  let matching = 0;
  for (const up of [0.15, 0.4, 0.65, 0.9]) {
    for (let x = width * 0.3; x < width * 0.7; x += tile / 6) {
      const rgb = await pixel(page, Math.round(x), Math.round(height - up * tile));
      const isRed = near(rgb, red, 40);
      samples += 1;
      if (!isRed && !near(rgb, cream, 40)) continue;
      matching += 1;
      colours.add(isRed ? "red" : "cream");
    }
  }
  expect(matching / samples).toBeGreaterThan(0.9);
  expect([...colours].sort()).toEqual(["cream", "red"]);
});

test("the rim: a light band along the table's edge, over the table's top and under the car", async ({
  page,
}) => {
  await faceTheEdge(page);
  const { width, height } = page.viewportSize();
  const tile = height / 4;
  const [colour] = artFills("worlds/breakfast", "table-rim");
  // The edge is about 0.4 tile below the middle of the screen (the exact line depends on the
  // phone's screen), and the band is a few pixels: look down a short run of pixels across it.
  const edge = height / 2 + 0.4 * tile;
  const x = Math.round(width * 0.8);
  /** @type {number[][]} */
  const run = [];
  for (let y = edge - 0.2 * tile; y <= edge + 0.1 * tile; y += 1) {
    run.push(await pixel(page, x, Math.round(y)));
  }
  const rimAt = run.findIndex((rgb) => near(rgb, colour, 30));
  expect(rimAt, "a rim-coloured pixel").toBeGreaterThan(0);
});
