// The wide start/finish in the real game (spec 25-04): a link to it is added, driven, kept over a
// reload and drawn.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { centre, spaced } from "../src/game/pieces.js";
import { checkTrack } from "../src/game/track.js";
import { follow } from "../tests/autopilot.js";
import { wideStartLoop } from "../tests/wide.js";
import { hold, pickLaps, ready, skipCountdown, tap, tapId, toHome } from "./helpers.js";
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
