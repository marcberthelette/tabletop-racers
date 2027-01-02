// Account and Sync against the real server, its database in memory (spec 09-01, reworked by
// spec 07-07). Best times are keyed by a track's code (spec 10-03): these tests seed one more best
// under a made-up code, `best:<code>:<mode>:<laps>`, next to the best the race itself saves.
import { expect, test } from "@playwright/test";
import { EVERY, FIELDS, writeGhost } from "../src/game/ghost.js";
import { autopilot } from "../tests/autopilot.js";
import { NONE, hold, race, tap, tapId, ready } from "./helpers.js";

const API = "http://127.0.0.1:4174";
const ACCOUNT = "tabletop-racers:account";
const CODE = "T1lAbcdEF-_9";
const PIN = "402913";

/**
 * Open the game talking to the test server, and record every call that reaches it.
 * @param {import("@playwright/test").Page} page
 * @param {Record<string, unknown>} [account] what the phone already holds
 */
export async function openSynced(page, account) {
  /** @type {{ method: string, path: string, body: any }[]} */
  const calls = [];
  page.on("request", (r) => {
    if (r.url().startsWith(API) && r.method() !== "OPTIONS") {
      const text = r.postData();
      calls.push({
        method: r.method(),
        path: r.url().slice(API.length),
        body: text ? JSON.parse(text) : null,
      });
    }
  });
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  if (account) {
    // The game has started, so it no longer writes over what is put on the phone here.
    await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
    await page.evaluate(
      ([key, value]) => {
        const now = JSON.parse(localStorage.getItem(key) ?? "{}");
        localStorage.setItem(key, JSON.stringify({ ...now, ...value }));
      },
      [ACCOUNT, account],
    );
    await page.reload();
  }
  await ready(page);
  return calls;
}

/** The phone's account as the game keeps it. @param {import("@playwright/test").Page} page */
export const accountOf = (page) => page.evaluate(() => window.__game.account());

/**
 * A best time on a track keyed by its code, as spec 10-03 keys them, with the ghost it was set
 * with: a time goes up only with one (spec 36-04). The code is made up, so no gates judge it.
 */
export const saveCodedBest = (page, time = 500, laps = 3, code = CODE) => {
  const samples = new Int16Array((Math.floor(time / EVERY) + 1) * FIELDS);
  return page.evaluate(
    ([c, t, l, ghost]) => {
      localStorage.setItem(`tabletop-racers:best:${c}:laps:${l}`, String(t));
      localStorage.setItem(`tabletop-racers:ghost:${c}:laps:${l}`, ghost);
    },
    [code, time, laps, writeGhost({ time, samples }, 1)],
  );
};

