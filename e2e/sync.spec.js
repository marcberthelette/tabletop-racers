// Racer name and Sync against the real server, its database in memory (spec 09-01). Best times are
// keyed by a track's code (spec 10-03): these tests seed one more best under a made-up code,
// `best:<code>:<mode>:<laps>`, next to the best the race itself saves for Short loop.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { NONE, hold, race, tap } from "./helpers.js";

const API = "http://127.0.0.1:4174";
const ACCOUNT = "tabletop-racers:account";
const CODE = "T1lAbcdEF-_9";
const PIN = "402913";

/**
 * Open the game talking to the test server, and record every call that reaches it.
 * @param {import("@playwright/test").Page} page
 * @param {Record<string, unknown>} [account] what the phone already holds
 */
async function openSynced(page, account) {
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
    await page.evaluate(
      ([key, value]) => {
        const now = JSON.parse(localStorage.getItem(key) ?? "{}");
        localStorage.setItem(key, JSON.stringify({ ...now, ...value }));
      },
      [ACCOUNT, account],
    );
    await page.reload();
  }
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  return calls;
}

/** The phone's account as the game keeps it. @param {import("@playwright/test").Page} page */
const accountOf = (page) => page.evaluate(() => window.__game.account());

/** A best time on a track keyed by its code, as spec 10-03 keys them. */
const saveCodedBest = (page, time = 500) =>
  page.evaluate(
    ([code, t]) => localStorage.setItem(`tabletop-racers:best:${code}:laps:3`, String(t)),
    [CODE, time],
  );

/** Race Short loop for one lap to the finish panel. @param {import("@playwright/test").Page} page */
async function finishRace(page) {
  await race(page, "Short loop", 1);
  await page.evaluate(
    ([source, none]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      while (r.state.phase === "countdown") r.step(none);
      for (let i = 0; i < 20000 && r.state.phase !== "finished"; i++) r.step(pilot(r));
    },
    [autopilot.toString(), NONE],
  );
  await expect(page.locator("#finish")).toBeVisible();
}

/** From the menu: Settings, then Racer name. */
async function openRacer(page) {
  await tap(page, "Settings");
  const { name } = await accountOf(page);
  await tap(page, name);
  await expect(page.locator("#online")).toBeVisible();
}

/** Tap a button in the Racer name screen by its words. */
const tapIn = (page, name) => tap(page, name);

/** Turn Sync on for a name not claimed yet: tap Sync, pick the PIN, start. */
async function startSync(page, pin = PIN) {
  await tapIn(page, "Sync");
  await page.locator("#pin-new").fill(pin);
  await tapIn(page, "Start Sync");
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
  await expect(page.locator("#online")).toBeHidden();
  expect(calls).toEqual([]);
});

