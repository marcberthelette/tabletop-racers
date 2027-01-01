// The Multiplayer section (spec 19-05): the room shows the track, everyone's suggestions and their
// laps, and Start or Ready and Leave are never cut off.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { tapId } from "./helpers.js";
import { SIZES, expectFits } from "./layout.js";
import {
  chooseTrack,
  confirmLaps,
  fake,
  guest,
  host,
  leaveAll,
  openPick,
  phone,
  raw,
  ready,
  room,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const rows = (page) => page.locator("#room-suggestions li");
const row = (page, name) => rows(page).filter({ hasText: name });
const meToo = (page, name) => row(page, name).getByRole("button", { name: "Me too" });
const result = (page) => page.locator("#room-result");
const SHORT = writeCode(SHORT_LOOP, "laps");

test("laps only: the host taps the laps and picks 5", async ({ browser }, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await expect(a.page.locator("#room-laps")).toHaveText("3 laps");
  await settle(a.page);
  await tapId(a.page, "#room-laps");
  await expect(a.page.locator("#room-stepper")).toBeVisible();
  await tapId(a.page, "#stepper-more");
  await tapId(a.page, "#stepper-more");
  await expect(a.page.locator("#stepper-laps")).toHaveText("5 laps");
  await expect(a.page.locator("#stepper-go")).toHaveText("Set for the room");
  await confirmLaps(a.page);
  for (const page of [a.page, b]) await expect(page.locator("#room-laps")).toHaveText("5 laps");
  await expect(b.locator("#lobby-ready")).toHaveAttribute("aria-pressed", "false");
});

test("suggestion: the host sees it with 5 laps, and Accept makes it the room's", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await expect(a.page.locator("#lobby-change")).toHaveText("Change track");
  await expect(b.locator("#lobby-change")).toHaveText("Suggest");
  await chooseTrack(b, "Long loop");
  await settle(b);
  await tapId(b, "#stepper-more");
  await tapId(b, "#stepper-more");
  await expect(b.locator("#stepper-go")).toHaveText("Suggest to host");
  await confirmLaps(b);
  await expect(result(b)).toHaveText("Waiting for the host to accept.");
  await expect(row(a.page, "Long loop")).toContainText("5 laps");
  await expect(row(b, "Long loop")).toContainText("Yours");
  await expect(meToo(b, "Long loop")).toHaveCount(0);
  await settle(a.page);
  await row(a.page, "Long loop")
    .getByRole("button", { name: "Accept" })
    .dispatchEvent("pointerdown");
  await expect(a.page.locator("#room-name")).toHaveText("Long loop");
  await expect(a.page.locator("#room-laps")).toHaveText("5 laps");
  await expect(rows(a.page)).toHaveCount(0);
  await expect(result(b)).toHaveText("Accepted");
});

test("fits: with 8 members on 568x320, Ready or Start and Leave are wholly on screen", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  for (let i = 0; i < 6; i++) await raw(a.code, `Racer ${i}`);
  await expect(a.page.locator("#lobby-count")).toHaveText("1/8 ready");
  for (const page of [a.page, b]) {
    await page.setViewportSize({ width: 568, height: 320 });
    await expect(page.getByRole("button", { name: "Leave", exact: true })).toHaveCount(0);
    for (const id of ["#lobby-room-back", page === b ? "#lobby-ready" : "#lobby-start"]) {
      const box = await page.locator(id).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(568);
      expect(box.y + box.height).toBeLessThanOrEqual(320);
    }
    await expectFits(page);
  }
});

test("back: a guest backs another's suggestion and its count rises for everyone", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  await chooseTrack(b, "Long loop");
  await confirmLaps(b);
  for (const page of [a.page, b, c]) {
    await expect(row(page, "Long loop").locator(".count")).toContainText("1");
  }
  await settle(c);
  await meToo(c, "Long loop").dispatchEvent("pointerdown");
  for (const page of [a.page, b, c]) {
    await expect(row(page, "Long loop").locator(".count")).toContainText("2");
  }
  await expect(row(c, "Long loop")).toContainText("Yours");
  await expect(meToo(c, "Long loop")).toHaveCount(0);
  await expect(result(c)).toHaveText("Waiting for the host to accept.");
});

