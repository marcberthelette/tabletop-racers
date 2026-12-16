import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { TRACKS } from "../src/game/tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { open, pick, race, slide, tap } from "./helpers.js";

/** Best times and ghosts are kept under the track's code (spec 10-03). */
const code = (id) => {
  const t = TRACKS.find((track) => track.id === id);
  return writeCode(t.track, t.mode);
};
const NAMES = [
  "Random",
  "Short loop",
  "Long loop",
  "Egg cup",
  "Butter dish",
  "Jam jar",
  "Toast rack",
  "Cereal bowl",
  "Teapot",
  "A to B",
];
/** The stops of Track name under Loop, then under A to B: each read from the slider's own names. */
const stopNames = async (page) => {
  const out = [];
  for (const type of [0, 1]) {
    await slide(page, "slide-type", type);
    const last = Number(await page.locator("#slide-name").getAttribute("max"));
    for (let i = 0; i <= last; i++) {
      await slide(page, "slide-name", i);
      out.push(await page.locator("#name-value").textContent());
    }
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
const raceIt = async (page) => {
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
};

test("menu list: Random first, the eight loops, then A to B, with Short loop chosen", async ({
  page,
}) => {
  const problems = await open(page);
  expect(await stopNames(page)).toEqual(NAMES);
  await slide(page, "slide-type", 0);
  await slide(page, "slide-name", 1);
  await expect(page.locator("#name-value")).toHaveText("Short loop");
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

test("random picks a loop: its name shows on the finish screen and its times are kept", async ({
  page,
}) => {
  await open(page);
  await pick(page, "Random");
  await expect(page.locator("#go-name")).toHaveText("Random");
  await expect(page.locator("#go-laps")).toHaveText(" · 3 laps");
  await expect(page.getByRole("button", { name: "Edit" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Delete track" })).toBeDisabled();

  // With no last pick the eight loops are in play: floor(0.99 * 8) = 7, the eighth, Teapot.
  await page.evaluate(() => window.__game.fixPick(0.99));
  await raceIt(page);
  expect(await page.evaluate(() => window.__game.picked())).toBe("teapot");
  await finishRace(page);
  await expect(page.locator("#finish-track")).toHaveText("Teapot");
  expect(await keys(page, "tabletop-racers:best:")).toEqual([
    `tabletop-racers:best:${code("teapot")}:laps:3`,
  ]);
  expect(await keys(page, "tabletop-racers:ghost:")).toEqual([
    `tabletop-racers:ghost:${code("teapot")}:laps:3`,
  ]);

  // Race again is the same loop.
  await tap(page, "Race again");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  expect(await page.evaluate(() => window.__game.picked())).toBe("teapot");
  await finishRace(page);
  await expect(page.locator("#finish-track")).toHaveText("Teapot");

  // Back on the menu Random is still chosen, and the next pick is another loop.
  await tap(page, "Menu");
  await expect(page.locator("#name-value")).toHaveText("Random");
  await expect(page.getByRole("button", { name: "Edit" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Copy" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Delete track" })).toBeDisabled();
  await raceIt(page);
  expect(await page.evaluate(() => window.__game.picked())).not.toBe("teapot");
});

test("random keeps the track's times: a faster run than the stored best replaces it", async ({
  page,
}) => {
  await open(page);
  const key = `tabletop-racers:best:${code("toast-rack")}:laps:3`;
  await pick(page, "Random");
  // With no last pick the eight loops are in play: floor(0.7 * 8) = 5, the sixth, Toast rack.
  await page.evaluate(() => window.__game.fixPick(0.7));
  await raceIt(page);
  expect(await page.evaluate(() => window.__game.picked())).toBe("toast-rack");
  await page.evaluate((k) => localStorage.setItem(k, "9999999"), key);
  const before = await page.evaluate((k) => localStorage.getItem(k), key);
  await finishRace(page);
  await expect(page.locator("#new-best")).toBeVisible();
  expect(await page.evaluate((k) => localStorage.getItem(k), key)).not.toBe(before);
});