/** Race Short loop for one lap to the finish panel. @param {import("@playwright/test").Page} page */
export async function finishRace(page) {
  await race(page, "Short loop", 1);
  await page.evaluate(
    ([source, none]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      // Through the game's own step, which records the ghost the time is sent with.
      while (r.state.phase === "countdown") window.__game.step(none);
      for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
    },
    [autopilot.toString(), NONE],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

/** From the menu, open the Account screen. @param {import("@playwright/test").Page} page */
export async function openAccount(page) {
  await tap(page, "Account");
  await expect(page.locator("#account")).toBeVisible();
}

/**
 * From a guest's Account screen: New, the two PINs, Create. The name lists start where they are.
 * @param {import("@playwright/test").Page} page
 */
export async function createAccount(page, pin = PIN) {
  await tapId(page, "#open-create");
  await expect(page.locator("#create")).toBeVisible();
  await page.locator("#create-pin").fill(pin);
  await page.locator("#create-again").fill(pin);
  await tapId(page, "#create-go");
}

test("nothing is sent at first: seven finished races make no call to the server", async ({
  page,
}) => {
  const calls = await openSynced(page);
  for (let i = 0; i < 7; i++) {
    await finishRace(page);
    await tap(page, "Menu");
  }
  expect((await accountOf(page)).races).toBe(7);
  await expect(page.locator("#account")).toBeHidden();
  expect(calls).toEqual([]);
});

test("the 8th-race panel is the guest Account screen, once: Back returns to the finish panel", async ({
  page,
}) => {
  const calls = await openSynced(page, { races: 7 });
  await finishRace(page);
  const panel = page.locator("#account");
  await expect(panel).toBeVisible();
  await expect(page.locator("#account-ask")).toBeVisible();
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account", exact: true })).toBeVisible();
  // Back only: the other icons stay on the menu's screens.
  await expect(page.getByRole("button", { name: "Back" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Settings" })).toBeHidden();
  await tap(page, "Back");
  await expect(page.locator("#finish")).toBeVisible();
  await expect(panel).toBeHidden();
  expect(calls).toEqual([]);

  // It shows once: the next race finishes without it.
  await tap(page, "Menu");
  await finishRace(page);
  await expect(panel).toBeHidden();
});

test("a phone already past 8 races, or logged in, is never shown the panel", async ({ page }) => {
  await openSynced(page, { races: 12, panel: true });
  await finishRace(page);
  await expect(page.locator("#account")).toBeHidden();
  await tap(page, "Menu");

  const other = await openSynced(page, { races: 7 });
  expect(other).toEqual([]);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await tap(page, "Back");
  await finishRace(page);
  await expect(page.locator("#account")).toBeHidden();
  expect((await accountOf(page)).panel).toBe(true);
});

test("a guest's Account screen: (guest), Log in and Create account, no Sync switch; Settings has no racer name", async ({
  page,
}) => {
  await openSynced(page);
  await openAccount(page);
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  await expect(page.getByRole("button", { name: "Log in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create account", exact: true })).toBeVisible();
  await expect(page.locator("#row-sync")).toBeHidden();
  await expect(page.locator("#account-bar")).toBeHidden();
  await expect(page.locator("#account-ask")).toBeHidden();
  await expect(page.getByText("Guests play fully")).toBeVisible();
  const link = page.getByRole("link", { name: "Privacy" }).first();
  await expect(link).toHaveAttribute("href", "./privacy.html");
  expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await accountOf(page)).token).toBeNull();
});

test("New: Create is off until the PINs match and are strong; the mismatch is said", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await tapId(page, "#open-create");
  const create = page.locator("#create-go");
  await expect(create).toBeDisabled();
  await page.locator("#create-pin").fill("402913");
  await page.locator("#create-again").fill("402914");
  await expect(page.locator("#create-line")).toHaveText("The two PINs do not match");
  await expect(create).toBeDisabled();
  for (const easy of ["123456", "000000"]) {
    await page.locator("#create-pin").fill(easy);
    await page.locator("#create-again").fill(easy);
    await expect(page.locator("#create-line")).toHaveText(/too easy/);
    await expect(create).toBeDisabled();
  }
  await page.locator("#create-pin").fill(PIN);
  await page.locator("#create-again").fill(PIN);
  await expect(page.locator("#create-line")).toHaveText("");
  await expect(create).toBeEnabled();
  await expect(
    page.locator("#create").getByText("Times set on this phone will be sent to this account."),
  ).toBeVisible();
  expect(calls).toEqual([]);
});

/**
 * A racer name nobody holds. There are only 676, and every test shares the server and draws one at
 * random, so a name a test counts on getting is asked for first: the server offers a free one for a
 * name that is taken.
 * @param {import("@playwright/test").APIRequestContext} request
 */
async function freeName(request) {
  const ask = () =>
    request.put(`${API}/api/v1/players/${crypto.randomUUID()}`, {
      data: { name: "Funky Pickle", pin: "552018" },
    });
  await ask();
  const answer = await ask();
  expect(answer.status()).toBe(409);
  return (await answer.json()).suggestion;
}

test("New claims the name, turns Sync on, sends the guest's bests, and shows the name and Sync", async ({
  page,
  request,
}) => {
  const calls = await openSynced(page, { name: await freeName(request) });
  await saveCodedBest(page, 500);
  await saveCodedBest(page, 300, 1);
  const { name } = await accountOf(page);
  await openAccount(page);
  // The lists start at the name this phone already holds.
  const [adjective, noun] = name.split(" ");
  await tapId(page, "#open-create");
  await expect(page.locator("#create-adjective")).toHaveValue(adjective);
  await expect(page.locator("#create-noun")).toHaveValue(noun);
  await page.locator("#create-pin").fill(PIN);
  await page.locator("#create-again").fill(PIN);
  await tapId(page, "#create-go");
  await expect(page.locator("#create")).toBeHidden();
  await expect(page.locator("#account-name")).toHaveText(name);
  await expect(page.locator('[data-sync="sync"]')).toHaveAttribute("aria-pressed", "true");
  // With Sync on the game also reads the chosen track's ghost (spec 18-02) and record (spec 19-02),
  // about a second later, so whether they are already here depends on how fast the test runs.
  const background = /^\/api\/v1\/(players\/[^/]+\/ghosts|boards)\//;
  await expect
    .poll(() =>
      calls
        .filter((c) => !(c.method === "GET" && background.test(c.path)))
        .map((c) => `${c.method} ${c.path.split("/")[3]}`),
    )
    .toEqual(["PUT players", "GET version", "POST runs"]);
  expect(calls[0].body).toEqual({
    name,
    pin: PIN,
    look: { primary: "red", secondary: "white", pattern: "single" },
  });
  expect(calls.find((c) => c.path === "/api/v1/runs").body.runs).toHaveLength(2);
  const after = await accountOf(page);
  expect([after.choice, !!after.token]).toEqual(["sync", true]);
  // The PIN is never kept, and the fields are clear.
  expect(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))).not.toContain(PIN);
  await expect(page.locator("#create-pin")).toHaveValue("");
});

