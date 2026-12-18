import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { TRACKS } from "../src/game/tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, slide } from "./helpers.js";

/** Best times and ghosts are kept under the track's code (spec 10-03). */
const code = (id) => {
  const t = TRACKS.find((track) => track.id === id);
  return writeCode(t.track, t.mode);
};
const NAMES = [
  "Short loop",
  "Long loop",
  "Egg cup",
  "Butter dish",
  "Jam jar",
  "Toast rack",
  "Cereal bowl",
  "Teapot",
];
/** The stops of Track name: each read from the slider's own names. */
const stopNames = async (page) => {
  const out = [];
  const last = Number(await page.locator("#slide-name").getAttribute("max"));
  for (let i = 0; i <= last; i++) {
    await slide(page, "slide-name", i);
    out.push(await page.locator("#name-value").textContent());
  }
  return out;
};
const keys = (page, prefix) =>
  page.evaluate((p) => Object.keys(localStorage).filter((k) => k.startsWith(p)), prefix);

/** Finish the race on screen at once with the test driver. */
async function finishRace(page) {
  await page.evaluate(() => {
    while (window.__game.race().state.phase === "countdown") window.__game.step(null);
  });
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}
test("menu list: the eight loops, Short loop first and chosen; no Random and no A to B", async ({
  page,
}) => {
  const problems = await open(page);
  await expect(page.locator("#name-value")).toHaveText("Short loop");
  expect(await stopNames(page)).toEqual(NAMES);
  expect(problems).toEqual([]);
});

test("race a new loop: Jam jar with 2 laps keeps a best time and a ghost for Jam jar", async ({
  page,
}) => {
  await open(page);
  await race(page, "Jam jar", 2);
  await finishRace(page);
  await expect(page.locator("#finish-track")).toHaveText("Jam jar");
  expect(await keys(page, "tabletop-racers:best:")).toEqual([
    `tabletop-racers:best:${code("jam-jar")}:laps:2`,
  ]);
  expect(await keys(page, "tabletop-racers:ghost:")).toEqual([
    `tabletop-racers:ghost:${code("jam-jar")}:laps:2`,
  ]);
});
