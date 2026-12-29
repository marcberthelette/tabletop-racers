// Wide pieces in the real game (specs 22-04 and 22-05): building a lap with them, driving it,
// keeping it and sharing it.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { centre, sizeOf, spaced } from "../src/game/pieces.js";
import { checkTrack } from "../src/game/track.js";
import { follow } from "../tests/autopilot.js";
import { WIDE_LAP } from "../tests/wide.js";
import {
  confirmSave,
  drag,
  hold,
  newTrack,
  open,
  openSave,
  pickLaps,
  ready,
  skipCountdown,
  tap,
  tapId,
  toHome,
  touch,
  inPalette,
} from "./helpers.js";
import { API, chooseTrack, confirmLaps, room, tapMultiplayer } from "./lobby-helpers.js";

const TRACK = { ...WIDE_LAP, cols: 12 };
const CODE = String(writeCode(TRACK, "laps"));
const NAMES = {
  straight: "Straight",
  curve: "Curve",
  startFinish: "Start/finish",
  wideStraight: "Wide road",
  wideCurve: "Wide bend",
  widen: "Widening",
  outerTurn: "Outer turn",
  innerTurn: "Inner turn",
};

const checked = checkTrack(TRACK, "laps");
if (!checked.ok) throw new Error("the test lap is not a lap");
/** The middle of the road all round, from the start line on. */
const ROAD = checked.path.flatMap((tile, i) => {
  const forward = checked.links[i].in?.dir === (2 + tile.rotation / 90) % 4;
  const list = centre(tile);
  if (!forward) list.reverse();
  return spaced(list, 0.1);
});

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const palette = (page, type) => page.getByRole("button", { name: NAMES[type], exact: true });

/** A point of the screen, as `drag` takes it, over the middle of a piece's cells. */
async function over(page, x, y, size) {
  const a = await cell(page, x, y).boundingBox();
  return { x: a.x + (size.cols * a.width) / 2, y: a.y + (size.rows * a.height) / 2 };
}

/**
 * Put a piece on the grid as a player does: drag it to the empty columns at the right, turn and
 * flip it there, then drag it to its place.
 */
async function lay(page, tile) {
  const flat = sizeOf({ type: tile.type, rotation: 0 });
  await inPalette(page, tile.type);
  await drag(page, palette(page, tile.type), await over(page, 9, 1, flat));
  for (let r = 0; r < tile.rotation; r += 90) await touch(page, cell(page, 9, 1));
  if (tile.flip) {
    await tap(page, "Flip");
    await touch(page, cell(page, 9, 1));
    await tap(page, "Flip");
  }
  const size = sizeOf(tile);
  await drag(page, await over(page, 9, 1, size), await over(page, tile.x, tile.y, size));
  await expect(cell(page, tile.x, tile.y)).toHaveAttribute("data-type", tile.type);
}

/** Start the chosen track from the Race screen. */
async function start(page) {
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
}

/**
 * Drive the race on the screen to its end, along the middle of the road. A track from a link sits
 * in the middle of the grid, `shift` cells to the right of the builder's.
 */
async function finish(page, shift = 0) {
  await skipCountdown(page);
  await page.evaluate(
    ([source, road]) => {
      const make = new Function(`return ${source}`)();
      const race = window.__game.race();
      const drive = make(race, road);
      for (let i = 0; i < 40000 && race.state.phase !== "finished"; i++) race.step(drive());
    },
    [follow.toString(), ROAD.map((p) => ({ x: p.x + shift, y: p.y }))],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

test("build: a lap of the new pieces is dragged, turned and flipped, saved, driven and shared", async ({
  page,
}) => {
  test.slow();
  await open(page);
  await newTrack(page);
  for (const tile of TRACK.tiles) await lay(page, tile);
  await expect(page.locator("#problems")).toContainText("ready to race");
  await expect(page.locator("#manual-race")).toBeEnabled();
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  const codes = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("tabletop-racers:track:"))
      .map((k) => JSON.parse(localStorage.getItem(k) ?? "{}").code),
  );
  expect(codes).toEqual([CODE]);
  await page.evaluate(() => {
    navigator.share = async (data) => void (window.sharedWith = data);
  });
  await tap(page, "More");
  await tap(page, "Share");
  const link = `${new URL(page.url()).origin}/#t=${CODE}`;
  await expect.poll(() => page.evaluate(() => window.sharedWith?.url)).toBe(link);
  await tap(page, "Race");
  await finish(page);
});

