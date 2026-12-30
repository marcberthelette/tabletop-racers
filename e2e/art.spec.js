// The art files (spec 35-02): nothing is drawn until every file is there.
import { expect, test } from "@playwright/test";
import { open, ready, tap } from "./helpers.js";

test("failure: a car file that does not load is named, and Retry loads it", async ({ page }) => {
  await open(page);
  let fail = true;
  await page.route("**/assets/cars/toy/top.svg*", (route) =>
    fail ? route.fulfill({ status: 500 }) : route.fallback(),
  );
  await page.reload();
  await expect(page.locator("#art-failure")).toContainText("cars/toy/top.svg");
  fail = false;
  await tap(page, "Retry");
  await expect(page.locator("#art-failure")).toHaveCount(0);
  await ready(page);
  expect((await page.evaluate(() => window.__game.scene())).carArt.length).toBeGreaterThan(0);
});
