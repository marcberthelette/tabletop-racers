// Settings sets Button size and Next tile with sliders; On-screen controls stays a switch (spec 07-06).
import { expect, test } from "@playwright/test";
import { SIZE_NAMES, open, race, release, skipCountdown, slide, tap, tintTo } from "./helpers.js";

const settle = (page) => page.waitForTimeout(350);
const saved = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tabletop-racers:settings") ?? "null"));
const slider = (page, name) => page.getByRole("slider", { name, exact: true });
const tint = async (page) => (await page.evaluate(() => window.__game.scene())).tint;
const gasWidth = async (page) =>
  Math.round((await page.locator('#settings [data-look="gas"]').boundingBox()).width);

async function openSettings(page) {
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await settle(page);
}

test("Settings sliders: Button size and Next tile are sliders, On-screen controls a three-way switch", async ({
  page,
}) => {
  const problems = await open(page);
  await openSettings(page);
  await expect(slider(page, "Button size")).toBeVisible();
  await expect(slider(page, "Next tile")).toBeVisible();
  await expect(page.locator("#settings").getByRole("slider")).toHaveCount(2);
  for (const name of ["Auto", "Always", "Never"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
  }
  // The old rows of buttons are gone.
  for (const name of [...SIZE_NAMES, "Off", "20%", "40%", "60%"]) {
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  }
  // A tick at every stop, without number labels; each line at least 44 pixels high; no scrolling.
  await expect(page.locator("#row-size .ticks i")).toHaveCount(4);
  await expect(page.locator("#row-tint .ticks i")).toHaveCount(7);
  await expect(page.locator("#settings .marks")).toHaveCount(0);
  for (const name of ["Button size", "Next tile"]) {
    expect((await slider(page, name).boundingBox()).height).toBeGreaterThanOrEqual(44);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight)).toBe(
    false,
  );
  // Rows keep the picture's order: Button size, On-screen controls, Next tile.
  const ys = await page.evaluate(() =>
    ["slide-size", "controls-row", "slide-tint"].map(
      (id) => document.getElementById(id)?.getBoundingClientRect().top,
    ),
  );
  expect(ys[0]).toBeLessThan(ys[1]);
  expect(ys[1]).toBeLessThan(ys[2]);
  expect(problems).toEqual([]);
});

test("live change: Button size follows the handle, and is saved only when it is let go", async ({
  page,
}) => {
  await open(page);
  await openSettings(page);
  const widths = [65, 80, 100, 120];
  for (const [i, width] of widths.entries()) {
    await slide(page, "slide-size", i);
    await expect(page.locator("#size-value")).toHaveText(SIZE_NAMES[i]);
    await expect(slider(page, "Button size")).toHaveAttribute("aria-valuetext", SIZE_NAMES[i]);
    await expect.poll(() => gasWidth(page)).toBe(width);
  }
  expect(await saved(page)).toBeNull();
  await page.locator("#slide-size").dispatchEvent("change");
  expect(await saved(page)).toMatchObject({ v: 1, size: "xlarge" });
});

test("live change: Next tile reads Off and 10% to 60%, and set to 30% the tint is 30%", async ({
  page,
}) => {
  await open(page);
  await openSettings(page);
  const words = ["Off", "10%", "20%", "30%", "40%", "50%", "60%"];
  for (const [i, text] of words.entries()) {
    await slide(page, "slide-tint", i);
    await expect(page.locator("#tint-value")).toHaveText(text);
    await expect(slider(page, "Next tile")).toHaveAttribute("aria-valuetext", text);
  }
  expect(await saved(page)).toBeNull();
  await tintTo(page, 30);
  expect(await saved(page)).toMatchObject({ v: 1, nextTile: 30 });
  await settle(page);
  await tap(page, "Back");
  await race(page);
  await expect.poll(async () => (await tint(page))?.alpha).toBe(0.3);
});

test("saved values: 40% and Large show on the sliders; 35 reads as Off", async ({ page }) => {
  await open(page);
  const seed = (nextTile) =>
    page.evaluate(
      (n) =>
        localStorage.setItem(
          "tabletop-racers:settings",
          JSON.stringify({ v: 1, size: "large", controls: "auto", nextTile: n }),
        ),
      nextTile,
    );
  const reload = async () => {
    await page.reload();
    await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
    await openSettings(page);
  };
  await seed(40);
  await reload();
  await expect(page.locator("#size-value")).toHaveText("Large");
  await expect(page.locator("#slide-size")).toHaveValue("2");
  await expect(page.locator("#tint-value")).toHaveText("40%");
  await expect(page.locator("#slide-tint")).toHaveValue("4");
  await seed(35);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await openSettings(page);
  await expect(page.locator("#tint-value")).toHaveText("Off");
});

