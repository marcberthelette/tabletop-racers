// Every full-screen menu fits the smallest phones (spec 19-01). Add each new screen to `SCREENS`.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { expectFits, SIZES } from "./layout.js";
import { hold, tap, tapId, toRace } from "./helpers.js";
import { BREAKFAST_NAMES, joinName, MAX_NAME_LENGTH } from "../src/game/track-names.js";
import { API, settle, tapMultiplayer } from "./lobby-helpers.js";

/** 50 saved tracks with the longest names the lists make; unfinished ones need no tiles. */
const fill = (page) =>
  page.addInitScript((names) => {
    names.forEach((name, i) => {
      const entry = { version: 2, name, mode: "laps", tiles: [], cols: 12, rows: 8 };
      localStorage.setItem(`tabletop-racers:track:t${i}`, JSON.stringify(entry));
    });
  }, longest(50));

/** @param {number} count */
function longest(count) {
  const { prefixes, nouns, postfixes } = BREAKFAST_NAMES;
  const names = [];
  for (const a of prefixes)
    for (const b of prefixes)
      for (const noun of nouns)
        for (const postfix of ["", ...postfixes]) {
          const name = joinName({ prefixes: [a, b], noun, postfix });
          if (a !== b && name.length <= MAX_NAME_LENGTH && name.length >= 29) names.push(name);
          if (names.length === count) return names;
        }
  return names;
}

/** Create a room, ready for a tap. */
const createRoom = async (page) => {
  await tapMultiplayer(page);
  await tapId(page, "#lobby-create");
  await expect(page.locator("#lobby-room")).toBeVisible();
  await settle(page);
};

/** Each full screen: a name and the steps that open it from the menu. */
const SCREENS = [
  ["Main menu", async () => {}],
  ["Race", async () => {}],
  ["Settings", async (page) => tap(page, "Settings")],
  [
    "What's new",
    async (page) => {
      await tap(page, "Settings");
      await tapId(page, "#open-version");
    },
  ],
  ["Account", async (page) => tap(page, "Account")],
  [
    "Car",
    async (page) => {
      await tap(page, "Account");
      await tapId(page, "#open-car");
    },
  ],
  [
    "Log in",
    async (page) => {
      await tap(page, "Account");
      await tapId(page, "#open-login");
    },
  ],
  [
    "Create account",
    async (page) => {
      await tap(page, "Account");
      await tapId(page, "#open-create");
    },
  ],
  ["Race against", async (page) => tapId(page, "#open-against")],
  [
    "Leaderboard",
    async (page) => {
      // A full board, with the longest names.
      const top = longest(10).map((name, i) => ({
        rank: i + 1,
        name,
        time: 36000 + i,
        tries: 999,
        ghost: `g${i}`,
      }));
      await page.route(/\/api\/v1\/boards\//, (route) =>
        route.fulfill({
          headers: { "Access-Control-Allow-Origin": "*" },
          json: { top, you: null, builtIn: true },
        }),
      );
      await tapId(page, "#open-board");
      await expect(page.locator("#board-rows li")).toHaveCount(10);
    },
  ],
  ["builder", async (page) => tapId(page, "#track-editor")],
  [
    "builder, More",
    async (page) => {
      await tapId(page, "#track-editor");
      await tapId(page, "#build-more");
    },
  ],
  ...["#build-manual", "#menu-generate", "#build-tiles"].map((button) => [
    `builder, ${button}`,
    async (page) => {
      await tapId(page, "#track-editor");
      await tapId(page, button);
    },
  ]),
  ["Multiplayer", async (page) => tapMultiplayer(page)],
  [
    "Multiplayer, Join",
    async (page) => {
      await tapMultiplayer(page);
      await settle(page);
      await tapId(page, "#lobby-join");
    },
  ],
  ["Multiplayer, room", createRoom],
  [
    "Multiplayer, players",
    async (page) => {
      await createRoom(page);
      await tapId(page, "#lobby-players");
    },
  ],
  [
    "Multiplayer, laps",
    async (page) => {
      await createRoom(page);
      await tapId(page, "#room-laps");
    },
  ],
  ["picker, Built in", async (page) => tapId(page, "#change-track")],
  [
    "picker, Mine",
    async (page) => {
      await tapId(page, "#change-track");
      await tapId(page, '#picker [data-tab="mine"]');
    },
  ],
];

/** Race the shown track to its finish screen. */
async function finishNow(page) {
  await tap(page, "Race");
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

/** The screens over a race (spec 19-07). The board and the live rows are put in by hand. */
const RACE_SCREENS = [
  [
    "Pause",
    async (page) => {
      await tap(page, "Race");
      await tapId(page, "#pause");
    },
  ],
  ["Finish", finishNow],
  [
    "Finish with a board",
    async (page) => {
      await finishNow(page);
      await fillRows(page, "finish-board-rows", 4);
      await page.locator("#finish-board").evaluate((el) => (el.hidden = false));
    },
  ],
  [
    "Finish, live results with 8 players",
    async (page) => {
      await finishNow(page);
      await fillRows(page, "live-results", 8);
    },
  ],
];

const fillRows = (page, id, count) =>
  page.evaluate(
    ([id, names]) => {
      const list = document.getElementById(id);
      list.hidden = false;
      list.replaceChildren(
        ...names.map((name, i) => {
          const li = document.createElement("li");
          for (const text of [String(i + 1), name, "59:59.99"]) {
            li.append(Object.assign(document.createElement("span"), { textContent: text }));
          }
          return li;
        }),
      );
    },
    [id, longest(count)],
  );

for (const [width, height] of SIZES) {
  for (const [name, openIt] of RACE_SCREENS) {
    test(`${name} fits ${width}x${height}`, async ({ page }) => {
      await hold(page, "landscape");
      await page.goto("/?test");
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
      await toRace(page);
      await openIt(page);
      await expectFits(page);
      // On the finish screen only the board or the rows scroll.
      const scrolled = await page.locator(".screen:visible").evaluate((screen) =>
        [screen, ...screen.querySelectorAll("*")]
          .filter((el) => el.scrollHeight > el.clientHeight + 1)
          .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))
          .map((el) => el.id),
      );
      expect(scrolled.filter((id) => id !== "finish-side")).toEqual([]);
    });
  }
}

for (const [width, height] of SIZES) {
  for (const [name, openIt] of SCREENS) {
    test(`${name} fits ${width}x${height}`, async ({ page }) => {
      await fill(page);
      await hold(page, "landscape");
      // The lobby screens talk to the local server.
      const lobby = name.startsWith("Multiplayer");
      await page.goto(lobby ? `/?test&api=${API}` : "/?test");
      await page.setViewportSize({ width, height });
      await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
      // The manual builder is the one screen without the frame; the builder's and the main menu
      // start at home.
      const builder = name.startsWith("builder");
      if (name !== "Main menu" && !builder && !lobby) await toRace(page);
      await openIt(page);
      await expect(page.locator(".full:visible")).toHaveCount(name.includes("manual") ? 0 : 1);
      await expectFits(page);
      if (builder) return;
      // Only the body scrolls.
      const scrolled = await page.locator(".full:visible").evaluate((full) =>
        [full, ...full.querySelectorAll("*")]
          .filter((el) => el.scrollHeight > el.clientHeight + 1)
          .filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY))
          .map((el) => el.className),
      );
      expect(scrolled.filter((c) => c !== "full-body")).toEqual([]);
    });
  }
}
