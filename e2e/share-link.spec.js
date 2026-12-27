// Share a track by a link and open one (spec 09-05), in the real game.
import { expect, test } from "@playwright/test";
import { emptyTrack } from "../src/game/builder.js";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { BREAKFAST_NAMES, readTrackName } from "../src/game/track-names.js";
import { A_TO_B, SHORT_LOOP } from "../src/game/tracks.js";
import { hold, loops, newTrack, tap, tapId, ready, toBuilder, toRace } from "./helpers.js";

const [TRACK, OTHER] = loops(2);
const CODE = String(writeCode(TRACK, "laps"));
const SHORT = String(writeCode(SHORT_LOOP, "laps"));
const SAVED = "tabletop-racers:track:";

/** Open the game, at the address a link would have. @param {import("@playwright/test").Page} page @param {string} [hash] */
async function openAt(page, hash = "") {
  await hold(page, "landscape");
  await page.goto(`/?test${hash}`);
  await ready(page);
}

/** Share is in the builder, which opens on the Race screen's track (spec 19-02). @param {import("@playwright/test").Page} page */
async function share(page) {
  await toBuilder(page);
  await tap(page, "More");
  await expect(page.locator("#build-share")).toBeVisible();
  await tap(page, "Share");
}
const builderLine = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#problems");

/** The saved tracks, as stored. @param {import("@playwright/test").Page} page */
const stored = (page) =>
  page.evaluate((prefix) => {
    const out = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) out.push(JSON.parse(localStorage.getItem(key) ?? "{}"));
    }
    return out;
  }, SAVED);

const hashNow = (/** @type {import("@playwright/test").Page} */ page) =>
  page.evaluate(() => location.hash);
const menuLine = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#menu-message");
const question = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#confirm-text");

/** The name a link's card offers: "Add Sticky Toast?" gives "Sticky Toast". @param {import("@playwright/test").Page} page */
async function offered(page) {
  await expect(question(page)).toHaveText(/^Add .+\?$/);
  const name = String(await question(page).textContent()).slice(4, -1);
  expect(readTrackName(name), `${name} is made from the lists`).not.toBeNull();
  return name;
}

test("a link to a new track asks under a list name, saves it, chooses it and starts no race", async ({
  page,
}) => {
  await openAt(page, `#t=${CODE}`);
  const shared = await offered(page);
  await tapId(page, "#confirm-ok");
  await expect(menuLine(page)).toHaveText(`New track from a link: ${shared}`);
  await expect(page.locator("#name-value")).toHaveText(shared);
  expect(await page.evaluate(() => window.__game.screen())).toBe("menu");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  expect(await hashNow(page)).toBe("");
  const saved = await stored(page);
  expect(saved).toHaveLength(1);
  expect(saved[0]).toMatchObject({ name: shared, mode: "laps", code: CODE, from: "link" });
  // The track sits in the middle of the full grid.
  expect([saved[0].cols, saved[0].rows]).toEqual([12, 8]);
});

test("the same link twice saves one track, and the second says you already have it", async ({
  page,
}) => {
  await openAt(page, `#t=${CODE}`);
  const shared = await offered(page);
  await tapId(page, "#confirm-ok");
  await expect(menuLine(page)).toContainText("New track from a link");
  await page.goto(`/?test#t=${CODE}`);
  await expect(menuLine(page)).toHaveText(`You already have ${shared} · no best time yet`);
  await expect(question(page)).toBeHidden();
  expect(await stored(page)).toHaveLength(1);
});

test("a reload after an import saves nothing again", async ({ page }) => {
  await openAt(page, `#t=${CODE}`);
  await tapId(page, "#confirm-ok");
  await expect(menuLine(page)).toContainText("New track from a link");
  await page.reload();
  await ready(page);
  await expect(question(page)).toBeHidden();
  expect(await stored(page)).toHaveLength(1);
});

test("a link to a built-in track chooses it and saves nothing", async ({ page }) => {
  await openAt(page, `#t=${SHORT}`);
  await expect(menuLine(page)).toHaveText("You already have Short loop · no best time yet");
  await expect(page.locator("#name-value")).toHaveText("Short loop");
  expect(await stored(page)).toEqual([]);
  expect(await hashNow(page)).toBe("");
});

test("Cancel saves nothing and shows the menu", async ({ page }) => {
  await openAt(page, `#t=${CODE}`);
  await tapId(page, "#confirm-cancel");
  await expect(question(page)).toBeHidden();
  expect(await stored(page)).toEqual([]);
  expect(await hashNow(page)).toBe("");
  await expect(page.locator("#name-value")).toHaveText("Short loop");
});

const changed = CODE.slice(0, -1) + (CODE.endsWith("A") ? "B" : "A");
for (const [what, hash] of /** @type {const} */ ([
  ["not a code", "#t=not-a-code"],
  ["a code with a character changed", `#t=${changed}`],
  ["two codes", `#t=${CODE}&t=${CODE}`],
  ["text after the code", `#t=${CODE}x`],
])) {
  test(`a bad link (${what}) says so, saves nothing and leaves the menu working`, async ({
    page,
  }) => {
    await openAt(page, hash);
    await expect(question(page)).toHaveText("This link does not work");
    await tapId(page, "#confirm-ok");
    await expect(question(page)).toBeHidden();
    expect(await stored(page)).toEqual([]);
    expect(await hashNow(page)).toBe("");
    await toRace(page);
    await tap(page, "Race");
    await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  });
}

test("a hostile link puts nothing into the page", async ({ page }) => {
  await openAt(page, '#t="><img id="planted" src=x onerror="window.planted=1">');
  await expect(question(page)).toHaveText("This link does not work");
  await expect(page.locator("#planted")).toHaveCount(0);
  expect(await page.evaluate(() => window.planted)).toBeUndefined();
  expect(await stored(page)).toEqual([]);
});

