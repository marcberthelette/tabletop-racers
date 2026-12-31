// The tournament against the computer (spec 31-02).
import { expect, test } from "@playwright/test";
import { mulberry32 } from "../src/game/rng.js";
import { POINTS } from "../src/game/tournament.js";
import { autopilot } from "../tests/autopilot.js";
import { open, sure, tap, tapId, wait } from "./helpers.js";
import { expectFits } from "./layout.js";

const NONE = { left: false, right: false, gas: false, brake: false };
const DRAW_SEED = 1;

/** The Tournament setup, with these choices kept. */
async function setup(page, choices = {}) {
  await page.addInitScript(
    (entry) => localStorage.setItem("tabletop-racers:settings", JSON.stringify(entry)),
    { v: 1, tournament: { laps: 1, ...choices } },
  );
  const problems = await open(page);
  await tapId(page, "#open-tournament");
  await expect(page.locator("#tournament")).toBeVisible();
  await wait(page);
  return problems;
}
const drawn = (page) => page.locator("#tournament-drawn strong").allTextContents();

/**
 * Drive the race on the screen to its end. `idle` steps first let the computer get ahead; `held`
 * keeps its cars where they stand, so the player is sure to win.
 */
async function driveRace(page, { idle = 0, held = false } = {}) {
  await page.evaluate(
    ([source, none, idle, held]) => {
      const pilot = new Function(`return ${source}`)();
      const r = window.__game.race();
      for (let i = 0; i < 20000 && r.state.phase === "countdown"; i++) window.__game.step(none);
      for (let i = 0; i < idle; i++) window.__game.step(none);
      const stood = window.__game.computer().map((c) => ({ x: c.x, y: c.y }));
      for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) {
        if (held) stood.forEach((at, n) => window.__game.put(n + 1, { ...at, speed: 0 }));
        window.__game.step(pilot(r));
      }
    },
    [autopilot.toString(), NONE, idle, held],
  );
  await expect(page.locator("#finish")).toBeVisible();
  await wait(page);
}
/** The rows of a standings list: name, points gained and points. */
const rows = (page, list) =>
  page.locator(`${list} li`).evaluateAll((items) =>
    items.map((li) => ({
      name: li.querySelector(".who").textContent,
      gained: Number(li.querySelector(".gained").textContent),
      points: Number(li.querySelector(".points").textContent),
    })),
  );

test("Draw from Built in: 4 different tracks, and Draw again draws anew", async ({ page }) => {
  await setup(page);
  const first = await drawn(page);
  expect(first).toHaveLength(4);
  expect(new Set(first).size).toBe(4);
  await expect
    .poll(async () => {
      await tapId(page, "#tournament-redraw");
      return (await drawn(page)).join();
    })
    .not.toBe(first.join());
});

test("Pick: Start is off until every slot is filled", async ({ page }) => {
  await setup(page, { choose: "pick" });
  const start = page.locator("#tournament-confirm");
  await expect(page.locator("#tournament-slots button")).toHaveCount(4);
  for (let slot = 0; slot < 4; slot++) {
    await expect(start).toBeDisabled();
    await tapId(page, `#tournament-slots [data-slot="${slot}"]`);
    await expect(page.locator("#picker")).toBeVisible();
    // A card takes a click, and not before the guard is down.
    await page.waitForFunction(() => !window.__game.guarded());
    await page.locator("#picker-cards button").first().dispatchEvent("click");
    await expect(page.locator("#tournament")).toBeVisible();
  }
  await expect(start).toBeEnabled();
});