test("the 8th-race panel shows the random name and Sync; choosing Sync sends the bests", async ({
  page,
}) => {
  const calls = await openSynced(page, { races: 7 });
  await saveCodedBest(page);
  await finishRace(page);
  const panel = page.locator("#online");
  await expect(panel).toBeVisible();
  await expect(page.locator("#online-intro")).toBeVisible();
  const { name, choice } = await accountOf(page);
  expect(choice).toBe("pause");
  await expect(page.locator("#online-name")).toHaveText(name);
  await expect(page.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
  await startSync(page);
  await expect
    .poll(() => calls.map((c) => `${c.method} ${c.path.split("/")[3]}`))
    .toEqual(["PUT players", "GET version", "POST runs"]);
  expect((await accountOf(page)).token).toBeTruthy();
  await tapIn(page, "Back");
  await expect(page.locator("#finish")).toBeVisible();
  await expect(panel).toBeHidden();

  // It shows once: the next race finishes without it.
  await tap(page, "Menu");
  await finishRace(page);
  await expect(panel).toBeHidden();
});

test("only what is listed is sent: ID, rules version, send ID, tries, fingerprint, mode, laps, time and ghost, never the code", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openRacer(page);
  await startSync(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await tapIn(page, "Back");
  await tapIn(page, "Back");
  await saveCodedBest(page);
  await finishRace(page);
  await expect.poll(() => calls.filter((c) => c.path === "/api/v1/runs").length).toBe(1);
  const post = calls.find((c) => c.path === "/api/v1/runs");
  expect(Object.keys(post.body).sort()).toEqual(["id", "rules", "runs", "send", "tries"]);
  expect(post.body.rules).toEqual(expect.any(Number));
  expect(post.body.send).toMatch(/^[0-9a-f-]{36}$/);
  // A try is a track fingerprint, a mode, laps and a count: nothing else.
  for (const t of post.body.tries) {
    expect(Object.keys(t).sort()).toEqual(["count", "laps", "mode", "track"]);
  }
  // The seeded best and the race's own best (Short loop, one lap).
  expect(post.body.runs).toHaveLength(2);
  for (const run of post.body.runs) {
    // `at` is where the layout sat on the table, two whole numbers, so a ghost can be moved.
    expect(
      Object.keys(run)
        .filter((k) => k !== "at")
        .sort(),
    ).toEqual(["ghost", "laps", "mode", "time", "track"]);
    if ("at" in run) expect(run.at).toEqual([expect.any(Number), expect.any(Number)]);
    expect(run.track).toMatch(/^[A-Za-z0-9_-]{43}$/);
  }
  const code = await page.evaluate(() => window.__game.code());
  expect(code).toMatch(/^T1/);
  expect(JSON.stringify(calls)).not.toContain(CODE);
  expect(JSON.stringify(calls)).not.toContain(code);
});

test("unique names: a taken name shows the free one the server gave", async ({ page, request }) => {
  const taken = "Fizzy Teapot";
  const other = await request.put(`${API}/api/v1/players/${crypto.randomUUID()}`, {
    data: { name: taken, pin: "552018" },
  });
  expect([201, 409]).toContain(other.status());
  await openSynced(page, { name: taken });
  await openRacer(page);
  await startSync(page);
  await expect(page.locator("#online-line")).toHaveText(
    new RegExp(`^${taken} was taken: you are `),
  );
  const { name } = await accountOf(page);
  expect(name).not.toBe(taken);
  await expect(page.locator("#online-name")).toHaveText(name);
});

test("swap the order: Crunchy Toaster becomes Toaster Crunchy", async ({ page }) => {
  await openSynced(page, { name: "Crunchy Toaster" });
  await openRacer(page);
  await expect(page.locator("#online-name")).toHaveText("Crunchy Toaster");
  await tapIn(page, "Swap");
  await expect(page.locator("#online-name")).toHaveText("Toaster Crunchy");
  await tapIn(page, "Back");
  await expect(page.locator("#open-online")).toHaveText("Toaster Crunchy");
});

test("Pause keeps runs: turning Sync on later sends every unsent best", async ({ page }) => {
  const calls = await openSynced(page);
  await saveCodedBest(page, 500);
  await page.evaluate((code) => {
    localStorage.setItem(`tabletop-racers:best:${code}:laps:1`, "300");
  }, CODE);
  await finishRace(page);
  await tap(page, "Menu");
  expect(calls).toEqual([]);
  await openRacer(page);
  await startSync(page);
  // The two seeded bests and the race's own.
  await expect.poll(() => calls.find((c) => c.path === "/api/v1/runs")?.body.runs.length).toBe(3);
});

test("server off: the race plays as usual, Not available right now, then the run goes", async ({
  page,
}) => {
  const calls = await openSynced(page);
  await openRacer(page);
  await startSync(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await tapIn(page, "Back");
  await tapIn(page, "Back");

  await page.route(`${API}/**`, (route) => route.abort());
  await saveCodedBest(page);
  await finishRace(page);
  await expect(page.locator("#finish-time")).toHaveText(/\d:\d\d\.\d\d/);
  await tap(page, "Menu");
  await openRacer(page);
  await expect(page.locator("#online-line")).toHaveText("Not available right now");

  await page.unroute(`${API}/**`);
  await tapIn(page, "Back");
  await tapIn(page, "Back");
  await openRacer(page);
  await expect.poll(() => calls.some((c) => c.path === "/api/v1/runs")).toBe(true);
  await expect(page.locator("#online-line")).toHaveText("");
});

test("Opt out: the player is deleted on the server and nothing more is sent", async ({ page }) => {
  const calls = await openSynced(page);
  await saveCodedBest(page);
  await openRacer(page);
  await startSync(page);
  await expect.poll(() => calls.some((c) => c.path === "/api/v1/runs")).toBe(true);
  const { id } = await accountOf(page);

  await tapIn(page, "Opt out");
  await expect(page.locator("#confirm")).toBeVisible();
  await tap(page, "Opt out");
  await expect(page.locator("#online-line")).toHaveText("Opted out: nothing is sent");
  expect(calls.at(-1)).toMatchObject({ method: "DELETE", path: `/api/v1/players/${id}` });
  const after = await accountOf(page);
  expect([after.choice, after.token]).toEqual(["optout", null]);
  await expect(page.getByRole("button", { name: "Delete my times" })).toBeDisabled();

  const before = calls.length;
  await tapIn(page, "Back");
  await tapIn(page, "Back");
  await saveCodedBest(page, 400);
  await finishRace(page);
  await tap(page, "Menu");
  expect(calls.length).toBe(before);
});

test("Sync first asks for a PIN: an easy one is refused and nothing is sent", async ({ page }) => {
  const calls = await openSynced(page);
  await openRacer(page);
  await tapIn(page, "Sync");
  await expect(page.locator("#pin-new")).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toHaveAttribute("aria-pressed", "true");
  await page.locator("#pin-new").fill("123456");
  await tapIn(page, "Start Sync");
  await expect(page.locator("#online-line")).toHaveText(/too easy/);
  expect(calls).toEqual([]);
  await startSync(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  await expect(page.locator("#pin-new")).toBeHidden();
  await expect(page.getByRole("button", { name: "Sync" })).toHaveAttribute("aria-pressed", "true");
  expect(calls[0].body).toEqual({ name: (await accountOf(page)).name, pin: PIN });
  expect(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))).not.toContain(PIN);
});

test("log in on another device: a run there is saved under the same player", async ({
  page,
  browser,
}, testInfo) => {
  await openSynced(page);
  await openRacer(page);
  await startSync(page);
  await expect.poll(() => accountOf(page).then((a) => a.token)).toBeTruthy();
  const first = await accountOf(page);

  const context = await browser.newContext(testInfo.project.use);
  const second = await context.newPage();
  const calls = await openSynced(second);
  await saveCodedBest(second);
  await openRacer(second);
  await tapIn(second, "Log in");
  const [adjective, noun] = first.name.split(" ");
  await second.locator("#login-adjective").selectOption(adjective);
  await second.locator("#login-noun").selectOption(noun);
  await second.locator("#login-pin").fill("402914");
  await tapIn(second, "Log in");
  await expect(second.locator("#online-line")).toHaveText("Wrong name or PIN");
  await second.locator("#login-pin").fill(PIN);
  await tapIn(second, "Log in");
  await expect(second.locator("#online-line")).toHaveText(`Logged in as ${first.name}`);
  const after = await accountOf(second);
  expect([after.id, after.name, after.choice]).toEqual([first.id, first.name, "sync"]);
  await expect.poll(() => calls.find((c) => c.path === "/api/v1/runs")?.body.id).toBe(first.id);
  await expect(second.getByRole("button", { name: "Log out" })).toBeVisible();

  // Log out on the second phone only: it becomes a new player, the first keeps sending.
  await tapIn(second, "Log out");
  await expect(second.locator("#confirm")).toBeVisible();
  await tap(second, "Log out");
  await expect(second.locator("#online-line")).toHaveText("Logged out on this phone");
  const out = await accountOf(second);
  expect(out.token).toBeNull();
  expect(out.id).not.toBe(first.id);
  expect(calls.at(-1)).toMatchObject({
    method: "DELETE",
    path: `/api/v1/players/${first.id}/token`,
  });
  await context.close();
});

test("the Racer name screen links the privacy page, which loads and names no one", async ({
  page,
}) => {
  await openSynced(page);
  await openRacer(page);
  const link = page.getByRole("link", { name: "Privacy" });
  await expect(link).toHaveAttribute("href", "./privacy.html");
  const box = await link.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  await page.goto("/privacy.html");
  await expect(page.getByRole("heading", { name: "Privacy", level: 1 })).toBeVisible();
  await expect(page.getByText("nothing is sent until you turn Sync on")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to the game" })).toHaveAttribute("href", "./");
});