test("ready count: 3 of 4 ready, and the header button opens the list", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  const d = await guest(browser, testInfo, a.code);
  await ready(b);
  await ready(c);
  for (const page of [a.page, d]) {
    await expect(page.locator("#lobby-count")).toHaveText("3/4 ready");
  }
  await expect(d.locator("#room-players")).toBeHidden();
  await settle(d);
  await tapId(d, "#lobby-players");
  await expect(d.locator("#room-players")).toBeVisible();
  const members = d.locator("#lobby-members li");
  await expect(members).toHaveCount(4);
  await expect(members.nth(0)).toContainText("Host");
  await expect(members.nth(1)).toContainText("Ready");
  await expect(members.nth(3)).toContainText("Not ready");
  await expect(members.nth(3)).toContainText("(you)");
  await settle(d);
  await tapId(d, "#players-close");
  await expect(d.locator("#room-players")).toBeHidden();
});

test("entry and join: full screens with the back arrow, Account and Settings", async ({
  browser,
}, testInfo) => {
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await expect(page.locator("#lobby-create")).toHaveText("Create a room");
  for (const [open, shown, close] of [
    ["#lobby-entry-settings", "#settings", "#settings-back"],
    ["#lobby-entry-account", "#account", "#account-back"],
  ]) {
    await settle(page);
    await tapId(page, open);
    await expect(page.locator(shown)).toBeVisible();
    await settle(page);
    await tapId(page, close);
    await expect(page.locator("#lobby-entry")).toBeVisible();
  }
  await settle(page);
  await tapId(page, "#lobby-join");
  await expect(page.locator("#lobby-join-view h2")).toHaveText("Join a room");
  await expect(page.locator("#lobby-watch")).toBeVisible();
});

test("host change: an open stepper and picker close", async ({ browser }, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  await settle(b);
  await tapId(b, "#room-laps");
  await expect(b.locator("#room-stepper")).toBeVisible();
  await settle(c);
  await tapId(c, "#lobby-change");
  await expect(c.locator("#picker")).toBeVisible();
  await a.page.close();
  await expect(b.locator("#room-stepper")).toBeHidden();
  await expect(c.locator("#picker")).toBeHidden();
  await expect(room(c)).toBeVisible();
  await expect(b.locator("#lobby-change")).toHaveText("Change track");
});

