// Spec 07-07: the menu rework. Three icons, one Track Editor button, Settings without the racer
// name, the back arrow, the label on the Account icon, and the builder's New track and Delete track.
import { expect, test } from "@playwright/test";
import {
  KITCHEN,
  RUN,
  loops,
  open,
  pick,
  tap,
  touch,
  tapId,
  ready,
  toBuilder,
  toRace,
} from "./helpers.js";

const entry = (name, mode, track) =>
  JSON.stringify({
    version: 1,
    name,
    mode,
    cols: track.cols,
    rows: track.rows,
    tiles: track.tiles,
  });
async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await ready(page);
}
const box = async (page, selector) => {
  const b = await page.locator(selector).boundingBox();
  return { ...b, right: b.x + b.width, bottom: b.y + b.height };
};
const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
const settle = (page) => page.waitForFunction(() => !window.__game.guarded());
const noScroll = (page) =>
  page.evaluate(() => {
    const cards = ["menu-card", "settings-card", "account-card"]
      .map((id) => document.getElementById(id))
      .filter((el) => el && el.getClientRects().length > 0);
    return (
      document.documentElement.scrollHeight > innerHeight ||
      document.documentElement.scrollWidth > innerWidth ||
      cards.some((c) => c.scrollWidth > c.clientWidth + 1)
    );
  });

test("three icons: Leaderboard, Account and Settings sit in the card's top-right corner, 44 pixels or more, inside it", async ({
  page,
}) => {
  await open(page);
  const card = await box(page, "#menu-card");
  const title = await box(page, "#menu-card h1");
  const icons = [];
  for (const name of ["Leaderboard", "Account", "Settings"]) {
    const b = await page.getByRole("button", { name, exact: true }).boundingBox();
    expect(b.width, name).toBeGreaterThanOrEqual(44);
    expect(b.height, name).toBeGreaterThanOrEqual(44);
    expect(b.x, name).toBeGreaterThanOrEqual(card.x);
    expect(b.x + b.width, name).toBeLessThanOrEqual(card.right);
    expect(b.y, name).toBeGreaterThanOrEqual(card.y);
    expect(b.y + b.height, name).toBeLessThanOrEqual(card.bottom);
    // The title's line, in the right half of the card.
    expect(b.y, name).toBeLessThan(title.bottom);
    expect(b.x, name).toBeGreaterThan(card.x + card.width / 2);
    icons.push(b);
  }
  // In that order, left to right.
  expect(icons[0].x).toBeLessThan(icons[1].x);
  expect(icons[1].x).toBeLessThan(icons[2].x);
  // The corner icons that used to sit on the screen's corner are gone.
  await expect(page.locator("#menu > #open-board, #menu > #open-settings")).toHaveCount(0);
});

