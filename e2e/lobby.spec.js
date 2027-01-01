// The lobby screens (spec 14-03) on two or three emulated phones against the local server, and
// against a fake server for what the real one never says (a track this game cannot read, a closed
// lobby, each close code).
import { expect, test } from "@playwright/test";
import { ADJECTIVES, NOUNS, makeName } from "../src/game/names.js";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { tapId, hold, pickCard } from "./helpers.js";
import {
  API,
  LIVE,
  accountName,
  chooseTrack,
  confirmLaps,
  fake,
  guest,
  host,
  leaveAll,
  names,
  openPick,
  phone,
  raw,
  ready,
  room,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const LATE = makeName(ADJECTIVES[3], NOUNS[3], false);

/** Open the laps stepper from the room's laps (spec 19-05). */
const openLaps = async (page) => {
  await settle(page);
  await tapId(page, "#room-laps");
  await expect(page.locator("#room-stepper")).toBeVisible();
};
/** Short loop raced the other way round: a readable track that is not in anyone's list. */
const STRANGE = writeCode(
  {
    ...SHORT_LOOP,
    tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
  },
  "laps",
);

/** A phone in the room of a fake server, and what it sent after joining. */
async function fakeRoom(browser, testInfo, over) {
  const sent = [];
  const server = await fake((socket, m) => {
    if (m.type === "join") socket.send(JSON.stringify(state(over)));
    else sent.push(m);
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  return { server, page, sent };
}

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
  await openLaps(a.page);
  await tapId(a.page, "#stepper-more");
  await confirmLaps(a.page);
  await expect(b.locator("#lobby-track")).toContainText("4 laps");
  await expect(b.locator("#lobby-ready")).toHaveAttribute("aria-pressed", "false");
  await chooseTrack(a.page, "Long loop");
  await confirmLaps(a.page);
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
  await expect(page.locator("#home")).toBeVisible();
  await server.close();
});

test("leave: the member goes to the menu, and the others are told and the next host can start", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await tapId(a.page, "#lobby-room-back");
  await expect(a.page.locator("#confirm")).toBeVisible();
  await tapId(a.page, "#confirm-ok");
  await expect(a.page.locator("#home")).toBeVisible();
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
  await expect(page.locator("#home-message")).toHaveText("Not available right now", {
    timeout: 15_000,
  });
  await expect(page.locator("#home")).toBeVisible();
  await expect(page.locator("#multiplayer")).toBeEnabled();
});

test("on for everyone: without ?test the menu has a Multiplayer button", async ({ page }) => {
  await hold(page, "landscape");
  await page.goto("/");
  await expect(page.locator("#home")).toBeVisible();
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

// The room's track and suggestions (spec 19-05).
test("track: the host picks a track and laps, and everyone's Ready is cleared", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await ready(b);
  await expect(a.page.locator("#lobby-start")).toBeEnabled();
  await openPick(a.page);
  await expect(a.page.locator('#picker [data-tab="online"]')).toBeHidden();
  await expect(a.page.locator('#picker-cards button[aria-current="true"]')).toContainText(
    "Short loop",
  );
  await pickCard(a.page, "Long loop");
  await expect(a.page.locator("#stepper-laps")).toHaveText("3 laps");
  await settle(a.page);
  await tapId(a.page, "#stepper-fewer");
  await confirmLaps(a.page);
  for (const page of [a.page, b]) {
    await expect(page.locator("#lobby-track")).toContainText("Long loop");
    await expect(page.locator("#lobby-track")).toContainText("2 laps");
  }
  await expect(b.locator("#lobby-ready")).toHaveAttribute("aria-pressed", "false");
});

test("track: picking, Back, Esc, Cancel and the same map send nothing", async ({
  browser,
}, testInfo) => {
  const { server, page, sent } = await fakeRoom(browser, testInfo, {
    host: "me",
    track: writeCode(SHORT_LOOP, "laps"),
  });
  await openPick(page);
  await settle(page);
  await tapId(page, "#picker-back");
  await expect(room(page)).toBeVisible();
  await openPick(page);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.locator("#picker")).toBeHidden();
  await chooseTrack(page, "Long loop");
  await settle(page);
  await tapId(page, "#stepper-cancel");
  await expect(page.locator("#room-stepper")).toBeHidden();
  await openLaps(page);
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#room-stepper")).toBeHidden();
  await chooseTrack(page, "Short loop");
  await confirmLaps(page);
  await expect(page.locator("#lobby-track")).toContainText("Short loop");
  expect(sent).toEqual([]);
  await server.close();
});

