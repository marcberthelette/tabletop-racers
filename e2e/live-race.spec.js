// The live race (spec 14-04): two or three emulated phones against the local server, and a fake
// server for what it never does on cue (a late or early start, a stalled sender, a dropped socket).
import { TILES_HIGH } from "../src/game/camera.js";
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { SHORT_LOOP } from "../tests/old-tracks.js";
import { autopilot } from "../tests/autopilot.js";
import { drawnOf } from "../tests/car-look.js";
import { pickLaps, tapId } from "./helpers.js";
import {
  accountName,
  fake,
  guest,
  leaveAll,
  phone,
  raw,
  ready,
  tapMultiplayer,
} from "./lobby-helpers.js";

test.afterEach(({ browser }) => leaveAll(browser));

const CODE = writeCode(SHORT_LOOP, "laps");
const GAS = { left: false, right: false, gas: true, brake: false };
const phase = (page) => page.evaluate(() => window.__game.race()?.state.phase ?? null);
const racing = (page) =>
  expect.poll(() => phase(page), { timeout: 15_000, intervals: [50] }).toBe("racing");
const others = (page) => page.evaluate(() => window.__game.live()?.others ?? null);
/** Drive the player's own car on: steps of the race, as a held gas pedal would. */
const drive = (page, steps = 90) =>
  page.evaluate(
    ([controls, n]) => {
      for (let i = 0; i < n; i++) window.__game.step(controls);
    },
    [GAS, steps],
  );

/** A host and `n` guests, everyone ready, the host's Start tapped. Laps are the host's menu choice. */
async function lobby(browser, testInfo, { guests = 1, laps = 3 } = {}) {
  const first = await phone(browser, testInfo);
  await pickLaps(first, laps);
  await tapMultiplayer(first);
  await tapId(first, "#lobby-create");
  await expect(first.locator("#lobby-room")).toBeVisible();
  const code = (await first.locator("#lobby-code-big").textContent()).trim();
  const pages = [first];
  for (let i = 0; i < guests; i++) {
    const page = await guest(browser, testInfo, code);
    await ready(page);
    pages.push(page);
  }
  await expect(first.locator("#lobby-start")).toBeEnabled();
  return { pages, code, start: () => tapId(first, "#lobby-start") };
}

/** A fake server with a lobby of the phone and a boss, a start to send, and a race to watch. */
async function stage(browser, testInfo) {
  const members = [
    { id: "me", name: "Quick Fox", ready: false },
    { id: "boss", name: "Slow Owl", ready: true },
  ];
  const state = (over = {}) => ({
    type: "state",
    code: "ABCD",
    you: "me",
    host: "boss",
    track: CODE,
    laps: 2,
    phase: "room",
    members,
    ...over,
  });
  const server = await fake((socket, m) => {
    if (m.type === "join") socket.send(JSON.stringify(state()));
  });
  const page = await phone(browser, testInfo, server.url);
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-room")).toBeVisible();
  return {
    server,
    page,
    state,
    start: (at) => server.send({ type: "start", at, members: ["boss", "me"] }),
  };
}

test("same start: both phones show the lights and the race starts within 100 ms of each other", async ({
  browser,
}, testInfo) => {
  const { pages, start } = await lobby(browser, testInfo);
  for (const page of pages) {
    await page.evaluate(() => {
      window.__went = null;
      setInterval(() => {
        if (!window.__went && window.__game.race()?.state.phase === "racing")
          window.__went = Date.now();
      }, 4);
    });
  }
  await start();
  for (const page of pages) await expect(page.locator("#lights")).toBeVisible();
  for (const page of pages) await racing(page);
  const [a, b] = await Promise.all(pages.map((p) => p.evaluate(() => window.__went)));
  expect(Math.abs(a - b)).toBeLessThan(100);
  for (const page of pages) await expect(page.locator("#lights")).toBeHidden();
});

