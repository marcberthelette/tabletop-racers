// Settings: the size of the driving buttons and when they show, from the menu and the pause menu.
import { expect, test } from "@playwright/test";
import {
  frames,
  open,
  race,
  sizeTo,
  skipCountdown,
  state,
  tap,
  tapId,
  wait,
  ready,
  toHome,
} from "./helpers.js";

const screen = (page) => page.evaluate(() => window.__game.screen());
const paused = (page) => page.evaluate(() => window.__game.paused());
const held = (page) => page.evaluate(() => window.__game.controls());
const pressed = (page, name) =>
  page.getByRole("button", { name, exact: true }).getAttribute("aria-pressed");
const settingsScreen = (page) => page.locator("#settings");
const chosenSize = (page, size) => page.locator(`#settings [data-button-size="${size}"]`);
/** Taps in the first 300 ms after a screen change are ignored; wait them out. */
const settle = (page) => page.waitForTimeout(350);
const box = async (page, name) => page.getByRole("button", { name, exact: true }).boundingBox();

/** Start a race, pass the countdown, pause, and open Settings from the pause menu. */
async function settingsFromPause(page) {
  await open(page);
  await race(page);
  await skipCountdown(page);
  await tap(page, "Pause");
  await tap(page, "Settings");
  await expect(settingsScreen(page)).toBeVisible();
  await settle(page);
}

/** Leave Settings and Resume. */
async function resume(page) {
  await tap(page, "Back");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  await settle(page);
  await tap(page, "Resume");
  await expect(page.getByRole("button", { name: "Resume" })).toBeHidden();
}

test("from the menu: Settings shows Normal and Auto chosen; Back returns to the menu", async ({
  page,
}) => {
  await open(page);
  await tap(page, "Settings");
  await expect(settingsScreen(page)).toBeVisible();
  await expect(page.locator("#menu")).toBeHidden();
  await expect(chosenSize(page, "normal")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#settings [data-button-size="normal"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect(await pressed(page, "Auto")).toBe("true");
  await settle(page);
  await tap(page, "Back");
  await expect(settingsScreen(page)).toBeHidden();
  await expect(page.locator("#go")).toBeVisible();
  await expect(page.locator("#menu")).toBeVisible();
});

test("from the pause menu: Back returns to the pause menu and the timer has not moved", async ({
  page,
}) => {
  await settingsFromPause(page);
  await expect(page.locator("#paused")).toBeHidden();
  const before = await state(page);
  await tap(page, "Back");
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  expect(await paused(page)).toBe(true);
  expect(await screen(page)).toBe("race");
  await wait(page, 5);
  expect(await state(page)).toEqual(before);
});

test("bigger buttons: Extra large makes the driving buttons 96 pixels, inside the screen, apart", async ({
  page,
}) => {
  await settingsFromPause(page);
  await sizeTo(page, "Extra large");
  await expect(chosenSize(page, "xlarge")).toHaveAttribute("aria-pressed", "true");
  await resume(page);
  const { width, height } = page.viewportSize();
  // The size is the keys' and the brake's width; the pedals are taller, gas 1.25 times wider too
  // (spec 07-04).
  const shapes = { Left: [96, 96], Right: [96, 96], Brake: [96, 120], Gas: [120, 149] };
  const boxes = {};
  for (const [name, [w, h]] of Object.entries(shapes)) {
    boxes[name] = await box(page, name);
    expect(boxes[name].width).toBe(w);
    expect(Math.round(boxes[name].height)).toBe(h);
    expect(boxes[name].x).toBeGreaterThanOrEqual(0);
    expect(boxes[name].y + boxes[name].height).toBeLessThanOrEqual(height);
    expect(boxes[name].x + w).toBeLessThanOrEqual(width);
  }
  expect(boxes.Right.x + 96).toBeLessThan(boxes.Brake.x);
});

test("every size keeps the buttons at least 44 pixels and the pads apart", async ({ page }) => {
  await settingsFromPause(page);
  for (const [name, size] of [
    ["Small", 52],
    ["Normal", 64],
    ["Large", 80],
    ["Extra large", 96],
  ]) {
    await sizeTo(page, name);
    await tap(page, "Back");
    await settle(page);
    await tap(page, "Resume");
    const gas = await box(page, "Gas");
    const right = await box(page, "Right");
    expect(right.width).toBe(size);
    expect(gas.width).toBe(size * 1.25);
    expect(right.width).toBeGreaterThanOrEqual(44);
    expect(right.x + right.width).toBeLessThan((await box(page, "Brake")).x);
    await tap(page, "Pause");
    await tap(page, "Settings");
    await settle(page);
  }
});

test("kept: Large survives a reload, in Settings and in the race", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await settle(page);
  await sizeTo(page, "Large");
  await page.reload();
  await ready(page);
  await tap(page, "Settings");
  await expect(chosenSize(page, "large")).toHaveAttribute("aria-pressed", "true");
  await settle(page);
  await tap(page, "Back");
  await settle(page);
  await race(page);
  expect((await box(page, "Left")).width).toBe(80);
});