test("a link to an A to B track says the type is not available yet", async ({ page }) => {
  await openAt(page, `#t=${writeCode(A_TO_B, "aToB")}`);
  await expect(question(page)).toHaveText("This track type is not available yet");
  await tapId(page, "#confirm-ok");
  expect(await stored(page)).toEqual([]);
});

test("a code of a newer version says to reload", async ({ page }) => {
  await openAt(page, `#t=T7${CODE.slice(2)}`);
  await expect(question(page)).toHaveText("This link needs a newer version of the game: reload");
});

test("with 50 saved tracks a new link is not saved and says the phone is full", async ({
  page,
}) => {
  const many = loops(52);
  await openAt(page);
  await page.evaluate(
    ([tracks, prefix, words]) => {
      tracks.slice(0, 50).forEach((track, i) => {
        localStorage.setItem(
          `${prefix}t${i}`,
          JSON.stringify({
            version: 1,
            name: `${words[i]} Bowl`,
            mode: "laps",
            cols: track.cols,
            rows: track.rows,
            tiles: track.tiles,
          }),
        );
      });
    },
    [many, SAVED, BREAKFAST_NAMES.prefixes],
  );
  await page.goto(`/?test#t=${writeCode(many[51], "laps")}`);
  await ready(page);
  await expect(question(page)).toHaveText("Your phone is full of tracks: delete one first");
  await tapId(page, "#confirm-ok");
  expect(await stored(page)).toHaveLength(50);
});

test("Share hands the link to the share sheet: address, #t= and the code", async ({ page }) => {
  await openAt(page);
  await page.evaluate(() => {
    window.sharedWith = null;
    navigator.share = async (data) => void (window.sharedWith = data);
  });
  await share(page);
  await expect.poll(() => page.evaluate(() => window.sharedWith)).not.toBeNull();
  const origin = new URL(page.url()).origin;
  expect(await page.evaluate(() => window.sharedWith)).toEqual({
    text: "Race my track in Tabletop Racers",
    url: `${origin}/#t=${SHORT}`,
  });
});

test("with no share sheet the link is copied and the builder says so", async ({ page }) => {
  await openAt(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text) => void (window.copied = text) },
      configurable: true,
    });
  });
  await share(page);
  await expect(builderLine(page)).toHaveText("Link copied");
  expect(await page.evaluate(() => window.copied)).toBe(
    `${new URL(page.url()).origin}/#t=${SHORT}`,
  );
});

test("when neither works the link is shown to copy by hand", async ({ page }) => {
  await openAt(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw new Error("blocked");
        },
      },
      configurable: true,
    });
  });
  await share(page);
  await expect(page.locator("#confirm-field")).toBeVisible();
  await expect(page.locator("#confirm-field")).toHaveValue(
    `${new URL(page.url()).origin}/#t=${SHORT}`,
  );
  await expect(page.locator("#confirm-field")).toHaveJSProperty("readOnly", true);
});

test("a closed share sheet does nothing", async ({ page }) => {
  await openAt(page);
  await page.evaluate(() => {
    navigator.share = async () => {
      throw new DOMException("closed", "AbortError");
    };
  });
  await share(page);
  await page.waitForTimeout(300);
  await expect(question(page)).toBeHidden();
  await expect(builderLine(page)).not.toContainText("Link");
});

test("an unfinished track has no Share button in the builder", async ({ page }) => {
  await openAt(page);
  await newTrack(page);
  await tap(page, "More");
  await expect(page.locator("#build-share")).toBeHidden();
  await tap(page, "Close");
  await page.evaluate(() => window.__game.generate(7));
  await tap(page, "More");
  await expect(page.locator("#build-share")).toBeVisible();
});

test("round trip: a track built and shared is raced from its link on a phone with empty storage", async ({
  page,
}) => {
  await openAt(page);
  await newTrack(page);
  const built = generateLap(11, emptyTrack(), { extras: true });
  const code = String(writeCode(built, "laps"));
  await page.evaluate(() => {
    window.sharedWith = null;
    navigator.share = async (data) => void (window.sharedWith = data);
  });
  await page.evaluate(() => window.__game.generate(11));
  await tap(page, "More");
  await tap(page, "Share");
  await expect.poll(() => page.evaluate(() => window.sharedWith)).not.toBeNull();
  const { url } = await page.evaluate(() => window.sharedWith);
  expect(url.endsWith(`/#t=${code}`)).toBe(true);

  const friend = await page.context().newPage();
  await friend.setViewportSize({ width: 844, height: 390 });
  await friend.goto(`/?test#t=${code}`);
  await friend.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await expect(friend.locator("#confirm-text")).toHaveText(/^Add .+\?$/);
  await tapId(friend, "#confirm-ok");
  await expect(friend.locator("#menu-message")).toContainText("New track from a link");
  expect(await friend.evaluate(() => window.__game.code())).toBe(code);
  await tap(friend, "Race");
  await expect.poll(() => friend.evaluate(() => window.__game.screen())).toBe("race");
  expect(await friend.evaluate(() => window.__game.race().state.phase)).toBeTruthy();
});

test("a link that arrives in the builder waits for the menu", async ({ page }) => {
  await openAt(page);
  await newTrack(page);
  await page.evaluate((hash) => (location.hash = hash), `#t=${writeCode(OTHER, "laps")}`);
  await page.waitForTimeout(300);
  await expect(question(page)).toBeHidden();
  await tap(page, "Back");
  await expect(question(page)).toHaveText(/^Add .+\?$/);
});
