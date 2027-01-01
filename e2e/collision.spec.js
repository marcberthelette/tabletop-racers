// Collision against the computer (spec 23-02).
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { open, race, ready, tapId } from "./helpers.js";

const KEY = `${writeCode(SHORT_LOOP, "laps")}:laps:1`;
const BEST = `tabletop-racers:best:${KEY}`;
const GHOST = `tabletop-racers:ghost:${KEY}`;
const SLOW = "99999";

/** The game with these settings, and a slow best already stored. */
async function withSettings(page, settings) {
  await page.addInitScript(
    ([entry, key, time]) => {
      localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry));
      localStorage.setItem(key, time);
    },
    [{ v: 1, ...settings }, BEST, SLOW],
  );
  await open(page);
}
const item = (page, key) => page.evaluate((k) => localStorage.getItem(k), key);

/** Once racing, park the player just ahead of the computer car, overlapping, and take a step. */
async function overlap(page) {
  return page.evaluate(() => {
    const game = window.__game;
    const r = game.race();
    for (let i = 0; i < 6000 && r.state.phase === "countdown"; i++) game.step(null);
    game.step(null);
    const other = () => game.computer()[0];
    const { x, y, heading } = other();
    const [fx, fy] = [Math.sin(heading), -Math.cos(heading)];
    game.put(0, { x: x + 0.2 * fx, y: y + 0.2 * fy, heading, speed: 0, vx: 0, vy: 0 });
    game.step(null);
    const me = game.state();
    return Math.hypot(me.x - other().x, me.y - other().y);
  });
}

/** Drive to the finish. */
async function finish(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 6000 && r.state.phase === "countdown"; i++) window.__game.step(null);
    for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

test("Collision is Off at first, and On stays after a reload", async ({ page }) => {
  await open(page);
  const openAgainst = async () => {
    await page.waitForFunction(() => !window.__game.guarded());
    await tapId(page, "#open-against");
    await page.waitForFunction(() => !window.__game.guarded());
  };
  const chosen = page.locator('#against [data-collision][aria-pressed="true"]');
  await openAgainst();
  await expect(chosen).toHaveText("Off");
  await tapId(page, '#against [data-collision="on"]');
  await expect(chosen).toHaveText("On");
  await page.reload();
  await ready(page);
  await openAgainst();
  await expect(chosen).toHaveText("On");
});

test("driving into a computer car moves both apart", async ({ page }) => {
  await withSettings(page, { opponents: 1, collision: true });
  await race(page);
  expect(await overlap(page)).toBeGreaterThan(0.3);
});

test("with collision off they pass through each other", async ({ page }) => {
  await withSettings(page, { opponents: 1, collision: false });
  await race(page);
  expect(await overlap(page)).toBeLessThan(0.21);
});

test("with no computer car a best and its ghost are saved as before", async ({ page }) => {
  await withSettings(page, { opponents: 0, collision: true });
  await race(page, "Short loop", 1);
  await finish(page);
  expect(Number(await item(page, BEST))).toBeLessThan(Number(SLOW));
  expect(await item(page, GHOST)).not.toBeNull();
  await expect(page.locator("#new-best")).toBeVisible();
  await expect(page.locator("#finish-collision")).toBeHidden();
});

test("with a computer car no time is saved, and the finish panel says so", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await withSettings(page, { opponents: 1, collision: true });
  await race(page, "Short loop", 1);
  await finish(page);
  expect(await item(page, BEST)).toBe(SLOW);
  expect(await item(page, GHOST)).toBeNull();
  await expect(page.locator("#new-best")).toBeHidden();
  await expect(page.locator("#finish-collision")).toHaveText("Collision on: time not saved");
  await expect(page.locator("#finish-best dd")).toHaveText("27:46.65");
  for (const id of ["#finish-collision", "#again", "#finish [data-to-menu]"]) {
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
});

/**
 * Run the player into the back of the computer car at 1 tile a second: the speed it is given, and
 * the steps its tyres stay loose. Read in the same call: a slow page runs its own idle steps
 * between two calls.
 */
async function shove(page) {
  return page.evaluate(() => {
    const game = window.__game;
    const r = game.race();
    for (let i = 0; i < 6000 && r.state.phase === "countdown"; i++) game.step(null);
    game.step(null);
    const { x, y, heading, vx, vy } = game.computer()[0];
    const [fx, fy] = [Math.sin(heading), -Math.cos(heading)];
    const speed = vx * fx + vy * fy + 1;
    const pose = { heading, speed, vx: speed * fx, vy: speed * fy };
    game.put(0, { x: x - 0.3 * fx, y: y - 0.3 * fy, ...pose });
    game.step(null);
    const other = game.computer()[0];
    return { speed: other.vx * fx + other.vy * fy, skid: other.skid };
  });
}

for (const [hits, least, most] of [
  ["light", 0.5, 1],
  ["strong", 1.8, 3],
]) {
  test(`${hits} hits throw the computer car at the speed chosen`, async ({ page }) => {
    await withSettings(page, { opponents: 1, collision: true, hits });
    await race(page);
    const { speed: given } = await shove(page);
    expect(given).toBeGreaterThan(least);
    expect(given).toBeLessThan(most);
  });
}

test("Hits is Normal at first, and Strong stays after a reload", async ({ page }) => {
  await open(page);
  const openAgainst = async () => {
    await page.waitForFunction(() => !window.__game.guarded());
    await tapId(page, "#open-against");
    await page.waitForFunction(() => !window.__game.guarded());
  };
  const chosen = page.locator('#against [data-hits][aria-pressed="true"]');
  await openAgainst();
  await expect(chosen).toHaveText("Normal");
  await tapId(page, '#against [data-hits="strong"]');
  await expect(chosen).toHaveText("Strong");
  await page.reload();
  await ready(page);
  await openAgainst();
  await expect(chosen).toHaveText("Strong");
});

test("Long skid loosens the computer car's tyres when it is knocked", async ({ page }) => {
  await withSettings(page, { opponents: 1, collision: true, skid: "long" });
  await race(page);
  const { skid } = await shove(page);
  expect(skid).toBeGreaterThan(40);
});

test("Skid is None at first, and Long stays after a reload", async ({ page }) => {
  await open(page);
  const openAgainst = async () => {
    await page.waitForFunction(() => !window.__game.guarded());
    await tapId(page, "#open-against");
    await page.waitForFunction(() => !window.__game.guarded());
  };
  const chosen = page.locator('#against [data-skid][aria-pressed="true"]');
  await openAgainst();
  await expect(chosen).toHaveText("None");
  await tapId(page, '#against [data-skid="long"]');
  await expect(chosen).toHaveText("Long");
  await page.reload();
  await ready(page);
  await openAgainst();
  await expect(chosen).toHaveText("Long");
});
