import { expect, test } from "@playwright/test";
import { BREAKFAST } from "../src/game/worlds.js";
import { autopilot } from "../tests/autopilot.js";
import { TEST_WORLD } from "../tests/worlds.js";
import {
  open,
  press,
  race,
  skipCountdown,
  sure,
  tap,
  wait,
  pick,
  newTrack,
  toBuilder,
  leaveBuilder,
} from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());

/** How many different colours a screenshot holds, sampled. */
async function colours(page) {
  const png = (await page.screenshot()).toString("base64");
  return page.evaluate(async (data) => {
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
}

test("looks: a race draws the table, the track, props and the car", async ({ page }) => {
  const problems = await open(page);
  await race(page);
  await skipCountdown(page);
  const now = await scene(page);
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
  expect(now.props).toBeGreaterThan(0);
  expect(now.tableColour).toBe(BREAKFAST.colours.table);
  expect(await colours(page)).toBeGreaterThan(8);
  expect(problems).toEqual([]);
});

test("car on top: the car is drawn above every prop, under the gates", async ({ page }) => {
  await open(page);
  await race(page, "Long loop");
  await skipCountdown(page);
  const { layers } = await scene(page);
  expect(layers.indexOf("car")).toBeGreaterThan(layers.indexOf("props"));
  expect(layers.slice(-2)).toEqual(["car", "gates"]);
});

test("builder look: the table and toy-track tiles, with no props", async ({ page }) => {
  await open(page);
  await pick(page, "Short loop");
  await toBuilder(page);
  const grid = page.locator("#grid");
  await expect(grid).toBeVisible();
  const look = await page.evaluate(() => ({
    grid: getComputedStyle(document.getElementById("grid")).backgroundColor,
    table: getComputedStyle(document.documentElement).getPropertyValue("--table").trim(),
    tiles: document.querySelectorAll("#grid svg:not(svg svg)").length,
  }));
  expect(look.table).toMatch(/^#[0-9a-f]{6}$/);
  expect(look.tiles).toBe(22);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(look.table.slice(i, i + 2), 16));
  expect(look.grid).toBe(`rgb(${r}, ${g}, ${b})`);
  expect((await scene(page)).props).toBe(0);
});

test("ten restarts leave the number of drawn objects unchanged", async ({ page }) => {
  await open(page);
  await race(page);
  await skipCountdown(page);
  const before = (await scene(page)).objects;
  for (let i = 0; i < 10; i++) {
    await tap(page, "Pause");
    await tap(page, "Restart");
    await sure(page);
  }
  expect((await scene(page)).objects).toBe(before);
});

test("world as data: a test-only world races with its own colours and saves no best", async ({
  page,
}) => {
  await open(page);
  await page.evaluate((world) => window.__game.useWorld(world), TEST_WORLD);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  expect((await scene(page)).tableColour).toBe(TEST_WORLD.colours.table);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    // Gently: this world's road has half the grip, and a corner cut wide misses its gate.
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) {
      const fast = r.state.car.speed > 1;
      r.step(fast ? { ...pilot(r), gas: false, brake: true } : pilot(r));
    }
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  // The account is kept from the game's first opening (spec 09-01), and the settings hold the last
  // track raced (spec 19-02); no best or ghost is saved.
  const keys = await page.evaluate(() =>
    Object.keys(localStorage).filter(
      (k) => !["tabletop-racers:account", "tabletop-racers:settings"].includes(k),
    ),
  );
  expect(keys).toEqual([]);
});

/** Count the WebGL draw calls the page makes, from before the game starts. */
async function countDraws(page) {
  await page.addInitScript(() => {
    window.__draws = 0;
    for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
      for (const name of [
        "drawArrays",
        "drawElements",
        "drawArraysInstanced",
        "drawElementsInstanced",
      ]) {
        const draw = gl.prototype[name];
        if (!draw) continue;
        gl.prototype[name] = function (...args) {
          window.__draws += 1;
          return draw.apply(this, args);
        };
      }
    }
  });
}

/** Let the screen settle, then check that ten more frames draw nothing. */
async function still(page) {
  // A race opens with the view gliding back to the car for 0.4 s: let it finish.
  await page.waitForTimeout(500);
  await wait(page, 5);
  const before = await page.evaluate(() => window.__draws);
  await wait(page, 10);
  expect(await page.evaluate(() => window.__draws)).toBe(before);
}

test("a still screen is not drawn again; a moving car is drawn every frame", async ({ page }) => {
  await countDraws(page);
  await open(page);
  await still(page);
  await newTrack(page);
  await expect(page.locator("#grid")).toBeVisible();
  await still(page);
  await leaveBuilder(page);
  await race(page);
  await still(page);

  await skipCountdown(page);
  await press(page, "Gas", 1);
  const before = await page.evaluate(() => window.__draws);
  await wait(page, 10);
  expect(await page.evaluate(() => window.__draws)).toBeGreaterThan(before);

  await tap(page, "Pause");
  await still(page);
});
