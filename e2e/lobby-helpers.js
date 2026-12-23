// What the lobby and live-race browser tests share: a second phone, the Multiplayer flow, a member
// with no screen, and a fake server for what the real one never says.
import { expect } from "@playwright/test";
import { WebSocket, WebSocketServer } from "ws";
import { hold, pickCard, tapId } from "./helpers.js";

export const API = "http://127.0.0.1:4174";
export const LIVE = "ws://127.0.0.1:4174/api/v1/live";

/** Open another phone on the main menu, talking to `api`. */
export async function phone(browser, testInfo, api = API, query = "test") {
  const context = await browser.newContext(testInfo.project.use);
  const page = await context.newPage();
  await hold(page, "landscape");
  await page.goto(`/?${query}&api=${api}`);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  return page;
}

/** Tap Multiplayer and wait for the Create and Join screen, once the socket is ready. */
export async function tapMultiplayer(page) {
  await tapId(page, "#multiplayer");
  await expect(page.locator("#lobby-entry, #home-message:not(:empty)").first()).toBeVisible();
}
export const room = (page) => page.locator("#lobby-room");
export const names = (page) => page.locator("#lobby-members .name");
export const ready = (page) => tapId(page, "#lobby-ready");

/** A phone in a new lobby: tap Multiplayer, then Create. Answers the page and the code. */
export async function host(browser, testInfo) {
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-create");
  await expect(room(page)).toBeVisible();
  const code = (await page.locator("#lobby-code-big").textContent()).trim();
  expect(code).toMatch(/^[A-Z]{4}$/);
  return { page, code };
}

/** A phone that joins the lobby by its code. */
export async function guest(browser, testInfo, code) {
  const page = await phone(browser, testInfo);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill(code);
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  return page;
}

export const accountName = (page) => page.evaluate(() => window.__game.account().name);

/** The screenless members this test opened, for `leaveAll`. */
const raws = [];

/**
 * Close every phone and screenless member a test opened. The server holds at most 10 lobbies, and a
 * lobby stays while anyone in it is connected, so one left open makes a later test "busy".
 */
export async function leaveAll(browser) {
  for (const socket of raws.splice(0)) socket.terminate();
  for (const context of browser.contexts()) await context.close();
}

/** A raw member that joins a lobby without a screen. Answers its socket and the messages it got. */
export async function raw(code, name) {
  const socket = new WebSocket(LIVE, { headers: { Origin: "http://localhost:4173" } });
  const got = [];
  socket.on("message", (data) => got.push(JSON.parse(data.toString())));
  raws.push(socket);
  await new Promise((done) => socket.on("open", done));
  socket.send(JSON.stringify({ type: "hello", protocol: 2 }));
  await expect.poll(() => got.length).toBeGreaterThan(0);
  socket.send(JSON.stringify({ type: "join", code, name }));
  await expect.poll(() => got.some((m) => m.type === "state" || m.type === "refused")).toBe(true);
  return { socket, got };
}

/** A server that says what the test tells it to. `onMessage(socket, message)` answers the rest. */
export async function fake(onMessage) {
  const server = new WebSocketServer({ port: 0, host: "127.0.0.1" });
  await new Promise((done) => server.on("listening", done));
  server.on("connection", (socket) => {
    socket.on("message", (data) => {
      const m = JSON.parse(data.toString());
      if (m.type === "hello") socket.send(JSON.stringify({ type: "hello", protocol: 2 }));
      else if (m.type === "time")
        socket.send(JSON.stringify({ type: "time", t: m.t, s: Date.now() }));
      else onMessage(socket, m);
    });
  });
  return {
    /** Drop every phone's socket without a goodbye. */
    drop: () => server.clients.forEach((c) => c.terminate()),
    /** Say something to every phone connected. */
    send: (message) => server.clients.forEach((c) => c.send(JSON.stringify(message))),
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => {
      for (const client of server.clients) client.terminate();
      return new Promise((done) => server.close(done));
    },
  };
}

/** Wait until a screen that just changed takes taps again: a finger is never that quick. */
export const settle = (page) => page.waitForTimeout(400);

/** In the room, open the picker (Change track for the host, Suggest for the others). */
export async function openPick(page) {
  await settle(page);
  await tapId(page, "#lobby-change");
  await expect(page.locator("#picker")).toBeVisible();
}

/** Pick a track by name in the room's picker: the laps stepper opens. */
export async function chooseTrack(page, name) {
  await openPick(page);
  await pickCard(page, name);
  await expect(page.locator("#room-stepper")).toBeVisible();
}

/** Confirm the laps stepper: Set for the host, Suggest to host for the others. */
export async function confirmLaps(page) {
  await settle(page);
  await tapId(page, "#stepper-go");
  await expect(page.locator("#room-stepper")).toBeHidden();
}
