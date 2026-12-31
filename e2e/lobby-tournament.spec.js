// The tournament with friends (spec 31-04): two emulated phones against the local server, and a fake
// server for an old server and a full room.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { sure, tapId } from "./helpers.js";
import { expectFits } from "./layout.js";
import {
  fake,
  guest,
  host,
  leaveAll,
  phone,
  ready,
  room,
  settle,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const phase = (page) => page.evaluate(() => window.__game.race()?.state.phase ?? null);
const racing = (page) =>
  expect.poll(() => phase(page), { timeout: 15_000, intervals: [50] }).toBe("racing");
const drive = (page) =>
  page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
/** The rows of a standings list: name, points gained and points. */
const rows = (page, list) =>
  page.locator(`${list} li`).evaluateAll((items) =>
    items.map((li) => ({
      name: li.querySelector(".who").textContent,
      gained: Number(li.querySelector(".gained").textContent),
      points: Number(li.querySelector(".points").textContent),
    })),
  );

/** Tap once whatever just changed takes taps again. */
const touch = async (page, selector) => {
  await settle(page);
  await tapId(page, selector);
};

/** The host sets 4 drawn races of 1 lap from the room. */
async function setTournament(page) {
  await touch(page, "#lobby-tournament");
  await expect(page.locator("#tournament")).toBeVisible();
  await expect(page.locator("#tournament-computer")).toBeHidden();
  await touch(page, '#tournament [data-t-laps="1"]');
  await expect(page.locator("#tournament-confirm")).toHaveText("Set for the room");
  await tapId(page, "#tournament-confirm");
  await expect(room(page)).toBeVisible();
  await expect(page.locator("#room-tour-title")).toHaveText("Tournament · Race 1 of 4");
}

test("full run: 4 races, the same standings on both phones after each, and the same winner", async ({
  browser,
}, testInfo) => {
  test.slow();
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  const pages = [a.page, b];
  await setTournament(a.page);
  for (const page of pages) {
    await expect(page.locator("#room-tour-title")).toHaveText("Tournament · Race 1 of 4");
    await expect(page.locator("#room-tour-empty")).toHaveText("No points yet");
    await expect(page.locator("#lobby-change")).toBeHidden();
    await expect(page.locator("#lobby-tournament")).toBeHidden();
    await expect(page.locator("#room-laps")).toBeDisabled();
  }
  await expect(a.page.locator("#lobby-end")).toBeVisible();
  await expect(b.locator("#lobby-end")).toBeHidden();

  for (let race = 1; race <= 4; race++) {
    await settle(b);
    await ready(b);
    await expect(a.page.locator("#lobby-start")).toBeEnabled();
    await touch(a.page, "#lobby-start");
    for (const page of pages) await racing(page);
    // The server's own clock turns the countdown into the race on its next tick, a second at most.
    await a.page.waitForTimeout(1300);
    for (const page of pages) await drive(page);
    for (const page of pages) {
      await expect(page.locator("#live-standings li")).toHaveCount(2);
      await expect(page.locator("#live-results li .gained")).toHaveCount(2);
    }
    const seen = await rows(a.page, "#live-standings");
    expect(await rows(b, "#live-standings")).toEqual(seen);
    expect(seen.reduce((sum, r) => sum + r.points, 0)).toBeGreaterThan(0);
    for (const page of pages) {
      await expect(page.locator("#live-winner")).toBeVisible({ visible: race === 4 });
    }
    if (race === 4) {
      const texts = [];
      for (const page of pages) texts.push(await page.locator("#live-winner").textContent());
      expect([...texts].sort()).toEqual(["You win!", `${seen[0].name} wins`].sort());
    }
    for (const page of pages) {
      await touch(page, "#back-to-lobby");
      await expect(room(page)).toBeVisible();
    }
    if (race < 4) {
      await expect(a.page.locator("#room-tour-title")).toHaveText(
        `Tournament · Race ${race + 1} of 4`,
      );
      await expect(a.page.locator("#lobby-spectate")).toBeHidden();
      await expect(b.locator("#lobby-spectate")).toBeHidden();
    }
  }
  // Done: the ordinary buttons are back, and the final standings stay until the next pick.
  for (const page of pages) {
    await expect(page.locator("#room-tour-title")).toHaveText("Tournament over");
    await expect(page.locator("#room-standings li")).toHaveCount(2);
    await expect(page.locator("#lobby-change")).toBeEnabled();
  }
  await expect(a.page.locator("#lobby-tournament")).toBeVisible();
  await expect(a.page.locator("#lobby-end")).toBeHidden();
  await settle(a.page);
  await expectFits(a.page);
});

test("end early: the host ends the tournament and both rooms are ordinary rooms again", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await setTournament(a.page);
  await touch(a.page, "#lobby-end");
  await sure(a.page);
  for (const page of [a.page, b]) {
    await expect(page.locator("#room-tour")).toBeHidden();
    await expect(page.locator("#lobby-change")).toBeVisible();
    await expect(page.locator("#lobby-change")).toBeEnabled();
  }
  await expect(a.page.locator("#lobby-tournament")).toBeVisible();
  await expect(a.page.locator("#lobby-end")).toBeHidden();
});

