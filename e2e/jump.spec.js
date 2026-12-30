// A jump in the real game (specs 32-04 and 32-05): the flight, keeping its track and building it.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { withGates } from "../src/game/gates.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { BARE_GAP_LAP } from "../tests/jumps.js";
import {
  drag,
  hold,
  newTrack,
  open,
  pick,
  ready,
  skipCountdown,
  tap,
  tapId,
  toBuilder,
  touch,
} from "./helpers.js";

/** A lap that drives north from its start straight into a jump. */
const tiles = [
  [1, 4, "startFinish", 0],
  [1, 1, "jump", 0],
  [1, 0, "curve", 0],
  [2, 0, "straight", 90],
  [3, 0, "curve", 90],
  [3, 1, "straight", 0],
  [3, 2, "straight", 0],
  [3, 3, "straight", 0],
  [3, 4, "straight", 0],
  [3, 5, "curve", 180],
  [2, 5, "straight", 90],
  [1, 5, "curve", 270],
].map(([x, y, type, rotation]) => ({ x, y, type, rotation }));
const TRACK = { cols: 12, rows: 8, tiles };
const CODE = String(writeCode(TRACK, "laps"));
const checked = checkTrack(TRACK, "laps");
if (!checked.ok) throw new Error("not a track");
// A gate just past the jump, so the flight is followed by one that counts.
const LINK = `${CODE}.${writeLayers(withGates(TRACK, checked, [2, 8]), "laps")}`;

/**
 * Hold the gas until the car is this far through a jump, then what is drawn at the next frame.
 * @param {import("@playwright/test").Page} page
 */
const flyTo = (page, share) =>
  page.evaluate(async (least) => {
    const gas = { left: false, right: false, gas: true, brake: false };
    const game = window.__game;
    for (let i = 0; i < 600 && !(game.state().air >= least); i++) game.step(gas);
    const { air } = game.state();
    const { next } = game.race().state;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    return { air, next, lift: game.scene().lift, layers: game.scene().layers };
  }, share);

test("flight, link and keep: a jump track from a link races, the car bigger in the air, and stays", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${LINK}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);

  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  expect(await page.evaluate(() => window.__game.scene().lift)).toBeCloseTo(1, 5);
  const up = await flyTo(page, 0.3);
  expect(up.air).toBeGreaterThanOrEqual(0.3);
  expect(up.layers.at(-1)).toBe("air");
  expect(up.lift).toBeGreaterThan(1.1);
  // Down again, the car is its own size, and on over the gate past the jump.
  await page.evaluate(() => {
    const gas = { left: false, right: false, gas: true, brake: false };
    const game = window.__game;
    for (let i = 0; i < 120 && (game.state().air > 0 || game.race().state.next === 2); i++) {
      game.step(gas);
    }
  });
  await expect.poll(() => page.evaluate(() => window.__game.scene().lift)).toBeCloseTo(1, 5);
  expect(await page.evaluate(() => window.__game.race().state.next)).toBeGreaterThan(up.next);

  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const line = (page) => page.locator("#problems");
const palette = (page, name) => page.getByRole("button", { name, exact: true });

/** The middle of a box of cells on the grid. */
async function over(page, x, y, cols, rows) {
  const first = await cell(page, x, y).boundingBox();
  return { x: first.x + (first.width * cols) / 2, y: first.y + (first.height * rows) / 2 };
}

const dropJump = async (page, x, y) =>
  drag(page, palette(page, "Jump"), await over(page, x, y, 1, 3));

test("build: a jump is placed, takes a road under it and turns about its gap", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await newTrack(page);
  await dropJump(page, 4, 2);
  await expect(cell(page, 4, 2)).toHaveAttribute("data-type", "jump");
  const drawn = await cell(page, 4, 2).locator("svg").first().boundingBox();
  const size = (await cell(page, 0, 0).boundingBox()).width;
  expect(drawn.height).toBeCloseTo(size * 3, 0);

  await drag(page, palette(page, "Straight"), cell(page, 4, 3));
  await expect(cell(page, 4, 3)).toHaveAttribute("data-type", "straight");
  await expect(cell(page, 4, 2)).toHaveAttribute("data-type", "jump");

  // A tap on a ramp turns the jump level about its gap; the road in the gap stays.
  await touch(page, cell(page, 4, 2));
  await expect(cell(page, 3, 3)).toHaveAttribute("data-rotation", "90");
  await expect(cell(page, 4, 3)).toHaveAttribute("data-type", "straight");
  // A tap in the gap turns what is there, not the jump.
  await touch(page, cell(page, 4, 3));
  await expect(cell(page, 4, 3)).toHaveAttribute("data-rotation", "90");
  await expect(cell(page, 3, 3)).toHaveAttribute("data-rotation", "90");

  await tap(page, "Flip");
  await touch(page, cell(page, 5, 3));
  await expect(line(page)).toHaveText("This piece looks the same flipped");
});

test("build: a lap with a jump dragged into it races", async ({ page }) => {
  await open(page);
  const tiles = BARE_GAP_LAP.tiles.filter((t) => t.type !== "jump");
  await page.evaluate((list) => {
    localStorage.setItem(
      "tabletop-racers:track:hop",
      JSON.stringify({
        version: 1,
        name: "Sticky Toast",
        mode: "laps",
        cols: 12,
        rows: 8,
        tiles: list,
      }),
    );
  }, tiles);
  await page.reload();
  await ready(page);
  await pick(page, "Sticky Toast");
  if ((await page.evaluate(() => window.__game.screen())) !== "builder") await toBuilder(page);
  await dropJump(page, 3, 1);
  await expect(page.locator("#manual-race")).toBeEnabled();
  await tapId(page, "#manual-race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});