test("a tap anywhere on a line moves the handle there and saves it", async ({ page }) => {
  await open(page);
  await openSettings(page);
  await page.evaluate(() => {
    window.__log = [];
    for (const type of [
      "pointerdown",
      "pointerup",
      "pointercancel",
      "touchstart",
      "touchend",
      "input",
      "change",
    ]) {
      document.addEventListener(
        type,
        (e) =>
          window.__log.push(
            `${type}:${e.target.id || e.target.tagName}:${e.clientX ?? ""}:${document.getElementById("slide-tint").value}:${window.__game.guarded()}`,
          ),
        true,
      );
    }
  });
  const b = await slider(page, "Next tile").boundingBox();
  const room = b.width - 30;
  const y = b.y + b.height / 2;
  await page.touchscreen.tap(b.x + 15 + room, y);
  await page.waitForTimeout(500);
  const diag = await page.evaluate(
    ([x, y]) => ({
      log: window.__log,
      at: document.elementFromPoint(x, y)?.id || document.elementFromPoint(x, y)?.tagName,
      rows: [
        document.getElementById("settings-rows").scrollHeight,
        document.getElementById("settings-rows").clientHeight,
      ],
    }),
    [b.x + 15 + room, y],
  );
  expect(await page.locator("#tint-value").textContent(), JSON.stringify({ b, diag })).toBe("60%");
  expect(await saved(page)).toMatchObject({ nextTile: 60 });
  await page.touchscreen.tap(b.x + 15 + room / 2, y);
  await expect(page.locator("#tint-value")).toHaveText("30%");
  expect(await saved(page)).toMatchObject({ nextTile: 30 });
  const s = await slider(page, "Button size").boundingBox();
  await page.touchscreen.tap(s.x + 15 + (s.width - 30), s.y + s.height / 2);
  await expect(page.locator("#size-value")).toHaveText("Extra large");
  expect(await saved(page)).toMatchObject({ size: "xlarge", nextTile: 30 });
});

test("the 300 ms tap guard also covers the sliders: a touch right after Settings opens does nothing", async ({
  page,
}) => {
  await open(page);
  const result = await page.evaluate(() => {
    const touch = (el, clientX) =>
      el.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          cancelable: true,
          pointerType: "touch",
          clientX,
          clientY: el.getBoundingClientRect().top + 20,
        }),
      );
    touch(document.getElementById("open-settings"), 5);
    const line = document.getElementById("slide-tint");
    touch(line, line.getBoundingClientRect().right - 2);
    // A native slider moves under the finger whatever the event does: it is put back.
    line.value = "5";
    line.dispatchEvent(new Event("input", { bubbles: true }));
    line.dispatchEvent(new Event("change", { bubbles: true }));
    return { value: line.value, text: document.getElementById("tint-value").textContent };
  });
  expect(result).toEqual({ value: "0", text: "Off" });
  expect(await saved(page)).toBeNull();
  await settle(page);
  await tintTo(page, 50);
  await expect(page.locator("#tint-value")).toHaveText("50%");
});

test("while Button size is dragged the panel's layout is held, and moves on when it is let go", async ({
  page,
}) => {
  await open(page);
  await openSettings(page);
  const layout = () =>
    page.evaluate(() => {
      const card = document.getElementById("settings-card").getBoundingClientRect();
      const line = document.getElementById("slide-size").getBoundingClientRect();
      const room = getComputedStyle(document.getElementById("settings")).paddingBottom;
      return { card: [card.top, card.height], line: [line.top, line.height], room };
    });
  const before = await layout();
  await page.evaluate(() => {
    const line = document.getElementById("slide-size");
    const b = line.getBoundingClientRect();
    // Over the handle at Normal, so this is a drag, not a tap on the line.
    line.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerType: "touch",
        clientX: b.left + 15 + (b.width - 30) / 3,
        clientY: b.top + 20,
      }),
    );
  });
  await slide(page, "slide-size", 3);
  await expect.poll(() => gasWidth(page)).toBe(120);
  expect(await layout()).toEqual(before);
  await page.locator("#slide-size").dispatchEvent("pointerup", { pointerType: "touch" });
  await release(page, "slide-size", 3);
  // The room kept for the preview follows the bigger buttons again.
  await expect
    .poll(async () => parseFloat((await layout()).room))
    .toBeGreaterThan(parseFloat(before.room));
});

test.describe("on a PC", () => {
  test.use({
    hasTouch: false,
    isMobile: false,
    viewport: { width: 1100, height: 620 },
    deviceScaleFactor: 1,
  });

  test("arrow keys on a slider move only the slider, never the car, and each step is saved", async ({
    page,
  }) => {
    await open(page);
    await race(page);
    await skipCountdown(page);
    await page.keyboard.press("Escape");
    await tap(page, "Settings");
    await expect(page.locator("#settings")).toBeVisible();
    await settle(page);
    await slider(page, "Button size").focus();
    const car = () => page.evaluate(() => window.__game.race().state.car);
    const before = await car();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#size-value")).toHaveText("Large");
    expect(await saved(page)).toMatchObject({ size: "large" });
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#size-value")).toHaveText("Extra large");
    expect(await saved(page)).toMatchObject({ size: "xlarge" });
    await page.keyboard.press("ArrowLeft");
    expect(await saved(page)).toMatchObject({ size: "large" });
    const held = await page.evaluate(() => window.__game.controls());
    expect(held).toEqual({ left: false, right: false, gas: false, brake: false });
    expect(await car()).toEqual(before);
    expect(await page.evaluate(() => window.__game.paused())).toBe(true);
  });
});