test("late: a third phone joining a started tournament to race is told the race has started", async ({
  browser,
}, testInfo) => {
  const a = await host(browser, testInfo);
  const b = await guest(browser, testInfo, a.code);
  await setTournament(a.page);
  await settle(b);
  await ready(b);
  await touch(a.page, "#lobby-start");
  for (const page of [a.page, b]) await racing(page);
  const late = await phone(browser, testInfo);
  await tapMultiplayer(late);
  await tapId(late, "#lobby-join");
  await late.locator("#lobby-code").fill(a.code);
  await tapId(late, "#lobby-join-go");
  await expect(late.locator("#lobby-join-line")).toHaveText("Race already started");
});

const state = (over = {}) => ({
  type: "state",
  code: "ABCD",
  you: "me",
  host: "me",
  track: writeCode(SHORT_LOOP, "laps"),
  laps: 1,
  phase: "room",
  members: [{ id: "me", name: "Quick Fox", ready: false }],
  ...over,
});

/** A phone in the room of a fake server that answers its join with `first`. */
async function fakeRoom(browser, testInfo, first) {
  const server = await fake((socket, m) => {
    if (m.type === "join") socket.send(JSON.stringify(first));
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(room(page)).toBeVisible();
  return { server, page };
}

test("old server: a room whose state has no tournament shows no Tournament button", async ({
  browser,
}, testInfo) => {
  const { server, page } = await fakeRoom(browser, testInfo, state());
  await expect(page.locator("#lobby-change")).toBeVisible();
  await expect(page.locator("#lobby-tournament")).toBeHidden();
  server.send(state({ tournament: null }));
  await expect(page.locator("#lobby-tournament")).toBeVisible();
  server.send({ type: "refused", reason: "old_game" });
  await expect(page.locator("#lobby-line")).toHaveText("Someone needs to update the game");
  await server.close();
});

test("fits: 8 racers on a 568 by 320 phone scroll, and Ready, Start and Leave stay reachable", async ({
  browser,
}, testInfo) => {
  const ids = ["me", "b", "c", "d", "e", "f", "g", "h"];
  const members = ids.map((id) => ({ id, name: `Racer ${id}`, ready: true }));
  const standings = ids.map((id, i) => ({
    id,
    name: `Racer ${id}`,
    points: 20 - i,
    last: i + 1,
    gone: id === "h",
  }));
  const tournament = { races: 8, race: 3, order: "reverse", done: false, standings };
  const { server, page } = await fakeRoom(
    browser,
    testInfo,
    state({ members: members.slice(0, 7), tournament }),
  );
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.locator("#room-standings li")).toHaveCount(8);
  await expect(page.locator("#room-standings li").last()).toContainText("Racer h (left)");
  await settle(page);
  await expectFits(page);
  await page.locator("#room-standings li").last().scrollIntoViewIfNeeded();
  await expect(page.locator("#room-standings li").last()).toBeInViewport();
  for (const id of ["#lobby-start", "#lobby-room-back", "#lobby-end"]) {
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
  server.send(state({ host: "b", members: members.slice(0, 7), tournament }));
  await expect(page.locator("#lobby-ready")).toBeInViewport({ ratio: 1 });
  // The widest bar: the host between tournaments.
  server.send(state({ tournament: null }));
  await expect(page.locator("#lobby-tournament")).toBeVisible();
  await expectFits(page);
  await server.close();
});
