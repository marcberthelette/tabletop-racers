// Gates in a room and a tournament (spec 36-04): everyone races the host's.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { withGates } from "../src/game/gates.js";
import { checkTrack } from "../src/game/track.js";
import { loops, open, tap, tapId, toRace } from "./helpers.js";
import {
  chooseTrack,
  confirmLaps,
  fake,
  guest,
  leaveAll,
  phone,
  ready,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const TRACK = loops(30)[29];
const CODE = String(writeCode(TRACK, "laps"));
const checked = checkTrack(TRACK, "laps");
if (!checked.ok) throw new Error("not a track");
/** TRACK with one gate of its own. */
const CUT = withGates(TRACK, checked, [5]);

/** Save a track on a phone, as the builder keeps it. */
async function save(page, name, track) {
  await page.evaluate(([name, track]) => {
    localStorage.setItem(
      "tabletop-racers:track:mine",
      JSON.stringify({
        version: 1,
        name,
        mode: "laps",
        cols: track.cols,
        rows: track.rows,
        tiles: track.tiles,
      }),
    );
  }, /** @type {const} */ ([name, track]));
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}

/** The gates of the race on screen, by their places. */
const gates = async (page) => {
  await page.waitForFunction(() => window.__game.race()?.course);
  return page.evaluate(() => window.__game.race().course.gates);
};

/** A host in a new lobby, their saved track set for the room, and a guest, ready. */
async function lobby(browser, testInfo, { own = null } = {}) {
  const first = await phone(browser, testInfo);
  await save(first, "Sticky Toast", CUT);
  await tapMultiplayer(first);
  await tapId(first, "#lobby-create");
  await expect(first.locator("#lobby-room")).toBeVisible();
  const code = (await first.locator("#lobby-code-big").textContent()).trim();
  const second = await guest(browser, testInfo, code);
  if (own) {
    await tapId(second, "#lobby-room-back");
    await tapId(second, "#confirm-ok");
    await save(second, "Sticky Toast", own);
    await tapMultiplayer(second);
    await tapId(second, "#lobby-join");
    await second.locator("#lobby-code").fill(code);
    await tapId(second, "#lobby-join-go");
  }
  await chooseTrack(first, "Sticky Toast");
  await confirmLaps(first);
  await expect(second.locator("#lobby-track")).toContainText(own ? "Sticky Toast" : "Shared track");
  return { first, second, code };
}

async function start(first, second) {
  await settle(second);
  await ready(second);
  await expect(first.locator("#lobby-start")).toBeEnabled();
  await tapId(first, "#lobby-start");
}

test("both phones race the host's gates, and changing only the laps keeps them", async ({
  browser,
}, testInfo) => {
  const { first, second } = await lobby(browser, testInfo);
  await settle(first);
  await tapId(first, "#room-laps");
  await settle(first);
  await tapId(first, "#stepper-more");
  await confirmLaps(first);
  await expect(second.locator("#lobby-track")).toContainText("4 laps");
  await start(first, second);
  for (const page of [first, second]) expect(await gates(page)).toEqual([5]);
});

test("a guest's saved copy with the default gates is raced as the room says, and left alone", async ({
  browser,
}, testInfo) => {
  const { first, second } = await lobby(browser, testInfo, { own: TRACK });
  const before = await second.evaluate(() => localStorage.getItem("tabletop-racers:track:mine"));
  await start(first, second);
  expect(await gates(second)).toEqual([5]);
  expect(await second.evaluate(() => localStorage.getItem("tabletop-racers:track:mine"))).toBe(
    before,
  );
});

test("a guest's suggestion with its own gates, accepted, is raced so by both", async ({
  browser,
}, testInfo) => {
  const first = await phone(browser, testInfo);
  await tapMultiplayer(first);
  await tapId(first, "#lobby-create");
  await expect(first.locator("#lobby-room")).toBeVisible();
  const code = (await first.locator("#lobby-code-big").textContent()).trim();
  const second = await phone(browser, testInfo);
  await save(second, "Sticky Toast", CUT);
  await tapMultiplayer(second);
  await tapId(second, "#lobby-join");
  await second.locator("#lobby-code").fill(code);
  await tapId(second, "#lobby-join-go");
  await expect(second.locator("#lobby-room")).toBeVisible();
  await chooseTrack(second, "Sticky Toast");
  await confirmLaps(second);
  await settle(first);
  await first
    .locator("#room-suggestions button", { hasText: "Accept" })
    .dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
  await expect(second.locator("#lobby-track")).toContainText("Sticky Toast");
  await start(first, second);
  for (const page of [first, second]) expect(await gates(page)).toEqual([5]);
});

test("a room whose gates do not read has Ready off and says why", async ({ browser }, testInfo) => {
  const server = await fake((socket, m) => {
    if (m.type !== "join") return;
    socket.send(
      JSON.stringify({
        type: "state",
        code: "ABCD",
        you: "me",
        host: "boss",
        track: CODE,
        layers: "G1A",
        laps: 2,
        phase: "room",
        members: [
          { id: "me", name: "Quick Fox", ready: false },
          { id: "boss", name: "Slow Owl", ready: true },
        ],
      }),
    );
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-line")).toHaveText("Update the game to race this");
  await expect(page.locator("#lobby-ready")).toBeDisabled();
  await server.close();
});

test("a tournament that holds a track with its own gates races them", async ({ page }) => {
  await page.addInitScript(
    (entry) => localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry)),
    { v: 1, tournament: { laps: 1, choose: "pick" } },
  );
  await open(page);
  await save(page, "Sticky Toast", CUT);
  await toRace(page);
  await tapId(page, "#open-tournament");
  await expect(page.locator("#tournament")).toBeVisible();
  for (let slot = 0; slot < 4; slot++) {
    await page.waitForFunction(() => !window.__game.guarded());
    await tapId(page, `#tournament-slots [data-slot="${slot}"]`);
    await expect(page.locator("#picker")).toBeVisible();
    await page.waitForFunction(() => !window.__game.guarded());
    await tap(page, "Mine");
    await page.waitForFunction(() => !window.__game.guarded());
    await page.locator("#picker-cards button", { hasText: "Sticky Toast" }).dispatchEvent("click");
    await expect(page.locator("#tournament")).toBeVisible();
  }
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#tournament-confirm");
  await page.waitForFunction(() => !window.__game.guarded());
  await tapId(page, "#tour-start");
  expect(await gates(page)).toEqual([5]);
});
