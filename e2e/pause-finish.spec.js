// Spec 19-07: Race again and Menu are always on screen after a race, and Resume leads on pause.
import { expect, test } from "@playwright/test";
import { autopilot } from "../tests/autopilot.js";
import { hold, race, ready, skipCountdown, sure, syncOn, tap, tapId, newTrack } from "./helpers.js";
import { SIZES, expectFits } from "./layout.js";

const API = "http://127.0.0.1:4174";

/** Drive the race to its end at once. */
async function finishRace(page) {
  await page.evaluate((source) => {
    const pilot = new Function(`return ${source}`)();
    const r = window.__game.race();
    while (r.state.phase === "countdown") window.__game.step(null);
    for (let i = 0; i < 40000 && r.state.phase !== "finished"; i++) window.__game.step(pilot(r));
  }, autopilot.toString());
  await expect(page.locator("#finish")).toBeVisible();
}

/** The game at 568 by 320, talking to the test server. */
async function start(page) {
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await page.setViewportSize({ width: SIZES[0][0], height: SIZES[0][1] });
  await ready(page);
}

/** A board longer than the finish screen shows. */
const fullBoard = (page) =>
  page.route(/\/api\/v1\/boards\//, (route) =>
    route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        builtIn: true,
        you: { rank: 12, name: "Nutmeg Nutmeg", time: 4000, tries: 9, ghost: "me" },
        top: Array.from({ length: 10 }, (_, i) => ({
          rank: i + 1,
          name: `Racer ${i + 1}`,
          time: 1000 + i,
          tries: 1,
          ghost: `g${i}`,
        })),
      },
    }),
  );

const wholly = async (page, selector) =>
  expect(page.locator(selector)).toBeInViewport({ ratio: 1 });
const middle = async (page, selector) => {
  const box = await page.locator(selector).boundingBox();
  return box.x + box.width / 2;
};

test("Full board: at 568 by 320 Race again and Menu are wholly on screen, the board at the right", async ({
  page,
}) => {
  await fullBoard(page);
  await start(page);
  await syncOn(page);
  await race(page, "Short loop", 1);
  await finishRace(page);
  await expect(page.locator("#finish-board-rows li").first()).toBeVisible();
  await wholly(page, "#again");
  await wholly(page, "#finish [data-to-menu]");
  await expectFits(page);
  const screen = await page.locator("#finish").boundingBox();
  expect([screen.width, screen.height].map(Math.round)).toEqual(SIZES[0]);
  expect(await middle(page, "#finish-time")).toBeLessThan(SIZES[0][0] / 2);
  expect(await middle(page, "#finish-board")).toBeGreaterThan(SIZES[0][0] / 2);
  await expect(page.locator("#finish h2")).toContainText("Finished");
  await expect(page.locator("#finish-track")).toHaveText("Short loop");
});

test("No timer: the finish screen hides the timer and lap counter, and centres a lone result", async ({
  page,
}) => {
  await start(page);
  await race(page, "Short loop", 1);
  await finishRace(page);
  await expect(page.locator("#timer")).toBeHidden();
  await expect(page.locator("#lap")).toBeHidden();
  expect(Math.abs((await middle(page, "#finish-time")) - SIZES[0][0] / 2)).toBeLessThan(2);
  // A first best is the time itself: neither line says it again.
  await expect(page.locator("#finish-best")).toBeHidden();
  await expect(page.locator("#finish-lap")).toBeHidden();
});

test("Back to Race: Menu confirmed on the pause menu shows the Race screen", async ({ page }) => {
  await start(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  await tap(page, "Pause");
  await tap(page, "Menu");
  await sure(page);
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("menu");
});

test("Menu on the finish screen asks nothing and shows the Race screen with the track just raced", async ({
  page,
}) => {
  await start(page);
  await race(page, "Long loop", 1);
  await finishRace(page);
  await tapId(page, "#finish [data-to-menu]");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("menu");
  await expect(page.getByRole("button", { name: /^Race, Long loop, 1 lap/ })).toBeVisible();
});

test("Pause: Resume is first and the largest, over the dimmed track", async ({ page }) => {
  await start(page);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  const shown = await page
    .locator("#paused button:visible")
    .evaluateAll((all) => all.map((b) => ({ id: b.id, ...b.getBoundingClientRect().toJSON() })));
  const [first, ...rest] = shown;
  expect(first.id).toBe("resume");
  for (const b of rest) {
    expect(b.y, b.id).toBeGreaterThan(first.y);
    expect(b.width * b.height, b.id).toBeLessThan(first.width * first.height);
  }
  await expectFits(page);
});

test("a test drive's finish reads Finished, with no track and a Builder button", async ({
  page,
}) => {
  await start(page);
  await newTrack(page);
  await page.evaluate(() => window.__game.generate(11));
  await tap(page, "Race");
  await finishRace(page);
  await expect(page.locator("#finish h2")).toHaveText("Finished");
  await tapId(page, "#finish [data-to-menu]");
  await expect(page.locator("#builder")).toBeVisible();
});