test("live cars: the other phone shows a see-through car with the name moving, and nothing twice", async ({
  browser,
}, testInfo) => {
  const { pages, start } = await lobby(browser, testInfo);
  const [a, b] = pages;
  const nameA = await accountName(a);
  await start();
  await racing(a);
  await racing(b);
  await expect.poll(async () => (await others(b))?.length).toBe(1);
  await expect.poll(async () => (await others(a))?.length).toBe(1);
  const before = (await others(b))[0];
  await drive(a);
  await expect
    .poll(async () => {
      const now = (await others(b))[0];
      return Math.hypot(now.x - before.x, now.y - before.y);
    })
    .toBeGreaterThan(0.2);
  const scene = await b.evaluate(() => window.__game.scene());
  expect(scene.remotes).toHaveLength(1);
  expect(scene.remoteNames).toEqual([nameA]);
  expect((await a.evaluate(() => window.__game.scene())).remotes).toHaveLength(1);
});

test("the menu does not pause: Race is live, the other car keeps moving, no input, Resume goes on", async ({
  browser,
}, testInfo) => {
  const { pages, start } = await lobby(browser, testInfo);
  const [a, b] = pages;
  await start();
  await racing(a);
  await racing(b);
  const home = await b.evaluate(() => {
    const { x, y } = window.__game.state();
    return { x, y };
  });
  await tapId(b, "#pause");
  await expect(b.locator("#paused")).toBeVisible();
  await expect(b.locator("#paused-title")).toHaveText("Race is live");
  await expect(b.locator("#restart")).toBeHidden();
  await expect(b.locator("#pause-board")).toBeHidden();
  // Their own car gets no input, while the race clock runs on and the other car moves.
  await b.keyboard.down("ArrowUp");
  const time = await b.evaluate(() => window.__game.race().state.time);
  const before = (await others(b))[0];
  await drive(a);
  await expect
    .poll(async () => {
      const now = (await others(b))[0];
      return Math.hypot(now.x - before.x, now.y - before.y);
    })
    .toBeGreaterThan(0.2);
  await b.keyboard.up("ArrowUp");
  expect(await b.evaluate(() => window.__game.race().state.time)).toBeGreaterThan(time);
  const still = await b.evaluate(() => {
    const { x, y } = window.__game.state();
    return { x, y };
  });
  expect(still).toEqual(home);
  await tapId(b, "#resume");
  await expect(b.locator("#paused")).toBeHidden();
  expect(await phase(b)).toBe("racing");
});

test("one toggle: Esc and the pause button show one panel, and Esc closes it", async ({
  browser,
}, testInfo) => {
  const { pages, start } = await lobby(browser, testInfo);
  const b = pages[1];
  await start();
  await racing(b);
  await b.keyboard.press("Escape");
  await expect(b.locator("#paused")).toBeVisible();
  await tapId(b, "#pause");
  await expect(b.locator("#paused:visible")).toHaveCount(1);
  await b.keyboard.press("Escape");
  await expect(b.locator("#paused")).toBeHidden();
});

test("leave mid-race: the player is on the menu, and the others keep racing", async ({
  browser,
}, testInfo) => {
  const { pages, code, start } = await lobby(browser, testInfo);
  const [a, b] = pages;
  const third = await raw(code, "Quick Fox");
  third.socket.send(JSON.stringify({ type: "ready", ready: true }));
  await expect(a.locator("#lobby-start")).toBeEnabled();
  await start();
  await racing(a);
  await racing(b);
  await expect.poll(async () => (await others(a))?.length).toBe(1);
  await tapId(b, "#pause");
  await tapId(b, "#paused [data-to-menu]");
  await expect(b.locator("#confirm")).toBeVisible();
  await tapId(b, "#confirm-ok");
  await expect(b.locator("#home")).toBeVisible();
  await expect(b.locator("#multiplayer")).toBeEnabled();
  expect(await phase(a)).toBe("racing");
  await expect.poll(async () => (await a.evaluate(() => window.__game.live())).total).toBe(2);
  third.socket.close();
});