test("replace, no room and flip: what a piece does to those round it", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, palette(page, "straight"), cell(page, 3, 2));
  await drag(page, palette(page, "straight"), cell(page, 4, 3));
  await drag(page, palette(page, "wideCurve"), await over(page, 3, 2, { cols: 2, rows: 2 }));
  await expect(page.locator("#grid [data-type]")).toHaveCount(1);
  await expect(cell(page, 3, 2)).toHaveAttribute("data-type", "wideCurve");
  // The whole piece is outlined while its ends lead nowhere.
  await expect(page.locator("#grid [data-problem]")).toHaveCount(4);
  await tap(page, "Flip");
  await touch(page, cell(page, 4, 3));
  await expect(page.locator("#problems")).toHaveText("Turn this piece instead");
  await tap(page, "Flip");

  await drag(page, palette(page, "wideStraight"), await over(page, 7, 2, { cols: 2, rows: 1 }));
  await drag(page, palette(page, "straight"), cell(page, 7, 3));
  await touch(page, cell(page, 8, 2));
  await expect(page.locator("#problems")).toHaveText("No room to turn");
  await expect(cell(page, 7, 2)).toHaveAttribute("data-rotation", "0");
  await tap(page, "Flip");
  await touch(page, cell(page, 7, 2));
  await expect(page.locator("#problems")).toHaveText("This piece looks the same flipped");
});

test("a link to a wide track is added, driven, kept over a reload and drawn", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await pickLaps(page, 1);
  await start(page);
  await finish(page, 2);
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  const best = await page.evaluate(
    (code) => Object.keys(localStorage).some((k) => k.startsWith(`tabletop-racers:best:${code}:`)),
    CODE,
  );
  expect(best).toBe(true);
  await tapId(page, "#change-track");
  await expect(page.locator(`#picker svg[viewBox="2 0 8 8"]`)).toHaveCount(1);
});

test("pictures: the leaderboard and a lobby room draw a wide track in its shape", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await tap(page, "Leaderboard");
  await expect(page.locator(`#board-drawing svg[viewBox="2 0 8 8"]`)).toBeVisible();
  await tap(page, "Back");

  await toHome(page);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-create");
  await expect(room(page)).toBeVisible();
  const name = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("tabletop-racers:track:"))
      .map((k) => JSON.parse(localStorage.getItem(k) ?? "{}").name)
      .pop(),
  );
  await chooseTrack(page, name);
  await confirmLaps(page);
  await expect(page.locator(`#lobby-room svg[viewBox="2 0 8 8"]`)).toBeVisible();
});

test("small phone: the nine pieces, Flip, the grid and the buttons are all on screen", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await newTrack(page);
  await expect(page.locator("#palette [data-piece]")).toHaveCount(12);
  for (const button of await page
    .locator("#palette button:visible, .build-side button:visible")
    .all()) {
    const b = await button.boundingBox();
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(568);
    expect(b.y + b.height).toBeLessThanOrEqual(320);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  expect((await cell(page, 0, 0).boundingBox()).width).toBeGreaterThanOrEqual(24);
  const grid = await page.locator("#grid").boundingBox();
  for (const selector of ["#palette", ".build-side"]) {
    const b = await page.locator(selector).boundingBox();
    expect(b.x + b.width <= grid.x || b.x >= grid.x + grid.width).toBe(true);
  }
});
