// Spec 10-04: track names come from lists. The picker, the three Save cases, the rename of old
// names at load and its notice, in the real game.
import { expect, test } from "@playwright/test";
import { readTrackName } from "../src/game/track-names.js";
import { writeCode } from "../src/game/code.js";
import {
  KITCHEN,
  confirmSave,
  hold,
  open,
  openSave,
  pick,
  pickName,
  tap,
  touch,
  newTrack,
  drag,
  loops,
} from "./helpers.js";

const SAVED = "tabletop-racers:track:";
const cell = (page, x, y) => page.locator(`#grid [data-x="${x}"][data-y="${y}"]`);
/** A saved track as an older version wrote it, so any name can be tested. */
const entry = (name, track) =>
  JSON.stringify({
    version: 1,
    name,
    mode: "laps",
    cols: track.cols,
    rows: track.rows,
    tiles: track.tiles,
  });
const stored = (page) =>
  page.evaluate((prefix) => {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix))
        out[key.slice(prefix.length)] = JSON.parse(localStorage.getItem(key));
    }
    return out;
  }, SAVED);
/** Put entries in storage and load the game again, as a player coming back would. */
async function seed(page, items) {
  await page.evaluate((all) => {
    for (const [key, value] of Object.entries(all)) localStorage.setItem(key, value);
  }, items);
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
}
async function edit(page, name) {
  await pick(page, name);
  await tap(page, "Track Builder");
  await expect(page.locator("#grid")).toBeVisible();
}
/** Move the start/finish one cell along the bottom row: another valid track. */
async function moveStart(page, from, to) {
  await expect(page.locator("#builder")).not.toHaveAttribute("inert");
  await drag(page, cell(page, from, 4), cell(page, to, 4));
  await drag(
    page,
    page.getByRole("button", { name: "Straight", exact: true }),
    cell(page, from, 4),
  );
  await touch(page, cell(page, from, 4));
  await expect(cell(page, from, 4)).toHaveAttribute("data-rotation", "90");
}
const line = (page) => page.locator("#name-line");
const lineText = async (page) => String(await line(page).textContent());

test("name a new track: the card offers a free list name, and the picked one is saved", async ({
  page,
}) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 1, 1));
  await tap(page, "Save");
  await expect(page.locator("#save-title")).toHaveText("Name your track");
  expect(readTrackName(await lineText(page))).not.toBeNull();
  await expect(page.locator("#save-new")).toBeHidden();
  await pickName(page, "Sticky Toast Run");
  await expect(line(page)).toHaveText("Sticky Toast Run");
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  const saved = Object.values(await stored(page));
  expect(saved.map((t) => t.name)).toEqual(["Sticky Toast Run"]);
  await tap(page, "Menu");
  // An unfinished track is never shown on the Race screen (spec 19-02).
  await expect(page.locator("#name-value")).toHaveText("Short loop");
});

test("Random draws another free name", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await drag(page, page.getByRole("button", { name: "Straight" }), cell(page, 1, 1));
  await tap(page, "Save");
  const seen = new Set([await lineText(page)]);
  for (let i = 0; i < 6; i++) {
    await page.locator("#name-random").dispatchEvent("pointerdown");
    const now = await lineText(page);
    expect(readTrackName(now)).not.toBeNull();
    seen.add(now);
  }
  expect(seen.size).toBeGreaterThan(1);
});

test("no text box takes a track name anywhere", async ({ page }) => {
  await open(page);
  await newTrack(page);
  await tap(page, "Save");
  await expect(page.locator("#save-dialog input, #builder input")).toHaveCount(0);
  await expect(page.locator("#menu input[type=text], #menu input:not([type])")).toHaveCount(0);
});

test("an untouched saved track is a rename: one Save button, and the code and times stay", async ({
  page,
}) => {
  await open(page);
  await seed(page, { [`${SAVED}k`]: entry("Sticky Toast", KITCHEN) });
  const code = String(writeCode(KITCHEN, "laps"));
  await page.evaluate(
    (c) => localStorage.setItem(`tabletop-racers:best:${c}:laps:3`, "2292"),
    code,
  );
  await edit(page, "Sticky Toast");
  await tap(page, "Save");
  await expect(page.locator("#save-title")).toHaveText("Rename track");
  await expect(page.locator("#save-new")).toBeHidden();
  await expect(page.locator("#save-confirm")).toHaveText("Save");
  await pickName(page, "Fluffy Waffle");
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  const saved = await stored(page);
  expect(Object.keys(saved)).toEqual(["k"]);
  expect(saved.k.name).toBe("Fluffy Waffle");
  expect(saved.k.code).toBe(code);
  expect(
    await page.evaluate((c) => localStorage.getItem(`tabletop-racers:best:${c}:laps:3`), code),
  ).toBe("2292");
});

