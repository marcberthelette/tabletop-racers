// The gates in a race (spec 36-06).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { withGates } from "../src/game/gates.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { lay } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { hold, open, race, ready, skipCountdown, tap, tapId } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());
const gates = async (page) => (await scene(page)).gates;
const orange = async (page) =>
  (await gates(page)).filter((g) => g.colour === "next").map((g) => (g.finish ? "line" : g.place));
/** Drive until the race waits for something else. */
const passOne = (page) =>
  page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const game = window.__game;
    const passed = () => JSON.stringify(game.race().state.passed);
    const before = passed();
    for (let i = 0; i < 4000 && passed() === before; i++) {
      game.step(pilot(game.race()));
    }
  }, autopilot.toString());

test("Short loop: gates and the banner; only the next is orange, at last the finish", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, "Short loop", 1);
  await expect.poll(() => orange(page)).toEqual([4]);
  expect(await gates(page)).toEqual([
    { place: 4, colour: "next" },
    { place: 8, colour: "other" },
    { place: 12, colour: "other" },
    { place: 16, colour: "other" },
    { place: 0, colour: "finish", finish: true },
  ]);
  const { layers } = await scene(page);
  // Their lines lie under the car; posts and bars stand over it.
  expect(layers.indexOf("gate-ground")).toBeLessThan(layers.indexOf("car"));
  expect(layers.indexOf("gates")).toBeGreaterThan(layers.indexOf("car"));
  await skipCountdown(page);
  for (const next of [8, 12, 16, "line"]) {
    await passOne(page);
    await expect.poll(() => orange(page)).toEqual([next]);
  }
  expect(problems).toEqual([]);
});

test("Settings has no Next tile row, and a kept value of it is ignored", async ({ page }) => {
  const problems = await open(page);
  await page.evaluate(() =>
    localStorage.setItem("tabletop-racers:settings", JSON.stringify({ v: 1, nextTile: 30 })),
  );
  await page.reload();
  await ready(page);
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await expect(page.locator("#tint-row")).toHaveCount(0);
  await expect(page.locator("#settings")).not.toContainText("Next tile");
  expect(problems).toEqual([]);
});

// A Large table filled by a road going up and down, with a gate on every seam.
const ROUTE = `${"N".repeat(5)}${`E${"S".repeat(8)}E${"N".repeat(8)}`.repeat(7)}E${"S".repeat(9)}${"W".repeat(15)}${"N".repeat(4)}`;
const LARGE = lay(16, 10, { x: 0, y: 5 }, ROUTE, "laps");
const checked = checkTrack(LARGE, "laps");
if (!checked.ok) throw new Error("not a track");
const EVERY = Array.from({ length: LARGE.tiles.length - 1 }, (_, i) => i + 1);
const LINK = `${writeCode(LARGE, "laps")}.${writeLayers(withGates(LARGE, checked, EVERY), "laps")}`;

/** Frames drawn in 2 seconds of driving, with the gates shown or hidden. */
const drawn = (page, shown) =>
  page.evaluate(
    async ([source, on]) => {
      const pilot = new Function(`return ${source}`)();
      const game = window.__game;
      game.showGates(on);
      const before = game.frames();
      const end = performance.now() + 2000;
      while (performance.now() < end) {
        await new Promise((done) => requestAnimationFrame(() => done(undefined)));
        game.step(pilot(game.race()));
      }
      return game.frames() - before;
    },
    [autopilot.toString(), shown],
  );

// The test browser draws in software, where the pixels of a dense screen are most of a frame's cost
// and a phone's graphics chip is not measured. At one pixel a point the gates' own cost shows.
test.use({ deviceScaleFactor: 1 });

/** The most frames the gates may cost, as a share (spec 36-06, raised by the owner in issue 570). */
const GATE_COST = 0.2;

test("a gate on every seam of a Large track costs at most 20% of the frames", async ({
  page,
  browserName,
}) => {
  // The owner's choice (spec 36-06): CI's WebKit draws without a graphics chip, where it lost
  // 13–24% of frames to the gates. It is measured on Android only, on the box's graphics card.
  test.skip(browserName === "webkit", "measured on Android only");
  await hold(page, "landscape");
  await page.goto(`/?test#t=${LINK}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  expect((await gates(page)).length).toBe(EVERY.length + 1);
  // The best of three each, taken in turn, so a busy machine does not decide it.
  const best = { shown: 0, hidden: 0 };
  for (let i = 0; i < 3; i++) {
    best.hidden = Math.max(best.hidden, await drawn(page, false));
    best.shown = Math.max(best.shown, await drawn(page, true));
  }
  expect(best.shown).toBeGreaterThanOrEqual(best.hidden * (1 - GATE_COST));
});
