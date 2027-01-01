// Brake lights (spec 29-02): the rear lamps of a car light up red while it brakes, and white while
// it backs up; a ghost's never do.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { open, ready, race, skipCountdown, tapId } from "./helpers.js";
import { fake, leaveAll, phone, tapMultiplayer } from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const lights = (page) => page.evaluate(() => window.__game.scene().brakeLights);
const white = (page) => page.evaluate(() => window.__game.scene().reverseLights);

test("own car: red while the brake is held, white once it backs up", async ({ page }) => {
  const problems = await open(page);
  await race(page, "Short loop", 1);
  await page.keyboard.down("ArrowDown");
  await expect.poll(async () => (await lights(page)).car).toBe(true);
  await skipCountdown(page);
  await expect.poll(async () => (await white(page)).car).toBe(true);
  expect(await page.evaluate(() => window.__game.state().speed)).toBeLessThan(0);
  expect((await lights(page)).car).toBe(false);
  await page.keyboard.up("ArrowDown");
  await expect.poll(async () => (await white(page)).car).toBe(false);
  expect((await lights(page)).car).toBe(false);
  expect(problems).toEqual([]);
});

test("computer: only the car that brakes is lit", async ({ page }) => {
  await open(page);
  await page.evaluate(() =>
    localStorage.setItem(
      "tabletop-racers:settings",
      JSON.stringify({ v: 1, opponents: 3, level: "hard" }),
    ),
  );
  await page.reload();
  await ready(page);
  await race(page, "Short loop", 3);
  await skipCountdown(page);
  expect((await lights(page)).opponents).toEqual([false, false, false]);
  // The computer brakes into a bend: one car's lights come on while another's are off.
  await page.waitForFunction(
    () => {
      const { opponents } = window.__game.scene().brakeLights;
      return opponents.includes(true) && opponents.includes(false);
    },
    null,
    { timeout: 30_000, polling: "raf" },
  );
  expect((await lights(page)).car).toBe(false);
});

test("ghost: the rear lights are the player's car's and nothing of the ghost's", async ({
  page,
}) => {
  await open(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  await page.keyboard.down("ArrowDown");
  await expect.poll(async () => (await white(page)).car).toBe(true);
  const scene = await page.evaluate(() => window.__game.scene());
  for (const shown of [scene.brakeLights, scene.reverseLights]) {
    expect(shown.opponents).toEqual([]);
    expect(shown.remotes).toEqual([]);
  }
});

test("friend: b: 1 lights their car, white when it moves backwards", async ({
  browser,
}, testInfo) => {
  const members = [
    { id: "me", name: "Quick Fox", ready: false },
    { id: "boss", name: "Slow Owl", ready: true },
  ];
  const state = {
    type: "state",
    code: "ABCD",
    you: "me",
    host: "boss",
    track: writeCode(SHORT_LOOP, "laps"),
    laps: 2,
    phase: "room",
    members,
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
  server.send({ type: "start", at: Date.now() + 3000, members: ["boss", "me"] });
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  const send = (b) =>
    server.send({ type: "pos", id: "boss", x: 250, y: 150, h: 0, f: 100, n: 60, ...b });
  send({ b: 1 });
  await expect.poll(async () => (await lights(page)).remotes).toEqual(["remote-0"]);
  // Heading up the screen and moving down it, with the brake held.
  send({ b: 1, y: 160, n: 66 });
  await expect.poll(async () => (await white(page)).remotes).toEqual(["remote-0"]);
  expect((await lights(page)).remotes).toEqual([]);
  send({ y: 160, n: 72 });
  await expect.poll(async () => (await white(page)).remotes).toEqual([]);
  await expect.poll(async () => (await lights(page)).remotes).toEqual([]);
  expect((await lights(page)).car).toBe(false);
});