test("suggest: a guest suggests, and the room is unchanged", async ({ browser }, testInfo) => {
  const { server, page, sent } = await fakeRoom(browser, testInfo, {
    track: writeCode(SHORT_LOOP, "laps"),
  });
  await chooseTrack(page, "Long loop");
  await confirmLaps(page);
  await expect.poll(() => sent.map((m) => [m.type, m.laps])).toEqual([["suggest", 3]]);
  expect(sent[0].track).not.toBe(writeCode(SHORT_LOOP, "laps"));
  await expect(page.locator("#lobby-track")).toContainText("Short loop");
  await server.close();
});

test("track: one this game cannot read has Set and Suggest off until another is picked", async ({
  browser,
}, testInfo) => {
  const { server, page } = await fakeRoom(browser, testInfo, { track: "T2nonsense" });
  await expect(page.locator("#lobby-track")).toContainText("Shared track");
  await openLaps(page);
  await expect(page.locator("#stepper-line")).toHaveText("Update the game to race this");
  await expect(page.locator("#stepper-go")).toBeDisabled();
  await settle(page);
  await tapId(page, "#stepper-cancel");
  await chooseTrack(page, "Long loop");
  await expect(page.locator("#stepper-line")).toHaveText("");
  await expect(page.locator("#stepper-go")).toBeEnabled();
  await server.close();
});

test("track: the room's is not on this phone, so only the laps change", async ({
  browser,
}, testInfo) => {
  const { server, page, sent } = await fakeRoom(browser, testInfo, { host: "me", track: STRANGE });
  await openPick(page);
  await expect(page.locator('#picker-cards button[aria-current="true"]')).toHaveCount(0);
  await settle(page);
  await tapId(page, "#picker-back");
  await openLaps(page);
  await expect(page.locator("#stepper-name")).toHaveText("Shared track");
  await tapId(page, "#stepper-fewer");
  await confirmLaps(page);
  await expect.poll(() => sent).toEqual([{ type: "track", track: STRANGE, laps: 2 }]);
  await server.close();
});

test("stepper: it keeps its pick while others join, and a race start closes it and the picker", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  await ready(b);
  await ready(c);
  await chooseTrack(b, "Long loop");
  await openPick(c);
  const late = await raw(a.code, LATE);
  await expect(names(a.page)).toHaveCount(4);
  await expect(b.locator("#room-stepper")).toBeVisible();
  await expect(b.locator("#stepper-name")).toHaveText("Long loop");
  await expect(c.locator("#picker")).toBeVisible();
  late.socket.close();
  await expect(a.page.locator("#lobby-start")).toBeEnabled();
  await tapId(a.page, "#lobby-start");
  await expect(b.locator("#room-stepper")).toBeHidden();
  await expect(c.locator("#picker")).toBeHidden();
});

test("suggestion: Decline, and the guest's line stays until they suggest again", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await chooseTrack(b, "Long loop");
  await confirmLaps(b);
  const item = a.page.locator("#room-suggestions li");
  await expect(item).toContainText("Long loop");
  await settle(a.page);
  await item.getByRole("button", { name: "Decline" }).dispatchEvent("pointerdown");
  await expect(item).toHaveCount(0);
  await expect(b.locator("#room-result")).toHaveText("Declined");
  await ready(b);
  await expect(b.locator("#room-result")).toHaveText("Declined");
});

