// Settings is a full screen of choices (spec 19-06, in place of the sliders of spec 07-06).
import { expect, test } from "@playwright/test";
import { open, race, skipCountdown, sizeTo, tap, ready } from "./helpers.js";

const settle = (page) => page.waitForTimeout(350);
const saved = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tabletop-racers:settings") ?? "null"));
const chosen = (page, row) =>
  page.locator(`#${row} button[aria-pressed="true"]`).evaluateAll((b) => b.map((e) => e.innerText));
const gasWidth = async (page) =>
  Math.round((await page.locator('#settings [data-look="gas"]').boundingBox()).width);

async function openSettings(page) {
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
}

test("four rows of choices in order, one chosen in each, and no sliders", async ({ page }) => {
  const problems = await open(page);
  await openSettings(page);
  await expect(page.locator("#settings").getByRole("slider")).toHaveCount(0);
  const rows = ["size-row", "controls-row", "names-row", "tint-row"];
  const words = [
    ["Small", "Normal", "Large", "XL"],
    ["Auto", "Always", "Never"],
    ["Small", "Big", "Off"],
    ["Off", "Dim", "Tint"],
  ];
  const defaults = ["Normal", "Auto", "Big", "Off"];
  for (const [i, row] of rows.entries()) {
    await expect(page.locator(`#${row} button`)).toHaveText(words[i]);
    expect(await chosen(page, row)).toEqual([defaults[i]]);
  }
  const tops = await page.evaluate(
    (ids) => ids.map((id) => document.getElementById(id)?.getBoundingClientRect().top),
    rows,
  );
  expect(tops).toEqual([...tops].sort((a, b) => a - b));
  expect(problems).toEqual([]);
});

test("a choice applies at once and is saved: the preview grows with Button size", async ({
  page,
}) => {
  await open(page);
  await openSettings(page);
  expect(await saved(page)).toBeNull();
  for (const [name, value, width] of [
    ["Small", "small", 65],
    ["Large", "large", 100],
    ["Extra large", "xlarge", 120],
    ["Normal", "normal", 80],
  ]) {
    await sizeTo(page, name);
    await expect.poll(() => gasWidth(page)).toBe(width);
    expect(await saved(page)).toMatchObject({ v: 1, size: value });
  }
});

test("saved values: a strength from the old slider shows as Dim or Tint, and a race uses 30%", async ({
  page,
}) => {
  await open(page);
  const seed = async (nextTile) => {
    await page.evaluate(
      (n) =>
        localStorage.setItem(
          "tabletop-racers:settings",
          JSON.stringify({ v: 1, size: "large", controls: "auto", nextTile: n }),
        ),
      nextTile,
    );
    await page.reload();
    await ready(page);
    await openSettings(page);
  };
  await seed(-40);
  expect(await chosen(page, "tint-row")).toEqual(["Dim"]);
  expect(await chosen(page, "size-row")).toEqual(["Large"]);
  await seed(60);
  expect(await chosen(page, "tint-row")).toEqual(["Tint"]);
  await tap(page, "Back");
  await race(page);
  await expect
    .poll(async () => (await page.evaluate(() => window.__game.scene())).tint?.alpha)
    .toBe(0.3);
});

test("the 300 ms tap guard covers the choices: a touch right after Settings opens does nothing", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const touch = (el) =>
      el.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerType: "touch" }),
      );
    touch(document.getElementById("open-settings"));
    touch(document.querySelector('#settings [data-tint="30"]'));
  });
  expect(await saved(page)).toBeNull();
  expect(await chosen(page, "tint-row")).toEqual(["Off"]);
});

test.describe("on a PC", () => {
  test.use({
    hasTouch: false,
    isMobile: false,
    viewport: { width: 1100, height: 620 },
    deviceScaleFactor: 1,
  });

  test("keys on a choice change only the setting, never the car", async ({ page }) => {
    await open(page);
    await race(page);
    await skipCountdown(page);
    await page.keyboard.press("Escape");
    await tap(page, "Settings");
    await expect(page.locator("#settings")).toBeVisible();
    await settle(page);
    const car = () => page.evaluate(() => window.__game.race().state.car);
    const before = await car();
    await page.locator('#settings [data-button-size="large"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    expect(await saved(page)).toMatchObject({ size: "large" });
    const held = await page.evaluate(() => window.__game.controls());
    expect(held).toEqual({ left: false, right: false, gas: false, brake: false });
    expect(await car()).toEqual(before);
    expect(await page.evaluate(() => window.__game.paused())).toBe(true);
  });
});

for (const [width, height] of [
  [568, 320],
  [740, 360],
]) {
  test(`Settings at ${width} by ${height} with Extra large buttons: Back and the pads stay on screen, the rows scroll, nothing is under 44 pixels`, async ({
    page,
  }) => {
    await open(page);
    await page.setViewportSize({ width, height });
    await openSettings(page);
    await sizeTo(page, "Extra large");
    const facts = await page.evaluate(() => {
      const small = [...document.querySelectorAll("#settings button")]
        .filter((el) => el.getClientRects().length > 0)
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height < 44 || r.width < 44).length;
      return { pageScrolls: document.documentElement.scrollHeight > innerHeight, small };
    });
    expect(facts).toEqual({ pageScrolls: false, small: 0 });
    await expect(page.locator("#settings-back")).toBeInViewport();
    for (const row of ["#tint-row", "#size-row"]) {
      await page.locator(row).scrollIntoViewIfNeeded();
      await expect(page.locator(row)).toBeInViewport();
    }
    await expect(page.locator('#settings [data-look="gas"]')).toBeInViewport({ ratio: 1 });
  });
}
