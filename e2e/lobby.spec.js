// The lobby screens (spec 14-03) on two or three emulated phones against the local server, and
// against a fake server for what the real one never says (a track this game cannot read, a closed
// lobby, each close code).
import { expect, test } from "@playwright/test";
import { ADJECTIVES, NOUNS, makeName } from "../src/game/names.js";
import { tapId, hold } from "./helpers.js";
import {
  API,
  LIVE,
  accountName,
  fake,
  guest,
  host,
  leaveAll,
  names,
  phone,
  raw,
  ready,
  room,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const LATE = makeName(ADJECTIVES[3], NOUNS[3], false);

const members = [
  { id: "me", name: "Quick Fox", ready: false },
  { id: "boss", name: "Slow Owl", ready: true },
];
const state = (over = {}) => ({
  type: "state",
  code: "ABCD",
  you: "me",
  host: "boss",
  track: "T1",
  laps: 3,
  phase: "room",
  members,
  ...over,
});

test("create and join: both rooms list both names and the code", async ({ browser }, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const both = [await accountName(a.page), await accountName(b)];
  for (const page of [a.page, b]) {
    await expect(names(page)).toHaveCount(2);
    expect(await names(page).allTextContents()).toEqual(both);
    await expect(page.locator("#lobby-code-big")).toHaveText(a.code);
  }
  await expect(a.page.locator("#lobby-members li").first()).toContainText("Host");
});

test("bad codes: no lobby, a full lobby and a started race stay on Join with the reason", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ZZZZ");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-join-line")).toHaveText("No lobby with that code");
  await expect(page.locator("#lobby-join-view")).toBeVisible();

  const fillers = [];
  for (let i = 0; i < 7; i++) fillers.push(await raw(a.code, `Racer ${i}`));
  await page.locator("#lobby-code").fill(a.code);
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-join-line")).toHaveText("Lobby is full");
  await expect(page.locator("#lobby-join-view")).toBeVisible();

  for (const f of fillers) f.socket.send(JSON.stringify({ type: "ready", ready: true }));
  await expect(a.page.locator("#lobby-start")).toBeEnabled();
  await tapId(a.page, "#lobby-start");
  fillers.pop().socket.close();
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-join-line")).toHaveText("Race already started");
  for (const f of fillers) f.socket.close();
});

test("ready gate: Start waits for every member, and a new member closes it again", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const start = a.page.locator("#lobby-start");
  await expect(start).toBeDisabled();
  const b = await guest(browser, testInfo, a.code);
  const name = await accountName(b);
  await expect(start).toBeDisabled();
  await expect(a.page.locator("#lobby-line")).toHaveText(`Waiting for ${name}`);
  await ready(b);
  await expect(start).toBeEnabled();
  await expect(a.page.locator("#lobby-line")).toHaveText("");
  const late = await raw(a.code, LATE);
  await expect(start).toBeDisabled();
  await expect(a.page.locator("#lobby-line")).toHaveText(`Waiting for ${LATE}`);
  late.socket.close();
});

test("track change: the member sees the new laps and is no longer ready", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await expect(b.locator("#lobby-ready")).toHaveAttribute("aria-pressed", "true");
  await expect(b.locator("#lobby-track")).toContainText("3 laps");
  await tapId(a.page, "#lobby-laps-up");
  await expect(b.locator("#lobby-track")).toContainText("4 laps");
  await expect(b.locator("#lobby-ready")).toHaveAttribute("aria-pressed", "false");
  await tapId(a.page, "#lobby-track-next");
  await expect(b.locator("#lobby-track")).not.toContainText("Short loop");
});

