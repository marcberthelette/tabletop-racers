// A cross in the real game (specs 32-08 and 32-09): racing it, keeping it and building it.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { withGates } from "../src/game/gates.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { autopilot } from "../tests/autopilot.js";
import { EIGHT } from "../tests/crosses.js";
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

// A gate where each pass leads into the cross (spec 36-01: places 5 and 13).
const checked = checkTrack(EIGHT, "laps");
if (!checked.ok) throw new Error("the track");
const PASSES = [5, 13];
const CODE = String(writeCode(EIGHT, "laps"));
const LINK = `${CODE}.${writeLayers(withGates(EIGHT, checked, PASSES), "laps")}`;

/** Let the test driver run until this place, or the line, is the one awaited; give what is drawn. */
const driveTo = (page, place) =>
  page.evaluate(
    async ([source, wanted]) => {
      const pilot = new Function(`return ${source}`)();
      const game = window.__game;
      const awaited = () => game.scene().gates.find((g) => g.colour === "next")?.place;
      const frame = () => new Promise((done) => requestAnimationFrame(() => done(undefined)));
      for (let i = 0; i < 2000 && awaited() !== wanted; i++) {
        game.step(pilot(game.race()));
        if (i % 5 === 4) await frame();
      }
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      return game.scene().gates.filter((g) => g.colour === "next");
    },
    [autopilot.toString(), place],
  );

test("race, link and keep: an eight from a link is raced, a gate on each pass of the cross", async ({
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
  const passes = await page.evaluate(() =>
    window.__game.race().path.flatMap((t, i) => (t.type === "cross" ? [i] : [])),
  );
  expect(passes).toEqual(PASSES);
  // Each pass's gate is orange in its turn, then the line's.
  expect(await driveTo(page, 5)).toEqual([{ place: 5, colour: "next" }]);
  expect(await driveTo(page, 13)).toEqual([{ place: 13, colour: "next" }]);
  expect(await driveTo(page, 0)).toEqual([{ place: 0, colour: "next", finish: true }]);

  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const line = (page) => page.locator("#problems");
const palette = (page, name) => page.getByRole("button", { name, exact: true });

test("build: a cross dragged into an eight races, and a tap leaves it", async ({ page }) => {
  await open(page);
  const tiles = EIGHT.tiles.filter((t) => t.type !== "cross");
  await page.evaluate((list) => {
    localStorage.setItem(
      "tabletop-racers:track:eight",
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
  await drag(page, palette(page, "Cross"), cell(page, 3, 3));
  await expect(cell(page, 3, 3)).toHaveAttribute("data-type", "cross");
  await expect(page.locator("#manual-race")).toBeEnabled();

  // A tap leaves it: the one step to undo is still the drop.
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toContainText("ready to race");
  await tapId(page, "#build-undo");
  await expect(cell(page, 3, 3)).not.toHaveAttribute("data-type", "cross");
  await tapId(page, "#build-redo");

  await tap(page, "Waypoints");
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toHaveText("A cross is always a waypoint");
  await tapId(page, "#tool-back");
  await tap(page, "Flip");
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toHaveText("This piece looks the same flipped");
  await tap(page, "Flip");
  await tapId(page, "#manual-race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("step by step: a cross is offered, and the road goes on past it", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await newTrack(page);
  await tapId(page, "#build-steps");
  await touch(page, cell(page, 4, 3));
  // A tap right after a piece lands is ignored (spec 26-03).
  await page.waitForTimeout(350);
  await page.getByRole("button", { name: "Cross ahead", exact: true }).dispatchEvent("pointerdown");
  await expect(cell(page, 5, 3)).toHaveAttribute("data-type", "cross");
  await expect(page.locator("#step-car")).toHaveAttribute("data-at", "5,3");
  await expect(page.locator("#grid [data-next]")).toHaveCount(1);
  await expect(cell(page, 6, 3)).toHaveAttribute("data-next", "");
});
