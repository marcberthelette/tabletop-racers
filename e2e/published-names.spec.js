// Published names and versions in the game (specs 20-03, 20-04 and 20-06) against the real server,
// its database in memory. The server keeps what is published for the whole run, and a name is held
// by one track: every test has layouts and names of its own.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import {
  hold,
  loops,
  openBuilder,
  pickCard,
  ready,
  syncOn,
  tap,
  tapId,
  toHome,
  toRace,
} from "./helpers.js";

const API = "http://127.0.0.1:4174";
const LAYOUTS = loops(14).slice(6);

/** @param {import("@playwright/test").Page} page @param {string} name @param {typeof LAYOUTS[0]} track */
async function seed(page, name, track) {
  await page.evaluate(([name, track]) => {
    localStorage.setItem(
      "tabletop-racers:track:kitchen",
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
  await ready(page);
}

/** Choose a saved track on the Race screen and drive it to the finish. */
async function raceIt(
  /** @type {import("@playwright/test").Page} */ page,
  /** @type {string} */ name,
) {
  await tapId(page, "#change-track");
  await pickCard(page, name);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await drive(page);
}

/** Drive the race on screen to its finish panel. */
async function drive(/** @type {import("@playwright/test").Page} */ page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

/** The game with Sync on and one saved track, raced once so that it has a best time. */
async function setUp(
  /** @type {import("@playwright/test").Page} */ page,
  /** @type {string} */ name,
  /** @type {typeof LAYOUTS[0]} */ track,
) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  await seed(page, name, track);
  await syncOn(page);
  await raceIt(page, name);
}

const question = (/** @type {import("@playwright/test").Page} */ page) =>
  page.locator("#confirm-text");
const line = (/** @type {import("@playwright/test").Page} */ page) => page.locator("#problems");

/** Say yes to the after-race question. @param {import("@playwright/test").Page} page */
async function publishAfterRace(page) {
  await expect(question(page)).toContainText("Publish this track?");
  await tapId(page, "#confirm-ok");
  await expect(question(page)).toHaveText("Published: anyone can now race it");
  await tapId(page, "#confirm-ok");
}

/** Open More on the builder. @param {import("@playwright/test").Page} page */
async function more(page) {
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "More");
  await expect(page.locator("#build-new")).toBeVisible();
}

/** Put a name in the four boxes. @param {import("@playwright/test").Page} page */
async function choose(page, /** @type {string} */ first, /** @type {string} */ noun) {
  await page.locator("#name-prefix1").selectOption(first);
  await page.locator("#name-prefix2").selectOption("");
  await page.locator("#name-noun").selectOption(noun);
  await page.locator("#name-postfix").selectOption("");
}

/** Forget everything on the device but the account: a new phone, logged in. */
async function newPhone(/** @type {import("@playwright/test").Page} */ page) {
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key !== "tabletop-racers:account") localStorage.removeItem(key);
    }
  });
  await page.reload();
  await ready(page);
}

test("the author renames a published track, publishes a new version and finds it on a new phone", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setUp(page, "Jammy Toast", LAYOUTS[0]);
  await publishAfterRace(page);
  await tap(page, "Menu");
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await pickCard(page, "Jammy Toast");

  // Rename: unchanged tiles, so nothing is asked first.
  await more(page);
  await expect(page.locator("#build-publish")).toBeHidden();
  await expect(page.locator("#build-rename")).toBeVisible();
  await tapId(page, "#build-rename");
  await expect(page.locator("#save-title")).toHaveText("Rename");
  await choose(page, "Gooey", "Toast");
  await tapId(page, "#save-confirm");
  await expect(line(page)).toHaveText("Renamed");

  // A new version: change the tiles and save; the published name stays, with no name boxes.
  await page.evaluate(() => void window.__game.generate(9001));
  await expect(question(page)).toHaveText("Replace the tiles on the grid?");
  await tapId(page, "#confirm-ok");
  await tap(page, "Save");
  await expect(page.locator("#name-picker")).toBeHidden();
  await expect(page.locator("#save-confirm")).toHaveText("Replace Gooey Toast");
  await tapId(page, "#save-confirm");

  await more(page);
  await expect(page.locator("#build-publish")).toBeVisible();
  await tapId(page, "#build-publish");
  await expect(question(page)).toHaveText(
    "Publish Gooey Toast as a new version? It starts an empty board",
  );
  await tapId(page, "#confirm-ok");
  await expect(line(page)).toHaveText("Published the new version");

  // The same player on a phone with nothing on it: the track is offered under Mine.
  await newPhone(page);
  await toHome(page);
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await tapId(page, '#picker [data-tab="mine"]');
  await expect(page.locator("#picker-cards")).toContainText("Gooey Toast");
  await pickCard(page, "Gooey Toast");
  await expect(line(page)).toContainText("Gooey Toast");
  await more(page);
  await expect(page.locator("#build-rename")).toBeVisible();
});

