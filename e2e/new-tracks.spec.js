// The eight built-in lap tracks of spec 40-02, in the game as built (the other tests are served
// the older layouts: see scripts/e2e-site.mjs).
import { expect, test } from "@playwright/test";
import { trackId, writeLayers } from "../src/game/layers.js";
import { makeLink } from "../src/game/link.js";
import { writeCode } from "../src/game/code.js";
import { RETIRED_CODES, TRACKS } from "../src/game/tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { hold, pick, race, ready } from "./helpers.js";

test.use({ baseURL: "http://127.0.0.1:4175" });

const LOOPS = TRACKS.filter((t) => t.mode === "laps");
const SHORT = LOOPS[0];
const ID = trackId(SHORT.track, SHORT.mode);

/** Open the game, with any settings kept before. */
async function open(page, hash = "", last) {
  if (last) {
    await page.addInitScript(
      (entry) => localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry)),
      { v: 1, last },
    );
  }
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await hold(page, "landscape");
  await page.goto(`/?test${hash}`);
  await ready(page);
  return problems;
}

test("each of the eight can be chosen and raced", async ({ page }) => {
  const problems = await open(page);
  for (const t of LOOPS) {
    await pick(page, t.name);
    expect(await page.evaluate(() => window.__game.currentTrack().code)).toBe(
      trackId(t.track, t.mode),
    );
  }
  await race(page, LOOPS.at(-1)?.name);
  expect(problems).toEqual([]);
});

test("a finish on one with obstacles keeps its best time and ghost under its id", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, SHORT.name, 1);
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys).toContain(`tabletop-racers:best:${ID}:laps:1`);
  expect(keys).toContain(`tabletop-racers:ghost:${ID}:laps:1`);
  expect(problems).toEqual([]);
});

test("a player who last raced an old built-in track is shown the new one", async ({ page }) => {
  const problems = await open(page, "", {
    code: RETIRED_CODES[0],
    mode: "laps",
    laps: 2,
    name: SHORT.name,
  });
  expect(await page.evaluate(() => window.__game.currentTrack())).toMatchObject({
    code: ID,
    name: SHORT.name,
  });
  expect(problems).toEqual([]);
});

test("a link to a built-in track says the player already has it", async ({ page }) => {
  const layers = writeLayers(SHORT.track, "laps") ?? "";
  const link = makeLink("", String(writeCode(SHORT.track, "laps")), layers);
  const problems = await open(page, link.slice(link.indexOf("#")));
  await expect(page.locator("#menu-message")).toContainText(`You already have ${SHORT.name}`);
  expect(problems).toEqual([]);
});
