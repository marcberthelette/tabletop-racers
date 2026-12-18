// The driving and pause buttons as toy controls, themed by the world (spec 07-04).
import { expect, test } from "@playwright/test";
import { TEST_WORLD } from "../tests/worlds.js";
import { open, race, sizeTo, skipCountdown, tap } from "./helpers.js";

const button = (page, name) => page.locator(`[data-control="${name}"]`);
const face = (page, name) => button(page, name).locator(".face");
const box = (locator) => locator.boundingBox();
const css = (locator, property) => locator.evaluate((el, p) => getComputedStyle(el)[p], property);
const hold = (page, name, id) =>
  button(page, name).dispatchEvent("pointerdown", { pointerId: id, pointerType: "touch" });
const release = (page, name, id) =>
  button(page, name).dispatchEvent("pointerup", { pointerId: id, pointerType: "touch" });

async function inRace(page) {
  const problems = await open(page);
  await race(page);
  await skipCountdown(page);
  await expect(button(page, "gas")).toBeVisible();
  return problems;
}

test("the look: rounded keys, taller pedals, gas the biggest at the outer edge, world colours", async ({
  page,
}) => {
  const problems = await inRace(page);
  const [left, right, brake, gas] = await Promise.all(
    ["left", "right", "brake", "gas"].map((n) => box(button(page, n))),
  );
  expect(Math.abs(left.width - left.height)).toBeLessThan(1);
  expect(Math.abs(right.width - right.height)).toBeLessThan(1);
  expect(brake.height).toBeGreaterThan(brake.width);
  expect(gas.height).toBeGreaterThan(gas.width);
  expect(gas.width).toBeGreaterThan(brake.width);
  expect(gas.height).toBeGreaterThan(brake.height);
  expect(Math.abs(gas.width / left.width - 1.25)).toBeLessThan(0.03);
  expect(Math.abs(gas.height / left.height - 1.55)).toBeLessThan(0.03);
  expect(Math.abs(brake.height / left.height - 1.25)).toBeLessThan(0.03);
  // Gas at the outer (right) edge, brake inside it; the pedals share their bottom edge.
  expect(gas.x).toBeGreaterThan(brake.x);
  expect(Math.abs(gas.y + gas.height - (brake.y + brake.height))).toBeLessThan(1);
  expect(await css(face(page, "gas"), "backgroundColor")).toBe("rgb(38, 150, 85)");
  expect(await css(face(page, "brake"), "backgroundColor")).toBe("rgb(205, 58, 48)");
  expect(await css(face(page, "left"), "borderTopLeftRadius")).not.toBe("0px");
  expect(problems).toEqual([]);
});

test("drawn icons: every driving button and the pause button hold an SVG and no text", async ({
  page,
}) => {
  await inRace(page);
  for (const selector of [
    '[data-control="left"]',
    '[data-control="right"]',
    '[data-control="brake"]',
    '[data-control="gas"]',
    "#pause",
  ]) {
    const el = page.locator(selector);
    expect(await el.locator("svg").count(), selector).toBe(1);
    expect((await el.textContent()).trim(), selector).toBe("");
    expect(await el.locator("svg").evaluate((s) => getComputedStyle(s).pointerEvents)).toBe("none");
  }
});

test("a test world themes the buttons: its own colours, no code change", async ({ page }) => {
  await open(page);
  await page.evaluate((world) => window.__game.useWorld(world), TEST_WORLD);
  await race(page);
  await skipCountdown(page);
  expect(await css(face(page, "gas"), "backgroundColor")).toBe("rgb(15, 107, 107)");
  expect(await css(face(page, "brake"), "backgroundColor")).toBe("rgb(122, 31, 61)");
  expect(await css(button(page, "left"), "color")).toBe("rgb(255, 224, 138)");
});

test("a press: a held key turns nearly white, a held pedal shrinks; both return on release", async ({
  page,
}) => {
  await inRace(page);
  const rest = await css(face(page, "left"), "backgroundColor");
  await hold(page, "left", 2);
  await hold(page, "gas", 3);
  await expect
    .poll(() => css(face(page, "left"), "backgroundColor"))
    .toBe("rgba(255, 255, 255, 0.92)");
  await expect.poll(() => css(face(page, "gas"), "transform")).toMatch(/^matrix\(0\.92,/);
  await release(page, "left", 2);
  await release(page, "gas", 3);
  await expect.poll(() => css(face(page, "left"), "backgroundColor")).toBe(rest);
  await expect.poll(() => css(face(page, "gas"), "transform")).toBe("none");
});

test("reduce motion: a held pedal changes colour and keeps its size", async ({ browser }) => {
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await inRace(page);
  const rest = await css(face(page, "gas"), "backgroundColor");
  await hold(page, "gas", 3);
  await expect.poll(() => css(face(page, "gas"), "backgroundColor")).not.toBe(rest);
  expect(await css(face(page, "gas"), "transform")).toBe("none");
  await context.close();
});

for (const size of ["small", "normal", "large", "xlarge"]) {
  test(`every size fits: ${size} on 568 by 320, every button 44 pixels, pads apart, inside the screen`, async ({
    page,
  }) => {
    await open(page);
    await page.setViewportSize({ width: 568, height: 320 });
    await race(page);
    await skipCountdown(page);
    await page.evaluate((s) => (document.body.dataset.size = s), size);
    const boxes = {};
    for (const name of ["left", "right", "brake", "gas"])
      boxes[name] = await box(button(page, name));
    boxes.pause = await box(page.locator("#pause"));
    for (const [name, b] of Object.entries(boxes)) {
      expect(b.width, name).toBeGreaterThanOrEqual(44);
      expect(b.height, name).toBeGreaterThanOrEqual(44);
      expect(b.x, name).toBeGreaterThanOrEqual(0);
      expect(b.y, name).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, name).toBeLessThanOrEqual(568);
      expect(b.y + b.height, name).toBeLessThanOrEqual(320);
    }
    expect(boxes.right.x + boxes.right.width).toBeLessThan(boxes.brake.x);
  });
}

test("the Settings preview shows the same buttons at the chosen size", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await page.waitForTimeout(350);
  await sizeTo(page, "Extra large");
  const gas = page.locator('#settings [data-look="gas"]');
  await expect(gas.locator("svg")).toHaveCount(1);
  await expect.poll(async () => Math.round((await box(gas)).width)).toBe(120);
  expect(await css(gas.locator(".face"), "backgroundColor")).toBe("rgb(38, 150, 85)");
  await sizeTo(page, "Normal");
  await expect.poll(async () => Math.round((await box(gas)).width)).toBe(80);
  // The preview never covers Back or the rows.
  const back = await box(page.getByRole("button", { name: "Back", exact: true }));
  const preview = await box(gas);
  expect(back.x + back.width <= preview.x || back.y + back.height <= preview.y).toBe(true);
});