test("laps: a guest's same track and laps sends nothing, and Suggest is off for 2 seconds after sending", async ({
  browser,
}, testInfo) => {
  const sent = [];
  const server = await fake((socket, m) => {
    if (m.type !== "join") return sent.push(m);
    const members = [
      { id: "me", name: "Quick Fox", ready: false },
      { id: "boss", name: "Slow Owl", ready: false },
    ];
    socket.send(
      JSON.stringify({
        type: "state",
        code: "ABCD",
        you: "me",
        host: "boss",
        track: SHORT,
        laps: 3,
        phase: "room",
        members,
      }),
    );
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  await expect(page.locator("#room-by")).toHaveText("Picked by Slow Owl");
  await settle(page);
  await tapId(page, "#room-laps");
  await confirmLaps(page);
  expect(sent).toEqual([]);
  await settle(page);
  await tapId(page, "#room-laps");
  await tapId(page, "#stepper-more");
  await confirmLaps(page);
  await expect.poll(() => sent).toEqual([{ type: "suggest", track: SHORT, laps: 4 }]);
  await expect(page.locator("#lobby-change")).toBeDisabled();
  await expect(page.locator("#lobby-change")).toBeEnabled({ timeout: 4000 });
  await server.close();
});

test("list: a track this phone cannot read, rows guarded as they move, one answer each", async ({
  browser,
}, testInfo) => {
  const sent = [];
  const server = await fake((socket, m) => {
    if (m.type !== "join") return sent.push(m);
    socket.send(
      JSON.stringify({
        type: "state",
        code: "ABCD",
        you: "boss",
        host: "boss",
        track: SHORT,
        laps: 3,
        phase: "room",
        members: [{ id: "boss", name: "Slow Owl", ready: false }],
      }),
    );
  });
  const item = (over) => ({
    id: 1,
    name: "Quick Fox",
    track: SHORT,
    laps: 2,
    count: 1,
    yours: false,
    ...over,
  });
  const list = (items) => server.send({ type: "suggestions", items });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  await settle(page);
  list([item({ id: 2, track: "T2nonsense" })]);
  await expect(rows(page)).toContainText("Shared track");
  await expect(rows(page)).toContainText("Update the game to race this");
  await expect(rows(page).getByRole("button", { name: "Accept" })).toBeDisabled();
  await settle(page);
  list([item({ id: 1 }), item({ id: 2, track: "T2nonsense" })]);
  await expect(rows(page)).toHaveCount(2);
  const decline = row(page, "Short loop").getByRole("button", { name: "Decline" });
  await decline.dispatchEvent("pointerdown");
  expect(sent).toEqual([]);
  await settle(page);
  await decline.dispatchEvent("pointerdown");
  await decline.dispatchEvent("pointerdown");
  await expect.poll(() => sent).toEqual([{ type: "decline", id: 1 }]);
  await server.close();
});

test("double tap: the picker's Back does not reach the room's back arrow under it", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  await openPick(a.page);
  await settle(a.page);
  await a.page.evaluate(() => {
    for (const id of ["picker-back", "lobby-room-back"])
      document
        .getElementById(id)
        .dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", isPrimary: true }));
  });
  await expect(room(a.page)).toBeVisible();
  await expect(a.page.locator("#confirm")).toBeHidden();
});

test("sizes: the room with 7 suggestions fits, and only the side column scrolls", async ({
  browser,
}, testInfo) => {
  const sent = [];
  const members = Array.from({ length: 8 }, (_, i) => ({
    id: `m${i}`,
    name: "Wwwwwwww Wwwwwwwwwwwwwww",
    ready: i % 2 === 0,
  }));
  const server = await fake((socket, m) => {
    if (m.type !== "join") return sent.push(m);
    socket.send(
      JSON.stringify({
        type: "state",
        code: "WWWW",
        you: "m0",
        host: "m0",
        track: SHORT,
        laps: 5,
        phase: "room",
        members,
      }),
    );
    socket.send(
      JSON.stringify({
        type: "suggestions",
        items: Array.from({ length: 7 }, (_, i) => ({
          id: i + 1,
          name: "Wwwwwwww Wwwwwwwwwwwwwww",
          track: SHORT,
          laps: i % 5 || 1,
          count: 1,
          yours: false,
        })),
      }),
    );
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("WWWW");
  await tapId(page, "#lobby-join-go");
  await expect(rows(page)).toHaveCount(7);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await expect(page.locator(".full:visible")).toHaveCount(1);
    await expectFits(page);
    const scrolled = await page.locator("#lobby").evaluate((full) =>
      [full, ...full.querySelectorAll("*")]
        .filter((el) => el.scrollHeight > el.clientHeight + 1)
        .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))
        .map((el) => el.id),
    );
    expect(scrolled).toEqual(["room-side"]);
  }
  await page.setViewportSize({ width: 568, height: 320 });
  await settle(page);
  await tapId(page, "#lobby-players");
  await expectFits(page);
  await settle(page);
  await tapId(page, "#players-close");
  await settle(page);
  await tapId(page, "#room-laps");
  await expectFits(page);
  await server.close();
});