test("results: the times in order, the leaver Did not finish, Back to lobby with nobody ready, nothing recorded", async ({
  browser,
}, testInfo) => {
  const { pages, code, start } = await lobby(browser, testInfo, { laps: 1 });
  const [a, b] = pages;
  const calls = [];
  for (const page of pages)
    page.on("request", (r) => /\/api\/v1\/(runs|players)/.test(r.url()) && calls.push(r.url()));
  const third = await raw(code, "Quick Fox");
  third.socket.send(JSON.stringify({ type: "ready", ready: true }));
  await expect(a.locator("#lobby-start")).toBeEnabled();
  const races = await a.evaluate(() => window.__game.account().races);
  const stored = await a.evaluate(() => JSON.stringify({ ...localStorage }));
  await start();
  await racing(a);
  await racing(b);
  // The server's own clock turns the countdown into the race on its next tick, a second at most.
  await a.waitForTimeout(1300);
  third.socket.close();
  const finish = (page) =>
    page.evaluate((source) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    }, autopilot.toString());
  await finish(a);
  await expect(a.locator("#live-wait")).toBeVisible();
  await expect(a.locator("#back-to-lobby")).toBeHidden();
  await finish(b);
  for (const page of pages) {
    await expect(page.locator("#live-results li")).toHaveCount(3);
    await expect(page.locator("#live-results li").nth(0)).toContainText(/\d:\d\d\.\d\d/);
    await expect(page.locator("#live-results li").nth(2)).toContainText("Did not finish");
    await expect(page.locator("#live-results li[aria-current=true]")).toHaveCount(1);
  }
  const times = await a.locator("#live-results li span:last-child").allTextContents();
  expect(times[0] <= times[1]).toBe(true);
  expect(await a.evaluate(() => window.__game.account().races)).toBe(races);
  expect(calls).toEqual([]);
  await tapId(a, "#back-to-lobby");
  await expect(a.locator("#lobby-room")).toBeVisible();
  await expect(a.locator("#lobby-members li[data-ready=true]")).toHaveCount(0);
  expect(await a.evaluate(() => JSON.stringify({ ...localStorage }))).toBe(stored);
});

test("early start: the lights wait for the clock, and a second start does nothing", async ({
  browser,
}, testInfo) => {
  const { server, page, start } = await stage(browser, testInfo);
  await page.evaluate(() => {
    window.__game.client().offset = null;
    window.__first = null;
  });
  await start(Date.now() + 5000);
  await expect.poll(() => phase(page)).toBe("countdown");
  await page.evaluate(() => (window.__first = window.__game.race()));
  await start(Date.now() + 9000);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__game.race() === window.__first)).toBe(true);
  await racing(page);
  await server.close();
});

test("late start: a start heard after the lights time starts its lights late, and the race with them", async ({
  browser,
}, testInfo) => {
  const { server, page, start } = await stage(browser, testInfo);
  await start(Date.now() + 500);
  await expect.poll(() => phase(page)).toBe("countdown");
  const began = Date.now();
  await expect(page.locator("#lights")).toBeVisible();
  await racing(page);
  expect(Date.now() - began).toBeGreaterThan(2000);
  await server.close();
});

test("newest state: Back to lobby shows the room sent after the results", async ({
  browser,
}, testInfo) => {
  const { server, page, state, start } = await stage(browser, testInfo);
  await start(Date.now() + 1000);
  await racing(page);
  server.send({
    type: "results",
    results: [
      { id: "boss", name: "Slow Owl", steps: 600 },
      { id: "me", name: "Quick Fox", steps: null },
    ],
  });
  server.send(state({ laps: 4 }));
  await expect(page.locator("#live-results li")).toHaveCount(2);
  await tapId(page, "#back-to-lobby");
  await expect(page.locator("#lobby-track")).toContainText("4 laps");
  await expect(page.locator("#lobby-members li[data-ready=true]")).toHaveCount(1);
  await server.close();
});

test("stalled sender: a car with no message for 2 seconds is dimmed, and moves again after one", async ({
  browser,
}, testInfo) => {
  const { server, page, start } = await stage(browser, testInfo);
  await start(Date.now() + 1000);
  await racing(page);
  const at = (x) => ({ type: "pos", id: "boss", x, y: 150, h: 0, f: 100, n: 10 });
  server.send(at(150));
  await page.waitForTimeout(80);
  server.send(at(200));
  await expect.poll(async () => (await others(page))?.[0]?.dim).toBe(false);
  const first = (await others(page))[0];
  await expect.poll(async () => (await others(page))[0].dim, { timeout: 5000 }).toBe(true);
  const frozen = (await others(page))[0];
  await page.waitForTimeout(300);
  expect((await others(page))[0].x).toBe(frozen.x);
  expect(frozen.x).toBe(2);
  expect(frozen.x).toBeGreaterThan(first.x - 1);
  server.send(at(400));
  server.send(at(450));
  await expect.poll(async () => (await others(page))[0].dim).toBe(false);
  await expect.poll(async () => (await others(page))[0].x).toBeGreaterThan(frozen.x);
  await server.close();
});

