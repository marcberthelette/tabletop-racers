// A split road in the real game (spec 32-12): both next gates orange, keeping, linking and racing.
import { expect, test } from "@playwright/test";
import { readCode, writeCode } from "../src/game/code.js";
import { roadLine } from "../src/game/road.js";
import { checkTrack } from "../src/game/track.js";
import { follow } from "../tests/autopilot.js";
import { SPLIT_LAP } from "../tests/junctions.js";
import {
  drag,
  open,
  pick,
  ready,
  skipCountdown,
  tap,
  tapId,
  toBuilder,
  touch,
  inPalette,
} from "./helpers.js";

const CODE = String(writeCode(SPLIT_LAP, "laps"));
// Where a link puts it on the table.
const read = readCode(CODE);
if (!read.ok) throw new Error("the code");
const checked = checkTrack(read.track, "laps");
if (!checked.ok) throw new Error("the track");
const LINE = roadLine(checked.path, "laps").line.map(({ x, y }) => ({ x, y }));

/** Let the test driver run along the straight way until a gate has counted. */
const passOne = (page) =>
  page.evaluate(
    async ([source, points]) => {
      const follower = new Function(`return ${source}`)();
      const game = window.__game;
      const pilot = follower(game.race(), points);
      const passed = () => JSON.stringify(game.race().state.passed);
      const before = passed();
      for (let i = 0; i < 2000 && passed() === before; i++) game.step(pilot());
    },
    [follow.toString(), LINE],
  );

const orange = (page) =>
  page.evaluate(() =>
    window.__game
      .scene()
      .gates.filter((g) => g.colour === "next")
      .map((g) => g.place),
  );

test("link: a split road races, a gate on each way is orange, and it is kept", async ({ page }) => {
  await open(page);
  await page.goto("about:blank");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await tap(page, "Race");
  await skipCountdown(page);
  await passOne(page);
  // The default gates of the split lap: after the first, one on each way.
  await expect.poll(() => orange(page)).toEqual([8, 16]);
  await page.reload();
  await ready(page);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});

const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);

test("build: two junctions placed by hand race, one flips, and step by step is off", async ({
  page,
}) => {
  await open(page);
  const tiles = SPLIT_LAP.tiles.filter((t) => t.type !== "junction");
  await page.evaluate((list) => {
    localStorage.setItem(
      "tabletop-racers:track:split",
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
  await inPalette(page, "junction");
  const palette = page.getByRole("button", { name: "Junction", exact: true });
  await drag(page, palette, cell(page, 3, 4));
  await touch(page, cell(page, 3, 4));
  await drag(page, palette, cell(page, 6, 4));
  for (let i = 0; i < 3; i++) {
    // A tap right after another is ignored.
    await page.waitForTimeout(350);
    await touch(page, cell(page, 6, 4));
  }
  await expect(page.locator("#manual-race")).toBeDisabled();

  const side = cell(page, 6, 4).locator("svg g[transform*='scale(-1 1)']");
  await expect(side).toHaveCount(0);
  await tap(page, "Flip");
  await touch(page, cell(page, 6, 4));
  await expect(side).toHaveCount(1);
  await tap(page, "Flip");
  await expect(page.locator("#manual-race")).toBeEnabled();

  await tap(page, "Waypoints");
  await touch(page, cell(page, 3, 4));
  await expect(page.locator("#problems")).toHaveText("A junction is always a waypoint");
  await tapId(page, "#tool-back");

  await tap(page, "More");
  const steps = page.locator("#build-steps");
  await expect(steps).toBeDisabled();
  await expect(steps).toHaveText("Step by step cannot build split roads");
  await tapId(page, "#more-close");

  await tapId(page, "#manual-race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});