test("a taken name: the server's free name is taken, with the same line as before", async ({
  page,
  request,
}) => {
  const taken = "Funky Pickle";
  const other = await request.put(`${API}/api/v1/players/${crypto.randomUUID()}`, {
    data: { name: taken, pin: "552018" },
  });
  expect([201, 409]).toContain(other.status());
  await openSynced(page, { name: taken });
  await openAccount(page);
  await createAccount(page);
  await expect(page.locator("#account-line")).toHaveText(
    new RegExp(`^${taken} was taken: you are `),
  );
  const { name } = await accountOf(page);
  expect(name).not.toBe(taken);
  await expect(page.locator("#account-name")).toHaveText(name);
});

test("New with the server away: Not available right now, and the player stays a guest", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await page.route(`${API}/**`, (route) => route.abort());
  await createAccount(page);
  await expect(page.locator("#create-line")).toHaveText("Not available right now");
  await expect(page.locator("#create-pin")).toHaveValue("");
  const after = await accountOf(page);
  expect([after.token, after.choice]).toEqual([null, "pause"]);
  await page.unroute(`${API}/**`);
  await tapId(page, "#create-back");
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("the Sync switch: a new account is On; Off is Pause, keeps the account and sends nothing", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const on = page.locator('[data-sync="sync"]');
  const off = page.locator('[data-sync="pause"]');
  await expect(on).toHaveAttribute("aria-pressed", "true");
  await tapId(page, '[data-sync="pause"]');
  await expect(off).toHaveAttribute("aria-pressed", "true");
  await expect(on).toHaveAttribute("aria-pressed", "false");
  const account = await accountOf(page);
  expect([account.choice, !!account.token]).toEqual(["pause", true]);
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([]);
  const before = calls.length;
  await saveCodedBest(page, 400);
  await page.reload();
  await ready(page);
  expect(calls.length).toBe(before);
});

test("Opt out asks first: Cancel changes nothing; confirming makes the player a guest and deletes the server's copy", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await saveCodedBest(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => calls.some((c) => c.path === "/api/v1/runs")).toBe(true);
  const { id, name } = await accountOf(page);

  await tapId(page, "#opt-out");
  await expect(page.locator("#confirm")).toBeVisible();
  await expect(page.locator("#confirm-text")).toHaveText(
    /Your times on the server are deleted, and tracks you published stay, by a former racer\. Times on this phone will be sent to the next account that logs in here\./,
  );
  await tap(page, "Cancel");
  await expect(page.locator('[data-sync="sync"]')).toHaveAttribute("aria-pressed", "true");
  expect((await accountOf(page)).token).toBeTruthy();

  await tapId(page, "#opt-out");
  await tapId(page, "#confirm-ok");
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: `/api/v1/players/${id}` });
  const after = await accountOf(page);
  expect([after.choice, after.token]).toEqual(["optout", null]);
  expect(after.id).not.toBe(id);
  expect(after.name).not.toBe(name);
  await expect(page.locator("#row-sync")).toBeHidden();
});