test("dropped: a connection that drops mid-race says Connection lost with a Menu button", async ({
  browser,
}, testInfo) => {
  const { server, page, start } = await stage(browser, testInfo);
  await start(Date.now() + 1000);
  await racing(page);
  server.drop();
  await server.close();
  await expect(page.locator("#lobby-notice-text")).toHaveText("Connection lost");
  await tapId(page, "#lobby-notice-menu");
  await expect(page.locator("#home")).toBeVisible();
});

test("names: Big by default; Small and Off apply at once, from the pause panel", async ({
  browser,
}, testInfo) => {
  const { pages, start } = await lobby(browser, testInfo);
  const [a, b] = pages;
  const nameA = await accountName(a);
  await start();
  await racing(a);
  await racing(b);
  const tags = () => b.evaluate(() => window.__game.scene().remoteNameTags);
  await expect.poll(tags).toEqual([{ text: nameA, scale: 1 }]);
  await tapId(b, "#pause");
  await tapId(b, "#pause-settings");
  await expect(b.locator('[data-names="big"]')).toHaveAttribute("aria-pressed", "true");
  await tapId(b, '[data-names="small"]');
  await expect.poll(tags).toEqual([{ text: nameA, scale: 0.6 }]);
  await tapId(b, '[data-names="off"]');
  await expect.poll(tags).toEqual([]);
  expect((await b.evaluate(() => window.__game.scene())).remotes).toHaveLength(1);
  await tapId(b, "#settings-back");
  await expect(b.locator("#paused")).toBeVisible();
});

const RED = { primary: "red", secondary: "white", pattern: "single" };
const scene = (page) => page.evaluate(() => window.__game.scene());

test("looks: every phone draws every car in the look the lobby gave it, no two alike", async ({
  browser,
}, testInfo) => {
  // Four phones, all with the default look: the lobby changes the three who join.
  const { pages, start } = await lobby(browser, testInfo, { guests: 3 });
  await start();
  for (const page of pages) await racing(page);
  const given = ["white", "yellow", "black"].map((secondary) => ({ ...RED, secondary }));
  given.push({ ...RED, secondary: "black", pattern: "double" });
  const expected = given.map(drawnOf);
  for (const [i, page] of pages.entries()) {
    const drawn = await scene(page);
    expect(drawn.carArt).toEqual(expected[i]);
    expect(drawn.remoteArt).toEqual(expected.filter((_, j) => j !== i));
  }
});

test("leaving a race takes its suggestions with it: the next room starts with none", async ({
  browser,
}, testInfo) => {
  const { server, page, state, start } = await stage(browser, testInfo);
  server.send(state({ host: "me" }));
  await start(Date.now() + 1000);
  await racing(page);
  server.send({ type: "results", results: [{ id: "boss", name: "Slow Owl", steps: 600 }] });
  server.send(state({ host: "me" }));
  const item = { id: 1, name: "Slow Owl", track: CODE, laps: 2, count: 1, yours: false };
  server.send({ type: "suggestions", items: [item] });
  // A player taps Menu once the results are on the screen.
  await expect(page.locator("#finish")).toBeVisible();
  await tapId(page, "#finish [data-to-menu]");
  await tapMultiplayer(page);
  await tapId(page, "#lobby-join");
  await page.locator("#lobby-code").fill("ABCD");
  await tapId(page, "#lobby-join-go");
  await expect(page.locator("#lobby-room")).toBeVisible();
  await expect(page.locator("#room-suggestions li")).toHaveCount(0);
  await server.close();
});

