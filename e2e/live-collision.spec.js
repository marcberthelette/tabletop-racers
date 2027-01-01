// Collision in a live race (spec 23-04): two phones against the local server for the room, and a
// fake server to put another car exactly where a test wants it.
import { expect, test } from "@playwright/test";
import { readCode, writeCode } from "../src/game/code.js";
import { gridPose } from "../src/game/grid.js";
import { createRace } from "../src/game/race.js";
import { makeCar } from "../src/game/cars.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { tapId } from "./helpers.js";
import {
  fake,
  guest,
  host,
  leaveAll,
  phone,
  ready,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const CODE = writeCode(SHORT_LOOP, "laps");
// A live race has the track as its code reads, which may sit elsewhere on the table.
const { track } = /** @type {{ track: typeof SHORT_LOOP }} */ (readCode(CODE));
const { path } = createRace({ track, mode: "laps", laps: 1, car: makeCar() });
const phase = (page) => page.evaluate(() => window.__game.race()?.state.phase ?? null);
const racing = (page) =>
  expect.poll(() => phase(page), { timeout: 15_000, intervals: [50] }).toBe("racing");
const where = (page) =>
  page.evaluate(() => {
    const { x, y } = window.__game.state();
    return { x, y };
  });
const apart = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/** A spot well away from the grid for the other car to stand. */
const SPOT = { x: path[4].x + 0.5, y: path[4].y + 0.5 };

/** The room's Collision button, beside Change track, opens the three choices. */
async function openContact(page) {
  await settle(page);
  await tapId(page, "#lobby-collision");
  await expect(page.locator("#room-contact")).toBeVisible();
}

/** A fake server with a lobby of this phone and others, in a race with these room choices. */
async function stage(browser, testInfo, choices = {}, ids = ["boss", "me"]) {
  const members = ids.map((id) => ({ id, name: id, ready: true }));
  const state = {
    type: "state",
    code: "ABCD",
    you: "me",
    host: "boss",
    track: CODE,
    laps: 2,
    phase: "room",
    members,
    ...choices,
  };
  const server = await fake((socket, m) => {
    if (m.type === "join") socket.send(JSON.stringify(state));
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-room")).toBeVisible();
  const start = () => server.send({ type: "start", at: Date.now() + 3200, members: ids });
  return { server, page, start };
}

/**
 * The other car stands at `SPOT`, saying so ten times a second. `stall` keeps sending with its race
 * clock stopped, and `stop` sends no more.
 */
function stand(server) {
  let n = 0;
  let stalled = false;
  const send = () => {
    if (!stalled) n += 6;
    const pos = { x: Math.round(SPOT.x * 100), y: Math.round(SPOT.y * 100), h: 0, f: 100, n };
    server.send({ type: "pos", id: "boss", ...pos });
  };
  const timer = setInterval(send, 100);
  return { stall: () => (stalled = true), stop: () => clearInterval(timer) };
}

/**
 * Drive west into the side of the other car from half a tile east of it, gas held, and answer how
 * far east of it the player's car still is: below zero, it has gone through.
 */
async function driveInto(page) {
  await page.evaluate(
    ([x, y]) =>
      Object.assign(window.__game.race().state.car, {
        x,
        y,
        heading: -Math.PI / 2,
        speed: 0,
        vx: 0,
        vy: 0,
      }),
    [SPOT.x + 0.5, SPOT.y],
  );
  return page.evaluate((spot) => {
    const gas = { left: false, right: false, gas: true, brake: false };
    let nearest = Infinity;
    for (let i = 0; i < 70; i++) {
      window.__game.step(gas);
      nearest = Math.min(nearest, window.__game.state().x - spot);
    }
    return nearest;
  }, SPOT.x);
}

/** A race under way with the other car standing at `SPOT`. */
async function facing(browser, testInfo, choices) {
  const s = await stage(browser, testInfo, choices);
  s.start();
  const other = stand(s.server);
  await racing(s.page);
  await expect.poll(() => s.page.evaluate(() => window.__game.live().others[0]?.solid)).toBe(true);
  return { ...s, other };
}

test("the room shows Collision, Hits and Skid to all; only the host changes them, and the race uses them", async ({
  browser,
}, testInfo) => {
  const { page: a, code } = await host(browser, testInfo);
  const b = await guest(browser, testInfo, code);
  for (const page of [a, b]) {
    await expect(page.locator("#lobby-collision")).toHaveText("Collision: Off");
    // Nothing of it on the left, which is the track's and the suggestions'.
    await expect(page.locator("#room-side [data-room-hits]")).toHaveCount(0);
    await expect(page.locator("#room-contact")).toBeHidden();
    await openContact(page);
  }
  await settle(a);
  await tapId(a, '[data-room-collision="on"]');
  await tapId(a, '[data-room-hits="strong"]');
  await tapId(a, '[data-room-skid="long"]');
  for (const page of [a, b]) {
    await expect(page.locator("#lobby-collision")).toHaveText("Collision: On");
    for (const [name, text] of [
      ["collision", "On"],
      ["hits", "Strong"],
      ["skid", "Long"],
    ]) {
      await expect(page.locator(`[data-room-${name}][aria-pressed="true"]`)).toHaveText(text);
    }
  }
  for (const choice of ['collision="off"', 'hits="light"', 'skid="none"']) {
    await expect(b.locator(`[data-room-${choice}]`)).toBeDisabled();
  }
  for (const page of [a, b]) {
    await settle(page);
    await tapId(page, "#contact-close");
    await expect(page.locator("#room-contact")).toBeHidden();
  }

  await settle(b);
  await ready(b);
  await expect(a.locator("#lobby-start")).toBeEnabled();
  await tapId(a, "#lobby-start");
  for (const page of [a, b]) await racing(page);
  for (const page of [a, b]) {
    expect(await page.evaluate(() => window.__game.contact())).toEqual({
      hits: "strong",
      skid: "long",
    });
  }
  // The grid: two places, a different one for each, and not touching.
  const places = [await where(a), await where(b)];
  const grid = [0, 1].map((place) => gridPose(path, place));
  const order = places.map((p) => grid.findIndex((g) => apart(p, g) < 0.01));
  expect([...order].sort()).toEqual([0, 1]);
});

test("each racer of eight starts at its own place in the order of the start", async ({
  browser,
}, testInfo) => {
  const ids = ["boss", "c", "d", "e", "f", "me", "g", "h"];
  const { page, start } = await stage(browser, testInfo, {}, ids);
  start();
  await expect.poll(() => phase(page)).toBe("countdown");
  expect(apart(await where(page), gridPose(path, 5))).toBeLessThan(0.01);
});

test("collision on: driving into another car pushes the player's own, menu open too", async ({
  browser,
}, testInfo) => {
  const { page, other } = await facing(browser, testInfo, { collision: true });
  expect(await driveInto(page)).toBeGreaterThan(0.1);
  await page.evaluate(
    ([x, y]) => Object.assign(window.__game.race().state.car, { x, y }),
    [path[2].x + 0.5, path[2].y + 0.5],
  );
  await tapId(page, "#pause");
  await expect(page.locator("#paused")).toBeVisible();
  expect(await driveInto(page)).toBeGreaterThan(0.1);
  other.stop();
});

test("collision off, as from a server that says nothing of it: the cars pass through", async ({
  browser,
}, testInfo) => {
  const { page, other } = await facing(browser, testInfo, {});
  expect(await driveInto(page)).toBeLessThan(-0.1);
  other.stop();
});

test("a finished car is driven through", async ({ browser }, testInfo) => {
  const { page, server, other } = await facing(browser, testInfo, { collision: true });
  server.send({ type: "finished", id: "boss", steps: 100 });
  await expect.poll(() => page.evaluate(() => window.__game.live().others[0].solid)).toBe(false);
  expect(await driveInto(page)).toBeLessThan(-0.1);
  other.stop();
});

test("a silent car is driven through", async ({ browser }, testInfo) => {
  const { page, other } = await facing(browser, testInfo, { collision: true });
  other.stop();
  await page.waitForTimeout(2200);
  expect(await driveInto(page)).toBeLessThan(-0.1);
});

test("a car still sending with its race clock stopped is driven through", async ({
  browser,
}, testInfo) => {
  const { page, other } = await facing(browser, testInfo, { collision: true });
  other.stall();
  await page.waitForTimeout(2200);
  expect(await driveInto(page)).toBeLessThan(-0.1);
  other.stop();
});

test("the room's choices can all be reached on a small phone", async ({ browser }, testInfo) => {
  const { page } = await host(browser, testInfo);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.locator("#lobby-collision")).toBeInViewport({ ratio: 1 });
  await openContact(page);
  for (const selector of [
    '[data-room-collision="on"]',
    '[data-room-hits="strong"]',
    '[data-room-skid="long"]',
    "#contact-close",
  ]) {
    await expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
  }
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#room-contact")).toBeHidden();
  await expect(page.locator("#lobby-room")).toBeVisible();
});
