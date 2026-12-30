// Track themes (spec 37-03): the table drawn from the theme kept on the phone, its files fetched only
// when needed, and the breakfast table when they cannot be.
import { expect, test } from "@playwright/test";
import { themedWorld } from "../src/game/worlds.js";
import { autopilot } from "../tests/autopilot.js";
import { open, openBuilder, race, ready, skipCountdown, tap } from "./helpers.js";

const SETTINGS = "tabletop-racers:settings";
const PIXEL = themedWorld("pixel");
const scene = (page) => page.evaluate(() => window.__game.scene());
const kept = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SETTINGS);

/** The world art the page has asked for, by theme folder. */
function asked(page) {
  const folders = new Set();
  page.on("request", (request) => {
    const found = /\/assets\/worlds\/([^/]+)\//.exec(request.url());
    if (found) folders.add(found[1]);
  });
  return folders;
}

/** Keep a theme on the phone, then load the game again, as a player's phone has it. */
async function openWith(page, theme) {
  await open(page);
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    [SETTINGS, { v: 1, theme }],
  );
  await page.reload();
  await ready(page);
}

/** Drive the race on screen to its end and give the time, in steps. */
const finish = (page) =>
  page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    return { steps: r.state.steps, car: r.state.car };
  }, autopilot.toString());

test("themed race: the floor and table are the theme's, and the next load asks for it", async ({
  page,
}) => {
  await openWith(page, "pixel");
  const folders = asked(page);
  await page.reload();
  await ready(page);
  await race(page);
  await skipCountdown(page);
  const now = await scene(page);
  expect(now.tableColour).toBe(PIXEL.colours.table);
  expect(now.floorColour).toBe(PIXEL.colours.floor);
  expect([...folders].sort()).toEqual(["breakfast", "pixel"]);
});

test("same race: the same driving gives the same time and place in another theme", async ({
  page,
}) => {
  await openWith(page, "classic");
  await race(page, "Short loop", 1);
  const classic = await finish(page);
  await openWith(page, "pixel");
  await race(page, "Short loop", 1);
  expect(await finish(page)).toEqual(classic);
});

test("builder: its pieces and pictures use the theme's colours", async ({ page }) => {
  await openWith(page, "pixel");
  await tap(page, "Back");
  await openBuilder(page);
  const table = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue("--table"),
  );
  expect(table).toBe(`#${PIXEL.colours.table.toString(16)}`);
});

test("only when needed: Classic asks for no themed file", async ({ page }) => {
  const folders = asked(page);
  await open(page);
  await race(page);
  await skipCountdown(page);
  expect([...folders]).toEqual(["breakfast"]);
});

test("failed load: the game plays on the breakfast table and keeps the choice", async ({
  page,
}) => {
  await page.route("**/assets/worlds/pixel/**", (route) => route.abort());
  await openWith(page, "pixel");
  await race(page);
  await skipCountdown(page);
  expect((await scene(page)).tableColour).toBe(themedWorld("classic").colours.table);
  expect((await kept(page)).theme).toBe("pixel");
});
