// The grid against the computer (spec 23-06): the Start choice and where the cars stand.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { writeLayers } from "../src/game/layers.js";
import { checkTrack } from "../src/game/track.js";
import { autopilot } from "../tests/autopilot.js";
import { KITCHEN, hold, open, race, ready, tapId, toRace, wait } from "./helpers.js";

/** The game with a start choice stored. */
async function withStart(page, start, opponents = 3) {
  await page.addInitScript(
    (entry) => localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry)),
    { v: 1, opponents, start },
  );
  await open(page);
}
/** How far the player is ahead of each computer car, along the way the player faces, in tiles. */
const ahead = (page) =>
  page.evaluate(() => {
    const me = window.__game.state();
    return window.__game
      .opponents()
      .map((o) => (me.x - o.x) * Math.sin(me.heading) - (me.y - o.y) * Math.cos(me.heading));
  });
const playing = (page, count = 3) =>
  expect.poll(() => page.evaluate(() => window.__game.opponents().length)).toBe(count);
async function openAgainst(page) {
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#open-against");
  await expect(page.locator("#against")).toBeVisible();
  await page.waitForFunction(() => !window.__game.guarded());
}
const chosen = (page) => page.locator('#against [data-start][aria-pressed="true"]');
async function restart(page) {
  await tapId(page, "#pause");
  await tapId(page, "#restart");
  await tapId(page, "#confirm-ok");
  await wait(page);
}

test("Start is Front at first, and Back stays after a reload", async ({ page }) => {
  await open(page);
  await openAgainst(page);
  await expect(chosen(page)).toHaveText("Front");
  await tapId(page, '#against [data-start="back"]');
  await expect(chosen(page)).toHaveText("Back");
  await page.reload();
  await ready(page);
  await openAgainst(page);
  await expect(chosen(page)).toHaveText("Back");
});

test("Front: the player is ahead of all three computer cars", async ({ page }) => {
  await withStart(page, "front");
  await race(page);
  await playing(page);
  for (const d of await ahead(page)) expect(d).toBeGreaterThan(0.1);
});

test("Back: the player is behind all three computer cars", async ({ page }) => {
  await withStart(page, "back");
  await race(page);
  await playing(page);
  for (const d of await ahead(page)) expect(d).toBeLessThan(-0.1);
});

test("Random: the player takes the drawn place, and Restart draws again", async ({ page }) => {
  await withStart(page, "random");
  await toRace(page);
  await page.evaluate(() => window.__game.useDraw(0.99));
  await race(page);
  await playing(page);
  for (const d of await ahead(page)) expect(d).toBeLessThan(-0.1);
  await page.evaluate(() => window.__game.useDraw(0));
  await restart(page);
  for (const d of await ahead(page)) expect(d).toBeGreaterThan(0.1);
});

test("with no computer car the start is as it was, whatever the choice", async ({ page }) => {
  await withStart(page, "back", 0);
  await race(page);
  const { x, y, tile } = await page.evaluate(() => {
    const car = window.__game.state();
    return { x: car.x, y: car.y, tile: window.__game.race().path[0] };
  });
  expect([x, y]).toEqual([tile.x + 0.5, tile.y + 0.5]);
});

test("a free-lap track puts the player at the front, and no lap is free", async ({ page }) => {
  const checked = checkTrack(KITCHEN, "laps");
  if (!checked.ok) throw new Error("not a track");
  const last = checked.path.length - 1;
  const cut = {
    ...KITCHEN,
    tiles: KITCHEN.tiles.map((t) => {
      const i = checked.path.indexOf(t);
      return i > 0 && i < last ? { ...t, skip: true } : t;
    }),
  };
  await page.addInitScript(() =>
    localStorage.setItem(
      "tabletop-racers:settings",
      JSON.stringify({ v: 1, opponents: 3, start: "back" }),
    ),
  );
  await hold(page, "landscape");
  await page.goto(`/?test#t=${writeCode(KITCHEN, "laps")}.${writeLayers(cut, "laps")}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#menu-message")).toContainText("New track from a link");
  await page.reload();
  await ready(page);
  const name = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("tabletop-racers:track:"));
    return JSON.parse(localStorage.getItem(key ?? "") ?? "{}").name;
  });
  await race(page, name, 1);
  await playing(page);
  for (const d of await ahead(page)) expect(d).toBeGreaterThan(0.1);
  // Drive the road tile by tile, corners not cut: half a loop counts no lap, the whole loop one.
  const laps = await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 6000 && r.state.phase === "countdown"; i++) window.__game.step(null);
    let at = 1;
    const seen = [];
    for (let i = 0; i < 6000 && r.state.phase !== "finished"; i++) {
      const tile = r.path[at % r.path.length];
      const { car } = r.state;
      if (Math.floor(car.x) === tile.x && Math.floor(car.y) === tile.y) {
        at += 1;
        if (at === Math.floor(r.path.length / 2)) seen.push(r.state.lap);
      }
      const road = { mode: "laps", path: r.path, state: { car, next: at % r.path.length } };
      window.__game.step(pilot(road));
    }
    return { halfway: seen, end: r.state.lap, phase: r.state.phase };
  }, autopilot.toString());
  expect(laps).toEqual({ halfway: [0], end: 1, phase: "finished" });
});

test("every choice in Race against and Done can be reached on a short phone", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await openAgainst(page);
  for (const button of await page.locator("#against button:visible").all()) {
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await tapId(page, '#against [data-start="random"]');
  await tapId(page, "#against-done");
  await expect(page.locator("#against")).toBeHidden();
});