test("changed layout: Replace keeps the track and says its times stay with the old layout", async ({
  page,
}) => {
  await open(page);
  await seed(page, { [`${SAVED}k`]: entry("Sticky Toast", KITCHEN) });
  const old = String(writeCode(KITCHEN, "laps"));
  await page.evaluate((c) => localStorage.setItem(`tabletop-racers:best:${c}:laps:3`, "2292"), old);
  await edit(page, "Sticky Toast");
  await moveStart(page, 3, 2);
  await tap(page, "Save");
  await expect(page.locator("#save-title")).toHaveText("Save changes");
  await expect(page.locator("#save-confirm")).toHaveText("Replace Sticky Toast");
  await expect(page.locator("#save-new")).toBeVisible();
  await expect(page.locator("#save-lead")).toHaveText("Its best times stay with the old layout");
  await pickName(page, "Big Jam");
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  const saved = await stored(page);
  expect(Object.keys(saved)).toEqual(["k"]);
  expect(saved.k.name).toBe("Big Jam");
  expect(saved.k.code).not.toBe(old);
  await expect(page.locator("#problems")).toHaveText("New track: no best time yet");
  expect(
    await page.evaluate((c) => localStorage.getItem(`tabletop-racers:best:${c}:laps:3`), old),
  ).toBe("2292");
});

test("changed layout: Save as new keeps the original as it was and gives the copy a free name", async ({
  page,
}) => {
  await open(page);
  await seed(page, { [`${SAVED}k`]: entry("Sticky Toast", KITCHEN) });
  await edit(page, "Sticky Toast");
  await moveStart(page, 3, 2);
  await tap(page, "Save");
  await expect(page.locator("#save-new")).toBeVisible();
  // The name left as the original's: a random free one is used instead.
  await page.locator("#save-new").dispatchEvent("pointerdown");
  await expect(page.locator("#save-dialog")).toBeHidden();
  const saved = await stored(page);
  expect(Object.keys(saved)).toHaveLength(2);
  expect(saved.k.name).toBe("Sticky Toast");
  expect(saved.k.code).toBe(String(writeCode(KITCHEN, "laps")));
  const copy = Object.entries(saved).find(([id]) => id !== "k")[1];
  expect(readTrackName(copy.name)).not.toBeNull();
  expect(copy.name).not.toBe("Sticky Toast");
  await expect(page.locator("#problems")).toHaveText(`New track: ${copy.name} · no best time yet`);
  // The builder now holds the copy, so the next Save without a change is a rename of it.
  await tap(page, "Save");
  await expect(page.locator("#save-title")).toHaveText("Rename track");
});

test("a taken name is refused on the card, which stays open; Cancel saves nothing", async ({
  page,
}) => {
  await open(page);
  await seed(page, {
    [`${SAVED}k`]: entry("Sticky Toast", KITCHEN),
    [`${SAVED}j`]: entry("Big Jam", loops(1)[0]),
  });
  await edit(page, "Sticky Toast");
  await moveStart(page, 3, 2);
  await openSave(page, "Big Jam");
  await confirmSave(page);
  await expect(page.getByText("That name is taken")).toBeVisible();
  await expect(page.locator("#save-dialog")).toBeVisible();
  await page.locator("#save-new").dispatchEvent("pointerdown");
  await expect(page.getByText("That name is taken")).toBeVisible();
  await tap(page, "Cancel");
  await expect(page.locator("#save-dialog")).toBeHidden();
  const saved = await stored(page);
  expect(
    Object.values(saved)
      .map((t) => t.name)
      .sort(),
  ).toEqual(["Big Jam", "Sticky Toast"]);
  await expect(cell(page, 2, 4)).toHaveAttribute("data-type", "startFinish");
});

