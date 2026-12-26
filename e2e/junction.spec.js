// A split road in the real game (spec 32-12): both next tiles tinted, keeping, linking and racing.
import { expect, test } from "@playwright/test";
import { readCode, writeCode } from "../src/game/code.js";
import { roadLine } from "../src/game/road.js";
import { checkTrack } from "../src/game/track.js";
import { follow } from "../tests/autopilot.js";
import { SPLIT_LAP } from "../tests/junctions.js";
import { open, ready, skipCountdown, tap, tapId, tintTo } from "./helpers.js";

const CODE = String(writeCode(SPLIT_LAP, "laps"));
// Where a link puts it on the table.
const read = readCode(CODE);
if (!read.ok) throw new Error("the code");
const checked = checkTrack(read.track, "laps");
if (!checked.ok) throw new Error("the track");
const firsts = [checked.path[checked.sides[0].split + 1], checked.sides[0].path[0]]
  .map((t) => `${t.x},${t.y}`)
  .sort();
const LINE = roadLine(checked.path, "laps").line.map(({ x, y }) => ({ x, y }));

/** Let the test driver run along the straight way until this piece of the race order is next. */
const driveTo = (page, next) =>
  page.evaluate(
    async ([source, points, wanted]) => {
      const follower = new Function(`return ${source}`)();
      const game = window.__game;
      const pilot = follower(game.race(), points);
      for (let i = 0; i < 2000 && game.race().state.next !== wanted; i++) game.step(pilot());
    },
    [follow.toString(), LINE, next],
  );

const tints = (page) =>
  page.evaluate(() =>
    window.__game
      .scene()
      .tints.map((t) => `${t.x},${t.y}`)
      .sort(),
  );

test("link: a split road races, both first pieces are tinted, and it is kept", async ({ page }) => {
  await open(page);
  await page.goto("about:blank");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await tap(page, "Settings");
  await tintTo(page, 30);
  await tap(page, "Back");
  await tap(page, "Race");
  await skipCountdown(page);
  // The split is next, then both ways' first pieces.
  await driveTo(page, checked.sides[0].split + 1);
  await expect.poll(() => tints(page)).toEqual(firsts);
  expect(await page.evaluate(() => window.__game.nextTiles())).toHaveLength(2);
  await page.reload();
  await ready(page);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});