test("Delete my times asks first and deletes the times on the server; Log out asks first and shows Guest", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await saveCodedBest(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => calls.some((c) => c.path === "/api/v1/runs")).toBe(true);
  const { id } = await accountOf(page);

  await tap(page, "Delete my times");
  await expect(page.locator("#confirm")).toBeVisible();
  await tap(page, "Cancel");
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  await tap(page, "Delete my times");
  await tap(page, "Delete");
  await expect(page.locator("#account-line")).toHaveText("Your times on the server are deleted");
  expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: `/api/v1/players/${id}/runs` });

  await tap(page, "Log out");
  await expect(page.locator("#confirm")).toBeVisible();
  await tap(page, "Log out");
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  const out = await accountOf(page);
  expect(out.token).toBeNull();
  expect(out.id).not.toBe(id);
  expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: `/api/v1/players/${id}/token` });
});

test("Log in on another phone: a wrong PIN is refused, the right one makes it the same player", async ({
  page,
  browser,
}, testInfo) => {
  await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const first = await accountOf(page);

  const context = await browser.newContext(testInfo.project.use);
  const second = await context.newPage();
  const calls = await openSynced(second);
  await saveCodedBest(second);
  await openAccount(second);
  await tapId(second, "#open-login");
  await expect(second.locator("#login")).toBeVisible();
  const [adjective, noun] = first.name.split(" ");
  await second.locator("#login-adjective").selectOption(adjective);
  await second.locator("#login-noun").selectOption(noun);
  await second.locator("#login-pin").fill("402914");
  await tapId(second, "#login-go");
  await expect(second.locator("#login-line")).toHaveText("Wrong name or PIN");
  await expect(second.locator("#login-pin")).toHaveValue("");
  await second.locator("#login-pin").fill(PIN);
  await tapId(second, "#login-go");
  await expect(second.locator("#login")).toBeHidden();
  await expect(second.locator("#account-name")).toHaveText(first.name);
  await expect(second.locator('[data-sync="sync"]')).toHaveAttribute("aria-pressed", "true");
  const after = await accountOf(second);
  expect([after.id, after.name, after.choice]).toEqual([first.id, first.name, "sync"]);
  await expect.poll(() => calls.find((c) => c.path === "/api/v1/runs")?.body.id).toBe(first.id);
  await context.close();
});

test("Esc closes a pop-up before the Account screen, and Account before the menu", async ({
  page,
}) => {
  await openSynced(page);
  await openAccount(page);
  await tapId(page, "#open-login");
  await expect(page.locator("#login")).toBeVisible();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
  await page.keyboard.press("Escape");
  await expect(page.locator("#login")).toBeHidden();
  await expect(page.locator("#account")).toBeVisible();
  await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
  await page.keyboard.press("Escape");
  await expect(page.locator("#account")).toBeHidden();
  await expect(page.locator("#menu")).toBeVisible();
});

test("only what is listed is sent: ID, rules version, send ID, tries, fingerprint, mode, laps, time and ghost, never the code", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await tap(page, "Back");
  await saveCodedBest(page);
  await finishRace(page);
  await expect.poll(() => calls.filter((c) => c.path === "/api/v1/runs").length).toBeGreaterThan(0);
  const post = calls.filter((c) => c.path === "/api/v1/runs").at(-1);
  expect(Object.keys(post.body).sort()).toEqual(["id", "rules", "runs", "send", "tries"]);
  expect(post.body.rules).toEqual(expect.any(Number));
  expect(post.body.send).toMatch(/^[0-9a-f-]{36}$/);
  for (const t of post.body.tries) {
    expect(Object.keys(t).sort()).toEqual(["count", "laps", "mode", "track"]);
  }
  for (const run of post.body.runs) {
    expect(
      Object.keys(run)
        .filter((k) => k !== "at")
        .sort(),
    ).toEqual(["ghost", "laps", "mode", "time", "track"]);
    expect(run.track).toMatch(/^[A-Za-z0-9_-]{43}$/);
  }
  const code = await page.evaluate(() => window.__game.code());
  expect(code).toMatch(/^T1/);
  expect(JSON.stringify(calls)).not.toContain(CODE);
  expect(JSON.stringify(calls)).not.toContain(code);
});