test("unreadable track: Update the game to race this, and Ready is off, until a readable one", async ({
  browser,
}, testInfo) => {
  const server = await fake((socket, m) => {
    if (m.type === "join") socket.send(JSON.stringify(state({ track: "T2nonsense" })));
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-line")).toHaveText("Update the game to race this");
  await expect(page.locator("#lobby-ready")).toBeDisabled();
  const readable = await page.evaluate(() => window.__game.code());
  expect(readable).toBeTruthy();
  await page.evaluate((now) => window.__game.showRoom(now), state({ track: readable }));
  await expect(page.locator("#lobby-line")).toHaveText("");
  await expect(page.locator("#lobby-ready")).toBeEnabled();
  await server.close();
});

test("closed lobby: the member sees The lobby closed and a Menu button", async ({
  browser,
}, testInfo) => {
  const server = await fake((socket, m) => {
    if (m.type === "join") {
      socket.send(JSON.stringify(state({ track: "T1" })));
      setTimeout(() => socket.send(JSON.stringify({ type: "closed", reason: "idle" })), 100);
    }
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-notice-text")).toHaveText("The lobby closed");
  await tapId(page, "#lobby-notice-menu");
  await expect(page.locator("#menu")).toBeVisible();
  await server.close();
});

test("leave: the member goes to the menu, and the others are told and the next host can start", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await tapId(a.page, "#lobby-leave");
  await expect(a.page.locator("#confirm")).toBeVisible();
  await tapId(a.page, "#confirm-ok");
  await expect(a.page.locator("#menu")).toBeVisible();
  await expect(names(b)).toHaveCount(1);
  await expect(b.locator("#lobby-start")).toBeVisible();
});

test("close codes: 4000, 4003, 4004 and 4001 each say their line", async ({
  browser,
}, testInfo) => {
  for (const [code, text] of [
    [4000, "Update the game"],
    [4003, "The server is busy"],
    [4004, "The server is busy"],
    [4001, "Not available right now"],
  ]) {
    const server = await fake((socket, m) => {
      if (m.type === "join") {
        socket.send(JSON.stringify(state({ track: "T1" })));
        setTimeout(() => socket.close(code, "x"), 100);
      }
    });
    const page = await phone(browser, testInfo, server.url);
    await tapMultiplayer(page);
    await tapId(page, "#lobby-join");
    await page.locator("#lobby-code").fill("ABCD");
    await tapId(page, "#lobby-join-go");
    await expect(page.locator("#lobby-notice-text")).toHaveText(text);
    await server.close();
  }
});

test("a dropped connection in the room says Connection lost with a Menu button", async ({
  browser,
}, testInfo) => {
  const server = await fake((socket, m) => {
    if (m.type === "join") {
      socket.send(JSON.stringify(state({ track: "T1" })));
      setTimeout(() => socket.terminate(), 100);
    }
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-notice-text")).toHaveText("Connection lost");
  await server.close();
});

test("no socket on the menu: none opens until Multiplayer is tapped", async ({
  browser,
}, testInfo) => {
  const context = await browser.newContext(testInfo.project.use);
  const page = await context.newPage();
  const sockets = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  expect(sockets).toEqual([]);
  await tapMultiplayer(page);
  await expect(page.locator("#lobby-entry")).toBeVisible();
  expect(sockets).toEqual([LIVE]);
});

test("back to the room: showRoom shows the room again with the state it is given", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await a.page.evaluate(() => {
    window.__started = null;
    window.__game.hooks.onStart = (start, state) => (window.__started = { start, state });
  });
  await tapId(a.page, "#lobby-start");
  await expect(a.page.locator("#lobby")).toBeHidden();
  const started = await a.page.evaluate(() => window.__started);
  expect(started.start.type).toBe("start");
  expect(started.state.code).toBe(a.code);
  await a.page.evaluate(() => window.__game.showRoom(window.__started.state));
  await expect(room(a.page)).toBeVisible();
  await expect(a.page.locator("#lobby-code-big")).toHaveText(a.code);
});

test("starting: with nobody to take the start, the room says Starting...", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await tapId(a.page, "#lobby-start");
  await expect(a.page.locator("#lobby-line")).toHaveText("Starting...");
  await expect(b.locator("#lobby-line")).toHaveText("Starting...");
});

test("server down: Not available right now, and the menu is unchanged", async ({
  browser,
}, testInfo) => {
  const page = await phone(browser, testInfo, "http://127.0.0.1:1");
  await tapId(page, "#multiplayer");
  // WebKit may never report a refused connection: the game gives up after 8 seconds.
  await expect(page.locator("#menu-message")).toHaveText("Not available right now", {
    timeout: 15_000,
  });
  await expect(page.locator("#menu")).toBeVisible();
  await expect(page.locator("#multiplayer")).toBeEnabled();
});

test("on for everyone: without ?test the menu has a Multiplayer button", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto("/");
  await expect(page.locator("#menu")).toBeVisible();
  await expect(page.locator("#multiplayer")).toBeVisible();
});

test("nothing recorded: the phone's storage is the same before and after a lobby", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const before = await a.page.evaluate(() => JSON.stringify({ ...localStorage }));
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await expect(names(a.page)).toHaveCount(2);
  expect(await a.page.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(before);
  expect(
    await b.evaluate(() => Object.keys(localStorage).filter((k) => /best|ghost|tries/.test(k))),
  ).toEqual([]);
});

test("reload: a member who reloads is gone from the room for the others", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await expect(names(a.page)).toHaveCount(2);
  await b.reload();
  await expect(names(a.page)).toHaveCount(1);
});

test("code field: a pasted code is upper-cased and keeps only the letters of the code set", async ({
  browser,
}, testInfo) => {
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill(" ab c i d q ");
  await expect(page.locator("#lobby-code")).toHaveValue("ABCD");
  await expect(page.locator("#lobby-join-go")).toBeEnabled();
  await page.locator("#lobby-code").fill("ab");
  await expect(page.locator("#lobby-join-go")).toBeDisabled();
});