test("Never on a phone: the buttons are hidden and the keyboard hint shows", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  await settle(page);
  await tap(page, "Never");
  await tap(page, "Back");
  await settle(page);
  await race(page);
  for (const name of ["Left", "Right", "Brake", "Gas"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeHidden();
  }
  await expect(page.locator("#hint")).toBeVisible();
});

test("no double tap through: two quick taps on Back leave the pause menu showing", async ({
  page,
}) => {
  await settingsFromPause(page);
  const before = await state(page);
  await page.evaluate(() => {
    const back = document.getElementById("settings-back");
    for (let i = 0; i < 2; i++) {
      back.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
      // The second tap lands where the pause menu's buttons are.
      document
        .getElementById("restart")
        .dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }));
    }
  });
  await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
  expect(await paused(page)).toBe(true);
  expect(await screen(page)).toBe("race");
  expect(await state(page)).toEqual(before);
});

test.describe("on a PC", () => {
  test.use({
    hasTouch: false,
    isMobile: false,
    viewport: { width: 1100, height: 620 },
    deviceScaleFactor: 1,
  });

  /** Press Tab until the button with this name has focus. */
  async function tabTo(page, name) {
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const label = await page.evaluate(() => {
        const el = document.activeElement;
        return el?.getAttribute("aria-label") ?? el?.textContent?.trim();
      });
      if (label === name) return;
    }
    throw new Error(`Tab never reached ${name}`);
  }

  test("Always: a PC with a race started shows the driving buttons and no hint", async ({
    page,
  }) => {
    await open(page);
    await tap(page, "Settings");
    await settle(page);
    await tap(page, "Always");
    await tap(page, "Back");
    await settle(page);
    await race(page);
    for (const name of ["Left", "Right", "Brake", "Gas"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    }
    await expect(page.locator("#hint")).toBeHidden();
  });

  test("keyboard: Enter on Large chooses it, Esc goes Back to the pause menu, Enter and P do nothing", async ({
    page,
  }) => {
    await open(page);
    await race(page);
    await skipCountdown(page);
    await page.keyboard.press("Escape");
    await tabTo(page, "Settings");
    await page.keyboard.press("Enter");
    await expect(settingsScreen(page)).toBeVisible();
    await settle(page);
    await page.keyboard.press("Enter");
    await page.keyboard.press("KeyP");
    await expect(settingsScreen(page)).toBeVisible();
    const large = page.locator('#settings [data-button-size="large"]');
    await large.focus();
    await page.keyboard.press("Enter");
    await expect(large).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("Escape");
    await expect(settingsScreen(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Resume" })).toBeVisible();
    expect(await paused(page)).toBe(true);
    // A quick second Esc must not resume at once.
    await page.keyboard.press("Escape");
    expect(await paused(page)).toBe(true);
  });

  test("no stuck gas: gas held at the pause is let go by Settings, even with Never", async ({
    page,
  }) => {
    await open(page);
    await race(page);
    await skipCountdown(page);
    await page.keyboard.down("KeyW");
    expect((await held(page)).gas).toBe(true);
    await page.keyboard.press("Escape");
    await tabTo(page, "Settings");
    await page.keyboard.press("Enter");
    await settle(page);
    await tabTo(page, "Never");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await settle(page);
    await page.keyboard.press("Escape");
    expect(await paused(page)).toBe(false);
    await page.keyboard.up("KeyW");
    const f = await frames(page);
    await expect.poll(() => frames(page)).toBeGreaterThan(f + 10);
    expect((await held(page)).gas).toBe(false);
    expect((await state(page)).speed).toBe(0);
  });
});

test("other racers' names: Big by default; Off is still Off after a reload", async ({ page }) => {
  await open(page);
  await tapId(page, "#open-settings");
  await expect(page.getByRole("group", { name: "Other racers' names" })).toBeVisible();
  await expect(page.locator('[data-names="big"]')).toHaveAttribute("aria-pressed", "true");
  await tapId(page, '[data-names="off"]');
  await page.reload();
  await ready(page);
  await tapId(page, "#open-settings");
  await expect(page.locator('[data-names="off"]')).toHaveAttribute("aria-pressed", "true");
});

test("other racers' names: a saved value nobody knows shows Big", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("tabletop-racers:settings", JSON.stringify({ v: 1, names: "huge" })),
  );
  await open(page);
  await tapId(page, "#open-settings");
  await expect(page.locator('[data-names="big"]')).toHaveAttribute("aria-pressed", "true");
});

test("all four rows show above the preview on a 360 high phone", async ({ page }) => {
  await open(page);
  await page.setViewportSize({ width: 800, height: 360 });
  await toHome(page);
  await tap(page, "Settings");
  for (const row of ["#size-row", "#controls-row", "#names-row", "#tint-row"]) {
    await expect(page.locator(row)).toBeInViewport({ ratio: 1 });
  }
  // The preview's buttons stay their true size.
  const gas = await page.locator('#settings-preview [data-look="gas"]').boundingBox();
  expect(Math.round(gas.height)).toBe(99);
});