test("a full tournament: points by the finishing order, and a winner after the fourth", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const problems = await setup(page, { opponents: 3, level: "easy" });
  await tap(page, "Start");
  const totals = { You: 0, Blue: 0, Yellow: 0, Green: 0 };
  for (let race = 1; race <= 4; race++) {
    await expect(page.locator("#tour-title")).toHaveText(`Race ${race} of 4`);
    await expect(page.locator("#tour-grid li")).toHaveCount(4);
    await tapId(page, "#tour-start");
    await driveRace(page);
    const order = await page.locator("#cup-race li").allTextContents();
    expect(order).toHaveLength(4);
    order.forEach((line, i) => {
      const [, name, gained] = line.match(/^\d\. (\w+) \+(\d+)$/);
      expect(Number(gained)).toBe(POINTS.slice(4)[i]);
      totals[name] += Number(gained);
    });
    for (const row of await rows(page, "#cup-standings")) {
      expect(row.points).toBe(totals[row.name]);
    }
    await expect(page.locator("#again")).toBeHidden();
    await expect(page.locator("#finish-board")).toBeHidden();
    if (race < 4) {
      await expect(page.locator("#cup-winner")).toBeHidden();
      await tapId(page, "#cup-next");
      await wait(page);
    }
  }
  const [first] = await rows(page, "#cup-standings");
  await expect(page.locator("#cup-winner")).toHaveText(
    first.name === "You" ? "You win!" : `${first.name} wins`,
  );
  await expect(page.locator("#finish [data-to-menu]")).toBeHidden();
  await expect(page.locator("#cup-next")).toBeHidden();
  await tapId(page, "#cup-done");
  await expect(page.locator("#menu")).toBeVisible();
  expect(problems).toEqual([]);
});

test("Reverse: a player who leads after race 1 starts race 2 at the back", async ({ page }) => {
  await setup(page, { opponents: 3, level: "easy", order: "reverse" });
  await tap(page, "Start");
  await wait(page);
  await tapId(page, "#tour-start");
  await driveRace(page, { held: true });
  await expect(page.locator("#cup-standings li.mine .at")).toHaveText("1.");
  await tapId(page, "#cup-next");
  await expect(page.locator("#tour-grid li").last()).toHaveText("You");
});

test("Leave: Menu asks, the Race screen shows and a new setup starts at race 1", async ({
  page,
}) => {
  await setup(page, { opponents: 1 });
  await tap(page, "Start");
  await wait(page);
  await tapId(page, "#tour-start");
  await driveRace(page, { idle: 1200 });
  await tapId(page, "#cup-next");
  await expect(page.locator("#tour-title")).toHaveText("Race 2 of 4");
  await wait(page);
  await tapId(page, "#tour-start");
  await wait(page);
  await tapId(page, "#pause");
  await expect(page.locator("#restart")).toBeHidden();
  await expect(page.locator("#pause-ghost")).toBeHidden();
  await tapId(page, "#paused [data-to-menu]");
  await expect(page.locator("#confirm-text")).toHaveText("Leave the tournament?");
  await sure(page);
  await expect(page.locator("#menu")).toBeVisible();
  await wait(page);
  await tapId(page, "#open-tournament");
  await wait(page);
  await tap(page, "Start");
  await expect(page.locator("#tour-title")).toHaveText("Race 1 of 4");
});

test("on a 568 by 320 phone every choice and button can be reached", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  // The same drawn tracks every run: the test driver circles for ever on some generated ones.
  await page.addInitScript(
    ([source, seed]) => (Math.random = new Function(`return ${source}`)()(seed)),
    [mulberry32.toString(), DRAW_SEED],
  );
  await setup(page, { races: 8, sources: ["builtIn", "fresh"], opponents: 3 });
  await expectFits(page);
  // The back arrow is the red one of every other screen (#483).
  const colour = (id) => page.locator(id).evaluate((el) => getComputedStyle(el).borderTopColor);
  expect(await colour("#tournament-back")).toBe(await colour("#race-back"));
  await tapId(page, '#tournament [data-t-choose="pick"]');
  await expectFits(page);
  await tapId(page, '#tournament [data-t-choose="draw"]');
  await tapId(page, "#tournament-confirm");
  await expect(page.locator("#tour")).toBeVisible();
  await expectFits(page);
  await wait(page);
  await tapId(page, "#tour-start");
  await driveRace(page);
  await expectFits(page);
  for (const id of ["#cup-next", "#finish [data-to-menu]"]) {
    await expect(page.locator(id)).toBeInViewport({ ratio: 1 });
  }
});