test("old names are renamed at load, once, with a notice that lists them", async ({ page }) => {
  await open(page);
  const [a, b] = loops(2);
  await seed(page, {
    [`${SAVED}a`]: entry("Mine", KITCHEN),
    [`${SAVED}b`]: entry("Zoom 2", a),
    [`${SAVED}c`]: entry("Sticky Toast", b),
  });
  await expect(page.locator("#saves-notice")).toBeVisible();
  await expect(page.locator("#renamed-card h2")).toHaveText("Your tracks have new names");
  const lines = await page.locator("#renamed-lines li").allTextContents();
  expect(lines.map((l) => l.split(" → ")[0]).sort()).toEqual(["Mine", "Zoom 2"]);
  for (const l of lines) expect(readTrackName(l.split(" → ")[1])).not.toBeNull();
  await expect(page.locator("#renamed-order")).toHaveText(
    "The menu lists tracks by name, so their order may have changed",
  );
  await expect(page.locator("#renamed-next")).toBeHidden();
  await page.locator("#renamed-ok").dispatchEvent("pointerdown");
  await expect(page.locator("#saves-notice")).toBeHidden();
  const saved = await stored(page);
  expect(Object.keys(saved).sort()).toEqual(["a", "b", "c"]);
  expect(saved.c.name).toBe("Sticky Toast");
  for (const t of Object.values(saved)) expect(readTrackName(t.name)).not.toBeNull();
  // A second load changes nothing and shows nothing.
  await page.reload();
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  await expect(page.locator("#saves-notice")).toBeHidden();
  expect(await stored(page)).toEqual(saved);
});

test("many renames are paged five to a page and OK closes from any page", async ({ page }) => {
  await hold(page, "landscape");
  await page.setViewportSize({ width: 640, height: 320 });
  await page.goto("/?test");
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  const some = loops(12);
  const items = {};
  some.forEach((track, i) => (items[`${SAVED}t${i}`] = entry(`Old ${i}`, track)));
  await seed(page, items);
  const card = page.locator("#renamed-card");
  await expect(card).toBeVisible();
  await expect(page.locator("#renamed-page")).toHaveText("Page 1 of 3");
  await expect(page.locator("#renamed-lines li")).toHaveCount(5);
  await expect(page.locator("#renamed-prev")).toBeDisabled();
  // The card fits the narrowest phone, buttons and all.
  const box = await card.boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(320);
  for (const id of ["#renamed-prev", "#renamed-next", "#renamed-ok"]) {
    const b = await page.locator(id).boundingBox();
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.y + b.height).toBeLessThanOrEqual(320);
  }
  await page.locator("#renamed-next").dispatchEvent("pointerdown");
  await expect(page.locator("#renamed-page")).toHaveText("Page 2 of 3");
  await page.locator("#renamed-next").dispatchEvent("pointerdown");
  await expect(page.locator("#renamed-page")).toHaveText("Page 3 of 3");
  await expect(page.locator("#renamed-lines li")).toHaveCount(2);
  await expect(page.locator("#renamed-next")).toBeDisabled();
  const shown = [];
  // Every one of the 12 is listed once across the pages.
  for (let p = 0; p < 3; p++) {
    shown.push(...(await page.locator("#renamed-lines li").allTextContents()));
    if (p < 2) continue;
    await page.locator("#renamed-prev").dispatchEvent("pointerdown");
    await page.locator("#renamed-prev").dispatchEvent("pointerdown");
    break;
  }
  await expect(page.locator("#renamed-page")).toHaveText("Page 1 of 3");
  shown.push(...(await page.locator("#renamed-lines li").allTextContents()));
  await page.locator("#renamed-next").dispatchEvent("pointerdown");
  shown.push(...(await page.locator("#renamed-lines li").allTextContents()));
  expect(new Set(shown.map((l) => l.split(" → ")[0])).size).toBe(12);
  await page.locator("#renamed-ok").dispatchEvent("pointerdown");
  await expect(page.locator("#saves-notice")).toBeHidden();
});

test("the longest name fits the menu on the narrowest phone", async ({ page }) => {
  await hold(page, "landscape");
  await page.setViewportSize({ width: 640, height: 320 });
  await page.goto("/?test");
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  const longest = "Crumbly Crunchy Toaster Circuit";
  expect(longest).toHaveLength(31);
  expect(readTrackName(longest)).not.toBeNull();
  await seed(page, { [`${SAVED}k`]: entry(longest, KITCHEN) });
  await pick(page, longest);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const menu = await page.locator("#menu-card").boundingBox();
  expect(menu.x + menu.width).toBeLessThanOrEqual(640);
  expect(menu.y + menu.height).toBeLessThanOrEqual(320);
});