test("times belong to the next login: 4 guest bests go up under the first name, 2 more after; after a Log out only the 1 new best goes under the second", async ({
  page,
  request,
}) => {
  const calls = await openSynced(page);
  // A second player already on the server, under a name that is really theirs: there are few racer
  // names and other tests take random ones, so a taken one is swapped for the server's free one.
  const second = { name: "Dizzy Narwhal", pin: "552018" };
  await expect
    .poll(async () => {
      const made = await request.put(`${API}/api/v1/players/${crypto.randomUUID()}`, {
        data: second,
      });
      if (made.status() === 409) second.name = (await made.json()).suggestion;
      return made.status();
    })
    .toBe(201);
  const sentRuns = () =>
    calls.filter((c) => c.path === "/api/v1/runs").flatMap((c) => c.body.runs.map(() => c.body.id));

  for (const [i, t] of [0, 1, 2, 3].entries())
    await saveCodedBest(page, 400 + t, 3, `T1lAbcdEF-_${i}`);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const first = await accountOf(page);
  await expect.poll(() => sentRuns().filter((id) => id === first.id).length).toBe(4);

  // Two more races on other tracks while logged in.
  await saveCodedBest(page, 390, 3, "T1lAbcdEF-_4");
  await saveCodedBest(page, 391, 3, "T1lAbcdEF-_5");
  await tap(page, "Back");
  await finishRace(page);
  await expect.poll(() => sentRuns().filter((id) => id === first.id).length).toBe(7);
  await tap(page, "Menu");

  // Log out, then a new best on one track, and the second player logs in.
  await openAccount(page);
  await tap(page, "Log out");
  await tap(page, "Log out");
  await expect(page.locator("#account-name")).toHaveText(/\(guest\)$/);
  await saveCodedBest(page, 380, 3, "T1lAbcdEF-_6");
  await tapId(page, "#open-login");
  const [adjective, noun] = second.name.split(" ");
  await page.locator("#login-adjective").selectOption(adjective);
  await page.locator("#login-noun").selectOption(noun);
  await page.locator("#login-pin").fill(second.pin);
  await tapId(page, "#login-go");
  // The login line is read with the name, so a failure says why (issue #228): a wrong PIN, a
  // server that is not there, or nothing at all, for a tap that was ignored.
  await expect
    .poll(async () => [
      await page.locator("#account-name").textContent(),
      await page.locator("#login-line").textContent(),
    ])
    .toEqual([second.name, ""]);
  const next = await accountOf(page);
  await expect.poll(() => sentRuns().filter((id) => id === next.id).length).toBe(1);
  expect(sentRuns().filter((id) => id === first.id).length).toBe(7);
});

test("a phone logged in before the update is still logged in, with its Sync choice", async ({
  page,
}) => {
  await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const before = await accountOf(page);
  await page.reload();
  await ready(page);
  const after = await accountOf(page);
  expect([after.id, after.name, after.token, after.choice]).toEqual([
    before.id,
    before.name,
    before.token,
    "sync",
  ]);
  await openAccount(page);
  await expect(page.locator("#account-name")).toHaveText(before.name);
});

test("the Account screen links the privacy page, which loads, names no one and says what logging in sends", async ({
  page,
}) => {
  await openSynced(page);
  await page.goto("/privacy.html");
  await expect(page.getByRole("heading", { name: "Privacy", level: 1 })).toBeVisible();
  await expect(
    page.getByText("nothing is sent until you log in or create an account"),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the game" })).toHaveAttribute("href", "./");
});

// The look on the account (spec 13-02): kept with the account, so every phone shows the same car.
const LOOK_KEY = "tabletop-racers:settings";
const looks = (calls) => calls.filter((c) => c.path.endsWith("/look"));
/** From the menu: Account, Car, then each button named; leaves the Car screen showing. */
async function pickLook(page, ...names) {
  await page.waitForTimeout(350);
  await tap(page, "Account");
  await page.waitForTimeout(350);
  await tap(page, "Themes");
  await page.waitForTimeout(350);
  for (const name of names) await tap(page, name);
}
/** What the phone keeps as its look. @param {import("@playwright/test").Page} page */
const keptLook = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "{}").look, LOOK_KEY);
/** What the server holds for a player, asked by logging in as them. @param {import("@playwright/test").Page} page */
async function heldLook(page, name) {
  const answer = await page.request.post(`${API}/api/v1/login`, { data: { name, pin: PIN } });
  return (await answer.json()).look ?? null;
}

test("look: a guest's look never leaves the phone", async ({ page }) => {
  const calls = await openSynced(page);
  await pickLook(page, "Green", "Double");
  await page.waitForTimeout(1500);
  expect(await keptLook(page)).toMatchObject({ primary: "green", pattern: "double" });
  expect(calls).toEqual([]);
});

