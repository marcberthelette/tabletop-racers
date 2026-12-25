// Headlight beams (spec 29-03): a soft beam ahead of every car but a ghost.
import { expect, test } from "@playwright/test";
import { open, ready, race, skipCountdown } from "./helpers.js";

const scene = (page) => page.evaluate(() => window.__game.scene());

test("own car: a beam that turns and falls with it, under the car and over the props", async ({
  page,
}) => {
  const problems = await open(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  const put = async (pose) => {
    await page.evaluate((p) => window.__game.put(0, p), pose);
    await expect.poll(async () => (await scene(page)).beams[0]?.heading).toBe(pose.heading);
    return scene(page);
  };
  const now = await put({ x: 2.5, y: 1.5, heading: 1 });
  expect(now.beams).toEqual([{ of: "car", x: 2.5, y: 1.5, heading: 1, scale: 1, alpha: 1 }]);
  const { layers } = now;
  expect(layers.indexOf("beams")).toBeGreaterThan(layers.indexOf("props"));
  for (const above of ["rival", "ghost", "car"]) {
    expect(layers.indexOf(above)).toBeGreaterThan(layers.indexOf("beams"));
  }
  await page.evaluate(() => window.__game.put(0, { scale: 0 }));
  await expect.poll(async () => (await scene(page)).beams).toEqual([]);
  expect(problems).toEqual([]);
});

test("others: each computer car has one, and no new objects are drawn while racing", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() =>
    localStorage.setItem(
      "tabletop-racers:settings",
      JSON.stringify({ v: 1, opponents: 3, level: "medium" }),
    ),
  );
  await page.reload();
  await ready(page);
  await race(page, "Short loop", 1);
  await skipCountdown(page);
  const before = await scene(page);
  expect(before.beams.map((b) => b.of)).toEqual(["car", "opponent-0", "opponent-1", "opponent-2"]);
  await page.keyboard.down("ArrowDown");
  await expect.poll(async () => (await scene(page)).reverseLights.car).toBe(true);
  expect((await scene(page)).objects).toBe(before.objects);
});
