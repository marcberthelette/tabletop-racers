// The game's side of lobby waypoints (spec 21-07): everyone races the host's.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { checkTrack } from "../src/game/track.js";
import { loops, tapId } from "./helpers.js";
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
/** TRACK with its second tile of the race order removed. */
const CUT = {
  ...TRACK,
  tiles: TRACK.tiles.map((t) => (t === checked.path[2] ? { ...t, skip: true } : t)),
};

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

/** The removed places of the race on screen. */
const skipped = async (page) => {
  await page.waitForFunction(() => window.__game.race()?.path);
  return page.evaluate(() => window.__game.race().path.flatMap((t, i) => (t.skip ? [i] : [])));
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

test("both phones skip the host's removed tile, and changing only the laps keeps it", async ({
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
  for (const page of [first, second]) expect(await skipped(page)).toEqual([2]);
});

test("a guest's saved copy with every waypoint is raced as the room says, and left alone", async ({
  browser,
}, testInfo) => {
  const { first, second } = await lobby(browser, testInfo, { own: TRACK });
  const before = await second.evaluate(() => localStorage.getItem("tabletop-racers:track:mine"));
  await start(first, second);
  expect(await skipped(second)).toEqual([2]);
  expect(await second.evaluate(() => localStorage.getItem("tabletop-racers:track:mine"))).toBe(
    before,
  );
});

test("a guest's suggestion with a removed tile, accepted, is raced so by both", async ({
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
  for (const page of [first, second]) expect(await skipped(page)).toEqual([2]);
});

test("a room whose waypoints do not read has Ready off and says why", async ({
  browser,
}, testInfo) => {
  const server = await fake((socket, m) => {
    if (m.type !== "join") return;
    socket.send(
      JSON.stringify({
        type: "state",
        code: "ABCD",
        you: "me",
        host: "boss",
        track: CODE,
        layers: "O1AB",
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