test("a taken name keeps the name card open with another chosen", async ({ page }) => {
  test.setTimeout(120_000);
  await setUp(page, "Zesty Toast", LAYOUTS[1]);
  await publishAfterRace(page);
  // Another track of the same player, published, then renamed to the name the first one holds.
  await tap(page, "Menu");
  await toHome(page);
  await seed(page, "Tangy Toast", LAYOUTS[2]);
  await raceIt(page, "Tangy Toast");
  await publishAfterRace(page);
  await tap(page, "Menu");
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await pickCard(page, "Tangy Toast");
  await more(page);
  await tapId(page, "#build-rename");
  await choose(page, "Zesty", "Toast");
  await tapId(page, "#save-confirm");
  await expect(page.locator("#save-message")).toHaveText("That name is taken");
  await expect(page.locator("#name-line")).not.toHaveText("Zesty Toast");
  await tapId(page, "#save-confirm");
  await expect(line(page)).toHaveText("Renamed");
});

test("another player's phone shows the published name and offers no Publish or Rename", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setUp(page, "Nutty Toast", LAYOUTS[3]);
  await publishAfterRace(page);

  // Another player saved the same layout under a name of their own.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await ready(page);
  await seed(page, "Fruity Toast", LAYOUTS[3]);
  await syncOn(page, "512093");
  await tapId(page, "#change-track");
  // Choosing it asks for its board, and the phone's copy takes the published name.
  await pickCard(page, "Fruity Toast");
  await expect(page.locator("#name-value")).toHaveText("Nutty Toast");
  await toHome(page);
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await pickCard(page, "Nutty Toast");
  // The first opening of More asks whose it is; what it offers follows.
  await more(page);
  await tapId(page, "#more-close");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).some((k) => k.startsWith("tabletop-racers:owner:")),
      ),
    )
    .toBe(true);
  await more(page);
  await expect(page.locator("#build-publish")).toBeHidden();
  await expect(page.locator("#build-rename")).toBeHidden();
});