test("suggestion: one that arrives before its host, or during the race, shows in the room", async ({
  browser,
}, testInfo) => {
  const track = writeCode(SHORT_LOOP, "laps");
  const { server, page } = await fakeRoom(browser, testInfo, { track });
  const item = { id: 1, name: "Quick Fox", track, laps: 2, count: 1, yours: false };
  server.send({ type: "suggestions", items: [item] });
  await expect(page.locator("#room-suggestions li")).toContainText("Me too");
  server.send(state({ host: "me", track }));
  await expect(page.locator("#room-suggestions li")).toContainText("Accept");
  await server.close();
});

// Settings and Account in the room, and the leave question (spec 15-07).
const stillIn = async (page, people) => {
  await expect(room(page)).toBeVisible();
  await expect(names(page)).toHaveCount(people);
};

test("room buttons: Settings and Account come back to the room, by Back and by Esc", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  await guest(browser, testInfo, a.code);
  const before = await names(a.page).allTextContents();
  await tapId(a.page, "#lobby-settings");
  await expect(a.page.locator("#settings")).toBeVisible();
  await expect(a.page.locator("#home")).toBeHidden();
  await tapId(a.page, "#settings-back");
  await stillIn(a.page, 2);
  await tapId(a.page, "#lobby-account");
  await expect(a.page.locator("#account")).toBeVisible();
  await expect(a.page.locator("#account-board")).toBeHidden();
  // Switching between the two keeps the way back to the room.
  await tapId(a.page, "#account-settings");
  await expect(a.page.locator("#settings")).toBeVisible();
  await tapId(a.page, "#settings-account");
  await expect(a.page.locator("#account")).toBeVisible();
  await a.page.waitForFunction(() => !window.__game.guarded());
  await a.page.keyboard.press("Escape");
  await stillIn(a.page, 2);
  expect(await names(a.page).allTextContents()).toEqual(before);
});

test("room buttons: from the menu, Account's Back reaches the menu, with no Leaderboard there", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  await tapId(a.page, "#lobby-room-back");
  await tapId(a.page, "#confirm-ok");
  await tapId(a.page, "#home-account");
  await expect(a.page.locator("#account-board")).toHaveCount(0);
  await tapId(a.page, "#account-back");
  await expect(a.page.locator("#home")).toBeVisible();
  await expect(a.page.locator("#lobby")).toBeHidden();
});

