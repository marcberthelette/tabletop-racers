// The wide start/finish in the real game (spec 25-04): a link to it is added, driven, kept over a
// reload and drawn.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { centre, sizeOf, spaced } from "../src/game/pieces.js";
import { checkTrack } from "../src/game/track.js";
import { follow } from "../tests/autopilot.js";
import { wideStartLoop } from "../tests/wide.js";
import {
  confirmSave,
  drag,
  hold,
  newTrack,
  open,
  openBuilder,
  openInBuilder,
  openSave,
  pickLaps,
  ready,
  skipCountdown,
  tap,
  tapId,
  toHome,
  touch,
} from "./helpers.js";
import { API, chooseTrack, confirmLaps, room, tapMultiplayer } from "./lobby-helpers.js";

const TRACK = wideStartLoop(0);
const CODE = String(writeCode(TRACK, "laps"));
const checked = checkTrack(TRACK, "laps");
if (!checked.ok) throw new Error("the test lap is not a lap");
/** The middle of the road all round, where a track from a link sits: 3 right and 1 down. */
const ROAD = checked.path.flatMap((tile, i) => {
  const forward = checked.links[i].in?.dir === (2 + tile.rotation / 90) % 4;
  const list = centre(tile);
  if (!forward) list.reverse();
  return spaced(list, 0.1).map((p) => ({ x: p.x + 3, y: p.y + 1 }));
});
/** The box the track's picture is cropped to. */
const PICTURE = 'svg[viewBox="3 1 5 5"]';

test("a link to a wide start track is added, driven, kept over a reload and drawn", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await pickLaps(page, 1);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  await page.evaluate(
    ([source, road]) => {
      const make = new Function(`return ${source}`)();
      const race = window.__game.race();
      const drive = make(race, road);
      for (let i = 0; i < 40000 && race.state.phase !== "finished"; i++) race.step(drive());
    },
    [follow.toString(), ROAD],
  );
  await expect(page.locator("#finish")).toBeVisible();
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await tapId(page, "#change-track");
  await expect(page.locator(`#picker ${PICTURE}`)).toHaveCount(1);
});

test("a lobby room takes a wide start track and draws it", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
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
  await expect(page.locator(`#lobby-room ${PICTURE}`)).toBeVisible();
});

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const NAMES = {
  straight: "Straight",
  curve: "Curve",
  startFinish: "Start/finish",
  wideStraight: "Wide road",
  wideCurve: "Wide bend",
  wideStartFinish: "Wide start/finish",
  widen: "Widening",
  outerTurn: "Outer turn",
  innerTurn: "Inner turn",
};
const piece = (page, type) => page.getByRole("button", { name: NAMES[type], exact: true });

/** A point of the screen, as `drag` takes it, over the middle of a piece's cells. */
async function over(page, x, y, size) {
  const a = await cell(page, x, y).boundingBox();
  return { x: a.x + (size.cols * a.width) / 2, y: a.y + (size.rows * a.height) / 2 };
}

/** Drag a piece to the empty columns at the right, turn and flip it there, then to its place. */
async function lay(page, tile) {
  const flat = sizeOf({ type: tile.type, rotation: 0 });
  await drag(page, piece(page, tile.type), await over(page, 9, 1, flat));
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

test("build: a lap with the wide start is dragged from the palette, saved and shared", async ({
  page,
}) => {
  test.slow();
  await open(page);
  await newTrack(page);
  for (const tile of TRACK.tiles) await lay(page, tile);
  await expect(page.locator("#build-race")).toBeEnabled();
  const wide = TRACK.tiles.find((t) => t.type === "wideStartFinish");
  await tap(page, "Flip");
  await touch(page, cell(page, wide.x, wide.y));
  await expect(page.locator("#problems")).toHaveText("This piece looks the same flipped");
  await tap(page, "Flip");
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  await page.evaluate(() => {
    navigator.share = async (data) => void (window.sharedWith = data);
  });
  await tap(page, "More");
  await tap(page, "Share");
  await expect
    .poll(() => page.evaluate(() => window.sharedWith?.url))
    .toBe(`${new URL(page.url()).origin}/#t=${CODE}`);
});

test("gone: no start or finish piece is offered, and an old one still turns, moves and goes", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  for (const name of ["Start", "Finish"]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  }
  await page.evaluate(() => {
    const tiles = [{ x: 2, y: 2, type: "start", rotation: 0 }];
    localStorage.setItem(
      "tabletop-racers:track:old",
      JSON.stringify({ version: 2, name: "Sticky Toast", mode: "laps", cols: 12, rows: 8, tiles }),
    );
  });
  await page.reload();
  await ready(page);
  await toHome(page);
  await openBuilder(page);
  await openInBuilder(page, "Sticky Toast");
  await expect(cell(page, 2, 2)).toHaveAttribute("data-type", "start");
  await touch(page, cell(page, 2, 2));
  await expect(cell(page, 2, 2)).toHaveAttribute("data-rotation", "90");
  await drag(page, cell(page, 2, 2), cell(page, 5, 4));
  await expect(cell(page, 5, 4)).toHaveAttribute("data-type", "start");
  await drag(
    page,
    cell(page, 5, 4),
    await piece(page, "straight")
      .boundingBox()
      .then((b) => ({
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
      })),
  );
  await expect(page.locator("#grid [data-type]")).toHaveCount(0);
});

test("small phone: nine pieces, the last place empty, all on screen", async ({ page }) => {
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
  // The wide start sits beside the narrow one, and nothing fills the ninth piece's row.
  const narrow = await piece(page, "startFinish").boundingBox();
  const wide = await piece(page, "wideStartFinish").boundingBox();
  expect(wide.y).toBe(narrow.y);
  const last = await piece(page, "innerTurn").boundingBox();
  const flip = await page.locator("#build-flip").boundingBox();
  expect(flip.y).toBeGreaterThan(last.y + last.height - 1);
  expect((await cell(page, 0, 0).boundingBox()).width).toBeGreaterThanOrEqual(24);
});
