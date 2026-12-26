// A cross in the real game (specs 32-08 and 32-09): racing it, keeping it and building it.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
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
  tintTo,
  toBuilder,
  touch,
} from "./helpers.js";

const CODE = String(writeCode(EIGHT, "laps"));

/** Let the test driver run until this piece of the race order is next. */
const driveTo = (page, next) =>
  page.evaluate(
    async ([source, wanted]) => {
      const pilot = new Function(`return ${source}`)();
      const game = window.__game;
      for (let i = 0; i < 2000 && game.race().state.next !== wanted; i++) {
        game.step(pilot(game.race()));
      }
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const piece = game.race().path[game.race().state.next];
      return { type: piece?.type, tint: game.scene().tint };
    },
    [autopilot.toString(), next],
  );

test("race, link and keep: an eight from a link is raced, the cross tinted when it is next", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);

  await tap(page, "Settings");
  await tintTo(page, 30);
  await tap(page, "Back");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  const passes = await page.evaluate(() =>
    window.__game.race().path.flatMap((t, i) => (t.type === "cross" ? [i] : [])),
  );
  expect(passes).toHaveLength(2);
  for (const pass of passes) {
    const at = await driveTo(page, pass);
    expect(at.type).toBe("cross");
    const cross = await page.evaluate((i) => window.__game.race().path[i], pass);
    expect(at.tint).toMatchObject({ x: cross.x, y: cross.y });
  }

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
  await expect(page.locator("#build-race")).toBeEnabled();

  // A tap leaves it: the one step to undo is still the drop.
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toContainText("ready to race");
  await tapId(page, "#build-undo");
  await expect(cell(page, 3, 3)).not.toHaveAttribute("data-type", "cross");
  await tapId(page, "#build-redo");

  await tap(page, "Waypoints");
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toHaveText("A cross is always a waypoint");
  await tap(page, "Waypoints");
  await tap(page, "Flip");
  await touch(page, cell(page, 3, 3));
  await expect(line(page)).toHaveText("This piece looks the same flipped");
  await tap(page, "Flip");
  await tapId(page, "#build-race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

test("step by step: a cross is offered, and the road goes on past it", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await newTrack(page);
  await tap(page, "More");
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