test("the longest name, the name card and the More panel fit a 568x320 screen", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setUp(page, "Smoky Toast", LAYOUTS[4]);
  await publishAfterRace(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, "Menu");
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await pickCard(page, "Smoky Toast");
  await more(page);
  await expect(page.locator("#build-rename")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#build-delete")).toBeInViewport({ ratio: 1 });
  await tapId(page, "#build-rename");
  await expect(page.locator("#save-confirm")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#save-cancel")).toBeInViewport({ ratio: 1 });

  // The longest name there is, then every control of the Race screen with it.
  await page.locator("#name-prefix1").selectOption("Crunchy");
  await page.locator("#name-prefix2").selectOption("Buttery");
  await page.locator("#name-noun").selectOption("Pancake");
  await page.locator("#name-postfix").selectOption("Circuit");
  await tapId(page, "#save-confirm");
  await expect(line(page)).toHaveText("Renamed");
  await tap(page, "Back");
  await toRace(page);
  await expect(page.locator("#name-value")).toHaveText("Crunchy Buttery Pancake Circuit");
  for (const control of ["#race-back", "#change-track", "#laps-more", "#laps-less"]) {
    await expect(page.locator(control)).toBeInViewport({ ratio: 1 });
  }
});

const snapshot = (/** @type {import("@playwright/test").Page} */ page) =>
  page.evaluate(() => Object.entries(localStorage));

/** Put the device back as it was, and reload. */
async function restore(
  /** @type {import("@playwright/test").Page} */ page,
  /** @type {[string, string][]} */ entries,
) {
  await page.evaluate((entries) => {
    localStorage.clear();
    for (const [key, value] of entries) localStorage.setItem(key, value);
  }, entries);
  await page.reload();
  await ready(page);
}

/** From the Race screen or the main menu, open a saved track in the builder. */
async function openSaved(
  /** @type {import("@playwright/test").Page} */ page,
  /** @type {string} */ name,
) {
  await toHome(page);
  await openBuilder(page);
  await tap(page, "Open");
  await pickCard(page, name);
}

/** New tiles on the grid. */
async function change(
  /** @type {import("@playwright/test").Page} */ page,
  /** @type {number} */ n,
) {
  await page.evaluate((n) => void window.__game.generate(n), n);
  await expect(question(page)).toHaveText("Replace the tiles on the grid?");
  await tapId(page, "#confirm-ok");
}

/** Save over the published track: no name boxes. */
async function replace(/** @type {import("@playwright/test").Page} */ page) {
  await tap(page, "Save");
  await expect(page.locator("#name-picker")).toBeHidden();
  await tapId(page, "#save-confirm");
}

test("an older copy is updated, or keeps its own changes and is warned before replacing", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await setUp(page, "Salty Toast", LAYOUTS[5]);
  await publishAfterRace(page);
  await tap(page, "Menu");
  const old = await snapshot(page);

  // Publish a second version.
  await openSaved(page, "Salty Toast");
  await change(page, 9003);
  await replace(page);
  await more(page);
  await tapId(page, "#build-publish");
  await tapId(page, "#confirm-ok");
  await expect(line(page)).toHaveText("Published the new version");

  // Offline, the copy of the first version stays as it is.
  await restore(page, old);
  await page.route(`${API}/**`, (route) => route.abort());
  await openSaved(page, "Salty Toast");
  await expect(line(page)).toHaveText("Salty Toast: ready to race");

  // An answer that arrives after the grid was changed leaves it alone.
  await page.unroute(`${API}/**`);
  await restore(page, old);
  await page.route(`${API}/api/v1/players/*/surfaced-tracks`, async (route) => {
    await new Promise((done) => setTimeout(done, 3000));
    await route.continue();
  });
  const answered = page.waitForResponse(/\/players\/[^/]+\/surfaced-tracks$/);
  await openSaved(page, "Salty Toast");
  await change(page, 9006);
  await answered;
  await page.waitForTimeout(500);
  await expect(line(page)).not.toHaveText("Updated to the latest version");
  await page.unroute(`${API}/api/v1/players/*/surfaced-tracks`);

  // Online, it takes the newest.
  await page.unroute(`${API}/**`);
  await restore(page, old);
  await openSaved(page, "Salty Toast");
  await expect(line(page)).toHaveText("Updated to the latest version");

  // Changes of its own are kept: saved offline, with no name boxes while the owner is unknown.
  await restore(
    page,
    old.filter(([key]) => !key.startsWith("tabletop-racers:owner:")),
  );
  await page.route(`${API}/**`, (route) => route.abort());
  await openSaved(page, "Salty Toast");
  await change(page, 9004);
  await replace(page);
  await page.unroute(`${API}/**`);
  await page.reload();
  await ready(page);
  await page.setViewportSize({ width: 568, height: 320 });
  await toHome(page);
  await openBuilder(page);
  await expect(question(page)).toContainText("A newer version is available");
  await expect(page.locator("#confirm-ok")).toBeInViewport({ ratio: 1 });
  await tapId(page, "#confirm-ok");

  // Publishing over the newer one asks first; Cancel sends nothing.
  let sent = 0;
  page.on("request", (r) => {
    if (r.method() === "PUT" && !r.postData()?.includes('"ask"')) sent++;
  });
  await more(page);
  await tapId(page, "#build-publish");
  await expect(question(page)).toHaveText("This replaces a newer version. Publish?");
  await tapId(page, "#confirm-cancel");
  await expect(question(page)).toBeHidden();
  expect(sent).toBe(0);
});

test("a changed track publishes as a new one, and Sync off refuses a rename", async ({ page }) => {
  test.setTimeout(120_000);
  await setUp(page, "Stale Toast", LAYOUTS[6]);
  await publishAfterRace(page);
  await tap(page, "Menu");
  await openSaved(page, "Stale Toast");
  await change(page, 9005);
  await replace(page);
  // Publish as needs a best time on the new tiles: race them, and say not now to a new version.
  await tap(page, "Back");
  await toRace(page);
  await raceIt(page, "Stale Toast");
  await expect(question(page)).toHaveText(
    "Publish the new version of Stale Toast? It starts an empty board",
  );
  await tapId(page, "#confirm-cancel");
  await tap(page, "Menu");
  await openSaved(page, "Stale Toast");
  await more(page);
  await tapId(page, "#build-publish-as");
  await expect(page.locator("#save-title")).toHaveText("Publish as");
  await choose(page, "Crumbly", "Toast");
  await tapId(page, "#save-confirm");
  await expect(line(page)).toHaveText("Published: anyone can now race it");

  await page.evaluate(() => {
    const account = JSON.parse(localStorage.getItem("tabletop-racers:account") ?? "{}");
    delete account.token;
    localStorage.setItem("tabletop-racers:account", JSON.stringify(account));
  });
  await page.reload();
  await ready(page);
  await openSaved(page, "Crumbly Toast");
  await more(page);
  await tapId(page, "#build-rename");
  await expect(line(page)).toHaveText("Turn Sync on to rename");
});