test("look: a new account carries the phone's look, and later changes go up once after a short wait", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await pickLook(page, "Violet");
  await tap(page, "Back");
  await page.waitForTimeout(350);
  await tap(page, "Back");
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const { name } = await accountOf(page);
  expect(calls.find((c) => c.method === "PUT" && c.path.includes("/players/")).body.look).toEqual({
    primary: "violet",
    secondary: "white",
    pattern: "single",
  });
  await tap(page, "Back");
  // Three quick taps make one call.
  await pickLook(page, "Blue", "Yellow", "Cross");
  await expect.poll(() => looks(calls).length).toBe(1);
  await page.waitForTimeout(1500);
  expect(looks(calls)).toHaveLength(1);
  expect(looks(calls)[0].body).toEqual({ primary: "blue", secondary: "yellow", pattern: "cross" });
  expect(await heldLook(page, name)).toEqual({
    primary: "blue",
    secondary: "yellow",
    pattern: "cross",
  });
});

test("look: another phone that logs in to the account shows the same car", async ({
  page,
  browser,
}, testInfo) => {
  await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const first = await accountOf(page);
  await tap(page, "Back");
  await pickLook(page, "Green", "Black", "Double");
  await expect.poll(async () => (await heldLook(page, first.name))?.primary).toBe("green");

  const context = await browser.newContext(testInfo.project.use);
  const second = await context.newPage();
  const calls = await openSynced(second);
  expect(await keptLook(second)).toBeUndefined();
  await openAccount(second);
  await tapId(second, "#open-login");
  const [adjective, noun] = first.name.split(" ");
  await second.locator("#login-adjective").selectOption(adjective);
  await second.locator("#login-noun").selectOption(noun);
  await second.locator("#login-pin").fill(PIN);
  await tapId(second, "#login-go");
  await expect(second.locator("#login")).toBeHidden();
  await expect
    .poll(() => keptLook(second))
    .toEqual({
      primary: "green",
      secondary: "black",
      pattern: "double",
    });
  expect(looks(calls)).toEqual([]);
  await context.close();
});

test("look: the car theme goes with the account to another phone", async ({
  page,
  browser,
}, testInfo) => {
  await openSynced(page);
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await page.evaluate(
    ([key, look]) => localStorage.setItem(key, JSON.stringify({ v: 1, look })),
    [LOOK_KEY, { primary: "red", secondary: "white", pattern: "single", style: "pixel" }],
  );
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const { name } = await accountOf(page);
  expect((await heldLook(page, name))?.style).toBe("pixel");

  const context = await browser.newContext(testInfo.project.use);
  const second = await context.newPage();
  await openSynced(second);
  await openAccount(second);
  await tapId(second, "#open-login");
  const [adjective, noun] = name.split(" ");
  await second.locator("#login-adjective").selectOption(adjective);
  await second.locator("#login-noun").selectOption(noun);
  await second.locator("#login-pin").fill(PIN);
  await tapId(second, "#login-go");
  await expect.poll(async () => (await keptLook(second))?.style).toBe("pixel");
  await context.close();
});

test("look: the track theme stays on the phone, whatever is sent", async ({ page }) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await tap(page, "Back");
  await pickLook(page, "Next track theme", "Next car theme");
  await expect.poll(() => looks(calls).length).toBe(1);
  expect(looks(calls)[0].body.style).toBe("army");
  expect(JSON.stringify(calls)).not.toMatch(/theme|cartoon/i);
});

test("look: an offline change stays owed and goes up with the next call that works", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openAccount(page);
  await createAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const { name } = await accountOf(page);
  await tap(page, "Back");
  await page.route(`${API}/**`, (route) => route.abort());
  await pickLook(page, "Red", "Yellow");
  await expect.poll(() => accountOf(page).then((a) => a.lookOwed)).toBe(true);
  // The account still holds the look it was made with.
  expect(await heldLook(page, name)).toEqual({
    primary: "red",
    secondary: "white",
    pattern: "single",
  });
  await page.unroute(`${API}/**`);
  await tap(page, "Back");
  await page.waitForTimeout(350);
  await tap(page, "Back");
  await openAccount(page);
  await expect.poll(() => accountOf(page).then((a) => a.lookOwed)).toBe(false);
  expect(looks(calls).length).toBeGreaterThanOrEqual(1);
  expect(await heldLook(page, name)).toEqual({
    primary: "red",
    secondary: "yellow",
    pattern: "single",
  });
});