test("leave question: the room stays behind it; Stay and Esc keep the lobby, Leave ends it", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await tapId(a.page, "#lobby-room-back");
  await expect(a.page.locator("#confirm-text")).toHaveText("Leave the lobby?");
  await expect(a.page.locator("#lobby-code-big")).toBeVisible();
  await expect(a.page.locator("#home")).toBeHidden();
  for (const id of ["#confirm-ok", "#confirm-cancel"]) {
    expect((await a.page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  await tapId(a.page, "#confirm-cancel");
  await stillIn(a.page, 2);
  await tapId(a.page, "#lobby-room-back");
  await a.page.waitForFunction(() => !window.__game.guarded());
  await a.page.keyboard.press("Escape");
  await expect(a.page.locator("#confirm")).toBeHidden();
  await stillIn(a.page, 2);
  await tapId(a.page, "#lobby-room-back");
  await tapId(a.page, "#confirm-ok");
  await expect(a.page.locator("#home")).toBeVisible();
  await expect(names(b)).toHaveCount(1);
});

test("the race wins: a start closes Settings and the leave question", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  await ready(b);
  await ready(c);
  await tapId(b, "#lobby-settings");
  await expect(b.locator("#settings")).toBeVisible();
  await tapId(c, "#lobby-room-back");
  await tapId(a.page, "#lobby-start");
  for (const page of [b, c]) {
    await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
    await expect(page.locator("#settings")).toBeHidden();
    await expect(page.locator("#confirm")).toBeHidden();
  }
});

test("the name waits: logging in from the room changes the member list at the next join", async ({
  browser,
  request,
}, testInfo) => {
  const other = { name: "Zany Walrus", pin: "552018" };
  await expect
    .poll(async () => {
      const made = await request.put(`${API}/api/v1/players/${crypto.randomUUID()}`, {
        data: other,
      });
      if (made.status() === 409) other.name = (await made.json()).suggestion;
      return made.status();
    })
    .toBe(201);
  const a = await host(browser, testInfo);
  const before = await names(a.page).allTextContents();
  await tapId(a.page, "#lobby-account");
  await tapId(a.page, "#open-login");
  const [adjective, noun] = other.name.split(" ");
  await a.page.locator("#login-adjective").selectOption(adjective);
  await a.page.locator("#login-noun").selectOption(noun);
  await a.page.locator("#login-pin").fill(other.pin);
  await tapId(a.page, "#login-go");
  await expect(a.page.locator("#account-name")).toHaveText(other.name);
  // The name can show before the pop-up has gone; Back would be lost on it.
  await expect(a.page.locator("#login")).toBeHidden();
  await tapId(a.page, "#account-back");
  await stillIn(a.page, 1);
  expect(await names(a.page).allTextContents()).toEqual(before);
});

// The spectator's buttons (spec 15-09).
test("spectate: the row says Spectating, Start does not wait, and Race goes back", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  expect((await c.locator("#lobby-spectate").boundingBox()).height).toBeGreaterThanOrEqual(44);
  await tapId(c, "#lobby-spectate");
  await expect(c.locator("#lobby-spectate")).toHaveText("Race");
  await expect(c.locator("#lobby-ready")).toBeHidden();
  await expect(a.page.locator("#lobby-members li").nth(2)).toContainText("Spectating");
  await ready(b);
  await expect(a.page.locator("#lobby-start")).toBeEnabled();
  await tapId(c, "#lobby-spectate");
  await expect(a.page.locator("#lobby-members li").nth(2)).toContainText("Not ready");
  await expect(c.locator("#lobby-ready")).toBeVisible();
});

test("spectate: with only spectators beside the host it waits for someone to race", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await tapId(b, "#lobby-spectate");
  await expect(a.page.locator("#lobby-line")).toHaveText("Waiting for someone to race");
  await expect(a.page.locator("#lobby-start")).toBeDisabled();
});

test("the host spectates: the screen shows the code large and the first racer runs the room", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  await expect(a.page.locator("#room-code")).toBeHidden();
  await tapId(a.page, "#lobby-spectate");
  await expect(a.page.locator("#room-code-letters")).toHaveText(a.code);
  const size = (id) =>
    a.page.locator(id).evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(await size("#room-code-letters")).toBeGreaterThan(2 * (await size("#lobby-code-big")));
  const b = await guest(browser, testInfo, a.code);
  const c = await guest(browser, testInfo, a.code);
  await expect(b.locator("#lobby-start")).toBeVisible();
  await expect(a.page.locator("#lobby-start")).toBeHidden();
  await expect(c.locator("#lobby-start")).toBeHidden();
  await ready(c);
  await tapId(b, "#lobby-start");
  await expect.poll(() => a.page.evaluate(() => window.__game.screen())).toBe("race");
  await expect(a.page.locator("#hud")).toBeHidden();
});

test("watch only: Join opens a spectator room with no Ready, and is off the next time", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-watch").check();
  await tapId(page, "#lobby-join-back");
  await tapId(page, "#lobby-join");
  await expect(page.locator("#lobby-watch")).not.toBeChecked();
  await page.locator("#lobby-watch").check();
  await page.locator("#lobby-code").fill(a.code);
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  await expect(page.locator("#lobby-ready")).toBeHidden();
  await expect(page.locator("#lobby-spectate")).toHaveText("Race");
  await expect(a.page.locator("#lobby-members li").nth(1)).toContainText("Spectating");
});