test("the back arrow: Settings and Account turn their icon into Back; tapping it or Esc returns to the menu; no bottom Back button", async ({
  page,
}) => {
  await open(page);
  await tap(page, "Settings");
  const back = page.getByRole("button", { name: "Back", exact: true });
  await expect(back).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeHidden();
  const card = await box(page, "#settings-card");
  const b = await back.boundingBox();
  expect(b.y).toBeLessThan(card.y + 80);
  expect(b.x + b.width).toBeLessThanOrEqual(card.right);
  await expect(page.getByRole("button", { name: "What's new", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account", exact: true })).toBeVisible();
  await tap(page, "Back");
  await expect(page.locator("#menu")).toBeVisible();

  await tap(page, "Settings");
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();

  await tap(page, "Account");
  await expect(page.locator("#account")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back", exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Account", exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Leaderboard", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Settings", exact: true })).toBeVisible();
  await tap(page, "Back");
  await expect(page.locator("#menu")).toBeVisible();
  await tap(page, "Account");
  await settle(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#menu")).toBeVisible();
});

test("the icons move between screens: Settings to Account and back, and the Race screen's Leaderboard opens its board over it", async ({
  page,
}) => {
  await open(page);
  await page.route("**/api/v1/boards/**", (route) =>
    route.fulfill({ json: { top: [], you: null } }),
  );
  await tap(page, "Settings");
  await tap(page, "Account");
  await expect(page.locator("#account")).toBeVisible();
  await tap(page, "Settings");
  await expect(page.locator("#settings")).toBeVisible();
  await tap(page, "Account");
  await tap(page, "Back");
  await page.waitForFunction(() => !window.__game.guarded());
  await tap(page, "Leaderboard");
  await expect(page.locator("#board")).toBeVisible();
  await tap(page, "Back");
  await expect(page.locator("#menu")).toBeVisible();
});

test("Settings is smaller: no Racer name row and no Sync control; the ? is in the title row, in place of Leaderboard", async ({
  page,
}) => {
  await open(page);
  await tap(page, "Settings");
  await expect(page.getByText("Racer name")).toBeHidden();
  await expect(page.locator("#settings").getByText("Sync")).toHaveCount(0);
  await expect(page.locator("#settings").getByRole("link", { name: "Privacy" })).toHaveCount(0);
  for (const name of ["Button size", "On-screen controls", "Next tile"]) {
    await expect(page.locator("#settings-card").getByText(name).first()).toBeVisible();
  }
  // The title row holds ?, Account and Back, in that order, and no Leaderboard.
  const names = await page
    .locator("#settings-card .card-head .icons button")
    .evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-label")));
  expect(names).toEqual(["What's new", "Account", "Back"]);
  await expect(page.locator("#settings").getByRole("button", { name: "Leaderboard" })).toHaveCount(
    0,
  );
  const head = await box(page, "#settings-card .card-head");
  const q = await box(page, "#open-version");
  expect(q.y).toBeGreaterThanOrEqual(head.y - 1);
  expect(q.bottom).toBeLessThanOrEqual(head.bottom + 1);
  expect(q.width).toBeGreaterThanOrEqual(44);
  expect(q.height).toBeGreaterThanOrEqual(44);
});

test("the Settings window is drawn over the gas and brake buttons", async ({ page }) => {
  await open(page);
  await tap(page, "Settings");
  // Where the card and the gas button overlap, the card is what a touch would hit.
  const card = await box(page, "#settings-card");
  const gas = await box(page, '#settings [data-look="gas"]');
  const x = Math.round(Math.max(card.x, gas.x) + 4);
  const y = Math.round(Math.max(card.y, gas.y) + 4);
  const overlap = card.x + card.width > gas.x && card.y + card.height > gas.y;
  if (overlap) {
    const top = await page.evaluate(
      ([px, py]) => document.elementFromPoint(px, py)?.closest("#settings-card") !== null,
      [x, y],
    );
    expect(top).toBe(true);
  }
  // The card keeps no room for the pads: it may reach down to the bottom of the screen.
  const zs = await page.evaluate(() => {
    const z = (sel) => Number(getComputedStyle(document.querySelector(sel)).zIndex);
    return [z("#settings-card"), z("#settings .pad-right")];
  });
  expect(zs[0]).toBeGreaterThan(zs[1]);
});

test("the label: the pointer resting on the Account icon says Guest, or the racer name once logged in", async ({
  page,
}) => {
  await open(page);
  await settle(page);
  const icon = page.getByRole("button", { name: "Account", exact: true });
  const tip = page.locator("#account-tip");
  await expect(tip).toBeHidden();
  await icon.hover();
  await expect(tip).toHaveText("Guest");
  await page.mouse.move(5, 5);
  await expect(tip).toBeHidden();
  // A logged-in phone: the stored name, never anything a server said.
  await page.evaluate(() => {
    const key = "tabletop-racers:account";
    const now = JSON.parse(localStorage.getItem(key));
    localStorage.setItem(key, JSON.stringify({ ...now, name: "Silly Walrus", token: "t" }));
  });
  await icon.hover();
  await expect(tip).toHaveText("Silly Walrus");
});

test("Track Editor on a saved track opens it to edit; on Short loop it opens an unsaved copy under a random name", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast", "laps", loops(1)[0]) });
  await pick(page, "Sticky Toast");
  await toBuilder(page);
  await expect(page.locator("#problems")).toHaveText("Sticky Toast: ready to race");
  await tap(page, "More");
  await expect(page.getByRole("button", { name: "Delete track" })).toBeVisible();
  await tap(page, "Close");
  await tap(page, "Back");
  await expect(page.locator("#home")).toBeVisible();

  await pick(page, "Short loop");
  await toBuilder(page);
  // The copy has a random name from the lists, never "Short loop copy".
  const copy = (await page.locator("#problems").textContent()).split(":")[0];
  expect(copy).not.toBe("Short loop copy");
  await expect(cell(page, 3, 4)).toHaveAttribute("data-type", "startFinish");
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":track:"))),
  ).toEqual(["tabletop-racers:track:k"]);
  await touch(page, cell(page, 3, 4));
  await touch(page, cell(page, 3, 4));
  await tap(page, "Save");
  await expect(page.locator("#name-line")).toHaveText(copy);
});

test("New track opens an empty grid; Delete track deletes a saved track once confirmed, and is absent for a copy", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:k": entry("Sticky Toast", "laps", KITCHEN) });
  await pick(page, "Short loop");
  await toBuilder(page);
  // An unsaved copy cannot be deleted.
  await tap(page, "More");
  await expect(page.getByRole("button", { name: "Delete track" })).toBeHidden();
  await tap(page, "New track");
  await expect(page.locator("#grid [data-type]")).toHaveCount(0);
  await expect(page.locator("#problems")).toContainText("New track");
  await tap(page, "More");
  await expect(page.getByRole("button", { name: "Delete track" })).toBeHidden();
  await tap(page, "Close");
  await tap(page, "Back");

  await pick(page, "Sticky Toast");
  await toBuilder(page);
  await tap(page, "More");
  await tap(page, "Delete track");
  await expect(page.getByText("Delete Sticky Toast?")).toBeVisible();
  await tap(page, "Cancel");
  expect(await page.evaluate(() => localStorage.getItem("tabletop-racers:track:k") !== null)).toBe(
    true,
  );
  await page.waitForFunction(() => !document.getElementById("builder").inert);
  await tap(page, "More");
  await tap(page, "Delete track");
  await tap(page, "Delete");
  await expect(page.locator("#home")).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("tabletop-racers:track:k"))).toBeNull();
  await toRace(page);
  await expect(page.locator("#name-value")).toHaveText("Short loop");
});