test("suggested during the results: Back to lobby shows it in the host's room", async ({
  browser,
}, testInfo) => {
  const { server, page, state, start } = await stage(browser, testInfo);
  server.send(state({ host: "me" }));
  await start(Date.now() + 1000);
  await racing(page);
  server.send({ type: "results", results: [{ id: "boss", name: "Slow Owl", steps: 600 }] });
  server.send(state({ host: "me" }));
  await expect(page.locator("#back-to-lobby")).toBeVisible();
  const item = { id: 1, name: "Slow Owl", track: CODE, laps: 2, count: 1, yours: false };
  server.send({ type: "suggestions", items: [item] });
  await tapId(page, "#back-to-lobby");
  await expect(page.locator("#room-suggestions li")).toContainText("2 laps · from Slow Owl");
  await server.close();
});

// The spectator's view (spec 15-09): this phone is not among the racers in `start`.
const watching = async (browser, testInfo) => {
  const s = await stage(browser, testInfo);
  s.begin = () => s.server.send({ type: "start", at: Date.now() + 1000, members: ["boss"] });
  await s.begin();
  await expect.poll(() => s.page.evaluate(() => window.__game.screen())).toBe("race");
  return s;
};
const drawnScene = (page) => page.evaluate(() => window.__game.scene());

test("spectator: the start lights, no other HUD or button, and the whole track with every car", async ({
  browser,
}, testInfo) => {
  const { server, page } = await watching(browser, testInfo);
  await expect(page.locator("#lights")).toBeVisible();
  for (const id of ["#hud", "#pause", ".pad.gas", "#hint"]) {
    await expect(page.locator(id).first()).toBeHidden();
  }
  await expect(page.locator("#lights")).toBeHidden();
  const pos = { x: 150, y: 150, h: 0, f: 100, n: 1 };
  server.send({ type: "pos", id: "boss", ...pos });
  await expect.poll(async () => (await drawnScene(page)).remoteNames).toEqual(["Slow Owl"]);
  const seen = await drawnScene(page);
  expect(seen.carVisible).toBe(false);
  // The whole track, with a tile each side, is on the screen.
  const { box, view, width, height } = seen.watch;
  expect(view.x + (box.x - 1) * view.scale).toBeGreaterThanOrEqual(-0.5);
  expect(view.y + (box.y - 1) * view.scale).toBeGreaterThanOrEqual(-0.5);
  expect(view.x + (box.x + box.cols + 1) * view.scale).toBeLessThanOrEqual(width + 0.5);
  expect(view.y + (box.y + box.rows + 1) * view.scale).toBeLessThanOrEqual(height + 0.5);
  // The name is as large on screen as a racer sees it.
  expect(seen.remoteNameTags[0].scale * view.scale).toBeCloseTo(height / TILES_HIGH, 0);
  await server.close();
});

test("spectator: Esc and a tap ask to leave; Cancel stays and Leave goes to the menu", async ({
  browser,
}, testInfo) => {
  const { server, page } = await watching(browser, testInfo);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("p");
  await expect(page.locator("#confirm")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#confirm-text")).toHaveText("Leave the race?");
  await expect(page.locator("#paused")).toBeHidden();
  await tapId(page, "#confirm-cancel");
  await expect(page.locator("#confirm")).toBeHidden();
  await tapId(page, "canvas");
  await expect(page.locator("#confirm")).toBeVisible();
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#home")).toBeVisible();
  await server.close();
});

test("spectator: results close the question and show Back to lobby and Menu; the next race replaces them", async ({
  browser,
}, testInfo) => {
  const { server, page, state, begin } = await watching(browser, testInfo);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.keyboard.press("Escape");
  await expect(page.locator("#confirm")).toBeVisible();
  server.send({ type: "results", results: [{ id: "boss", name: "Slow Owl", steps: 600 }] });
  await expect(page.locator("#confirm")).toBeHidden();
  await expect(page.locator("#live-results li")).toHaveCount(1);
  await expect(page.locator("#finish-time-row")).toBeHidden();
  await expect(page.locator("#back-to-lobby")).toBeVisible();
  await expect(page.locator("#finish [data-to-menu]")).toBeVisible();
  server.send(state());
  await begin();
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await expect(page.locator("#finish")).toBeHidden();
  await expect(page.locator("#lights")).toBeVisible();
  await server.close();
});
