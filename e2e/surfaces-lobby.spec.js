// Surfaced tracks in multiplayer (spec 27-10), against the real server.
import { expect, test } from "@playwright/test";
import { checkTrack } from "../src/game/track.js";
import { loops, tapId } from "./helpers.js";
import {
  chooseTrack,
  confirmLaps,
  guest,
  leaveAll,
  phone,
  ready,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const TRACK = loops(32)[31];
const checked = checkTrack(TRACK, "laps");
if (!checked.ok) throw new Error("not a track");
/** A point of the table over the piece at `i` of the race order. */
const over = (i) => ({ x: checked.path[i].x + 0.5, y: checked.path[i].y + 0.5 });
/** TRACK with honey and, further on, cereal. */
const SPILT = {
  ...TRACK,
  spots: [
    { type: "honey-s", ...over(3) },
    { type: "cereal-l", ...over(7) },
  ],
};

/** A host with the surfaced track set for the room, and a guest. */
async function lobby(browser, testInfo, track = SPILT) {
  const first = await phone(browser, testInfo);
  await first.evaluate(
    (track) =>
      localStorage.setItem(
        "tabletop-racers:track:mine",
        JSON.stringify({ version: 6, name: "Sticky Toast", mode: "laps", ...track }),
      ),
    track,
  );
  await first.reload();
  await first.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await tapMultiplayer(first);
  await tapId(first, "#lobby-create");
  await expect(first.locator("#lobby-room")).toBeVisible();
  const code = (await first.locator("#lobby-code-big").textContent()).trim();
  const second = await guest(browser, testInfo, code);
  await chooseTrack(first, "Sticky Toast");
  await confirmLaps(first);
  return { first, second };
}

const scene = (page) => page.evaluate(() => window.__game.scene());

test("room: the others' rooms draw the honey, and their race has it", async ({
  browser,
}, testInfo) => {
  const { first, second } = await lobby(browser, testInfo);
  await expect(second.locator("#room-drawing .item-honey")).toHaveCount(1);
  await settle(second);
  await ready(second);
  await expect(first.locator("#lobby-start")).toBeEnabled();
  await tapId(first, "#lobby-start");
  for (const page of [first, second]) {
    await page.waitForFunction(() => window.__game.race()?.state.phase === "racing");
    expect((await scene(page)).spills).toEqual(["honey"]);
  }

  // Own cereal: a hit on one phone moves only that phone's loops.
  const before = (await scene(second)).things;
  expect((await scene(first)).things).toEqual(before);
  await first.evaluate(() => {
    const [loop] = window.__game.scene().things;
    const { car } = window.__game.race().state;
    Object.assign(car, { x: loop.x, y: loop.y, speed: 2, vx: 2, vy: 0, heading: Math.PI / 2 });
  });
  await expect.poll(async () => (await scene(first)).things).not.toEqual(before);
  expect((await scene(second)).things).toEqual(before);
});

test("room: the others draw a boost track's arrows and race it (spec 28-03)", async ({
  browser,
}, testInfo) => {
  const boosted = {
    ...TRACK,
    tiles: TRACK.tiles.map((t) => (checked.path.indexOf(t) === 3 ? { ...t, item: "boost" } : t)),
  };
  const { first, second } = await lobby(browser, testInfo, boosted);
  await expect(second.locator("#room-drawing .item-boost")).toHaveCount(1);
  await settle(second);
  await ready(second);
  await expect(first.locator("#lobby-start")).toBeEnabled();
  await tapId(first, "#lobby-start");
  for (const page of [first, second]) {
    await page.waitForFunction(() => window.__game.race()?.state.phase === "racing");
    expect((await scene(page)).spills).toEqual(["boost"]);
  }
});

test("an open track with random boosts: both phones see the boost in one place (spec 30-08)", async ({
  browser,
}, testInfo) => {
  const { first, second } = await lobby(browser, testInfo, { ...TRACK, open: true, boosts: true });
  await settle(second);
  await ready(second);
  await expect(first.locator("#lobby-start")).toBeEnabled();
  await tapId(first, "#lobby-start");
  for (const page of [first, second]) {
    await page.waitForFunction(() => window.__game.race()?.state.phase === "racing");
    expect((await scene(page)).road).toBe(false);
  }
  // The first one comes 5 s after Go and stays 6 s.
  const seen = [];
  for (const page of [first, second]) {
    await page.waitForFunction(() => window.__game.scene().pickup !== null, null, {
      timeout: 15_000,
    });
    const { x, y } = (await scene(page)).pickup;
    seen.push({ x, y });
  }
  expect(seen[0]).toEqual(seen[1]);
});
