// A cross in the real game (specs 32-08 and 32-09): racing it, keeping it and building it.
import { expect, test } from "@playwright/test";
import { writeCode } from "../src/game/code.js";
import { autopilot } from "../tests/autopilot.js";
import { EIGHT } from "../tests/crosses.js";
import { hold, ready, skipCountdown, tap, tapId, tintTo } from "./helpers.js";

const CODE = String(writeCode(EIGHT, "laps"));

/** Let the test driver run until this piece of the race order is next. */
const driveTo = (page, next) =>
  page.evaluate(
    async ([source, wanted]) => {
      const pilot = new Function(`return ${source}`)();
      const game = window.__game;
      for (let i = 0; i < 2000 && game.race().state.next !== wanted; i++) {
        game.step(pilot(game.race()));
      }
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const piece = game.race().path[game.race().state.next];
      return { type: piece?.type, tint: game.scene().tint };
    },
    [autopilot.toString(), next],
  );

test("race, link and keep: an eight from a link is raced, the cross tinted when it is next", async ({
  page,
}) => {
  await hold(page, "landscape");
  await page.goto(`/?test#t=${CODE}`);
  await ready(page);
  await tapId(page, "#confirm-ok");
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);

  await tap(page, "Settings");
  await tintTo(page, 30);
  await tap(page, "Back");
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
  await skipCountdown(page);
  const passes = await page.evaluate(() =>
    window.__game.race().path.flatMap((t, i) => (t.type === "cross" ? [i] : [])),
  );
  expect(passes).toHaveLength(2);
  for (const pass of passes) {
    const at = await driveTo(page, pass);
    expect(at.type).toBe("cross");
    const cross = await page.evaluate((i) => window.__game.race().path[i], pass);
    expect(at.tint).toMatchObject({ x: cross.x, y: cross.y });
  }

  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => window.__game.code())).toBe(CODE);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
});