test("New track asks before dropping changes, with the existing wording", async ({ page }) => {
  await open(page);
  await pick(page, "Short loop");
  await toBuilder(page);
  await touch(page, cell(page, 3, 4));
  await tap(page, "More");
  await tap(page, "New track");
  await expect(page.getByText("Discard changes?")).toBeVisible();
  await tap(page, "Keep editing");
  await expect(cell(page, 3, 4)).toHaveAttribute("data-type", "startFinish");
  await page.waitForFunction(() => !document.getElementById("builder").inert);
  await tap(page, "More");
  await tap(page, "New track");
  await tap(page, "Discard");
  await expect(page.locator("#grid [data-type]")).toHaveCount(0);
});

test("the builder is loops only: no Laps or A to B row, and a saved A to B track never opens", async ({
  page,
}) => {
  await open(page);
  await seed(page, { "tabletop-racers:track:r": entry("Wobbly Jar", "aToB", RUN) });
  await toBuilder(page);
  await expect(page.locator("#grid")).toBeVisible();
  await expect(page.getByRole("button", { name: "A to B", exact: true })).toBeHidden();
  await expect(page.getByRole("button", { name: "Laps", exact: true })).toBeHidden();
  await expect(page.locator("#problems")).not.toContainText("Route");
  // Nothing was deleted, and nothing was changed.
  const kept = await page.evaluate(() => localStorage.getItem("tabletop-racers:track:r"));
  expect(JSON.parse(kept)).toMatchObject({ name: "Wobbly Jar", mode: "aToB" });
});

for (const [width, height] of [
  [568, 320],
  [640, 320],
]) {
  test(`touch rules at ${width} by ${height}: nothing scrolls on the menu, Settings or Account, and every control is 44 pixels`, async ({
    page,
  }) => {
    await open(page);
    await page.setViewportSize({ width, height });
    const small = () =>
      page.evaluate(() =>
        [
          ...document.querySelectorAll(
            "#menu button, #settings button:not(.pad button), #account button, #account a",
          ),
        ]
          .filter((el) => el.getClientRects().length > 0)
          .map((el) => ({ el: el.id || el.textContent, r: el.getBoundingClientRect() }))
          .filter(({ r }) => r.width < 44 || r.height < 44)
          .map(({ el }) => el),
      );
    expect(await noScroll(page)).toBe(false);
    expect(await small()).toEqual([]);
    await tap(page, "Settings");
    await settle(page);
    expect(await noScroll(page)).toBe(false);
    expect(await small()).toEqual([]);
    await tap(page, "Account");
    await settle(page);
    expect(await noScroll(page)).toBe(false);
    expect(await small()).toEqual([]);
    const card = await box(page, "#account-card");
    expect(card.bottom).toBeLessThanOrEqual(height);
    // The pop-ups fit, too.
    await tapId(page, "#open-login");
    expect(await box(page, "#login-card")).toMatchObject({ y: expect.any(Number) });
    expect((await box(page, "#login-card")).bottom).toBeLessThanOrEqual(height);
    await tapId(page, "#login-back");
    await tapId(page, "#open-create");
    await page.locator("#create-pin").fill("402913");
    await page.locator("#create-again").fill("402914");
    const create = await box(page, "#create-card");
    expect(create.y).toBeGreaterThanOrEqual(0);
    expect(create.bottom).toBeLessThanOrEqual(height);
    for (const id of ["#create-pin", "#create-again", "#create-go", "#create-back"]) {
      const b = await box(page, id);
      expect(b.height, id).toBeGreaterThanOrEqual(44);
    }
  });
}

test("the PIN fields use a numeric keypad and never keep the PIN", async ({ page }) => {
  await open(page);
  await tap(page, "Account");
  await tapId(page, "#open-create");
  for (const id of ["#create-pin", "#create-again"]) {
    await expect(page.locator(id)).toHaveAttribute("inputmode", "numeric");
    await expect(page.locator(id)).toHaveAttribute("type", "password");
    await expect(page.locator(id)).toHaveAttribute("autocomplete", "off");
  }
  await page.locator("#create-pin").fill("402913");
  expect(JSON.stringify(await page.evaluate(() => ({ ...localStorage })))).not.toContain("402913");
});
