// What the browser tests share: holding the phone, opening the game and starting a race.
import { gateMarks } from "../src/game/builder.js";
import { expect } from "@playwright/test";
import { emptyTrack } from "../src/game/builder.js";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { BREAKFAST_NAMES, readTrackName } from "../src/game/track-names.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../tests/old-tracks.js";

// Saved tracks for tests. A saved track with a built-in track's tiles is merged into it at load
// (spec 10-03), so these are tracks no built-in track has.
/** Short loop raced the other way round: the same cells, the start/finish turned. */
export const KITCHEN = {
  ...SHORT_LOOP,
  tiles: SHORT_LOOP.tiles.map((t) => (t.type === "startFinish" ? { ...t, rotation: 90 } : t)),
};
const finish = A_TO_B.tiles.find((t) => t.type === "finish");
/** A to B with its finish one cell earlier. */
export const RUN = {
  ...A_TO_B,
  tiles: A_TO_B.tiles
    .filter((t) => t !== finish)
    .map((t) =>
      t.x === finish.x && t.y === finish.y - 1 ? { ...t, type: "finish", rotation: 180 } : t,
    ),
};
/** `n` different generated loops, none of them a built-in track. */
export function loops(n) {
  const codes = new Set(TRACKS.map((t) => writeCode(t.track, t.mode)));
  const out = [];
  for (let seed = 1000; out.length < n; seed++) {
    const track = generateLap(seed, emptyTrack(), { road: "skinny" });
    const code = writeCode(track, "laps");
    if (!codes.has(code)) {
      codes.add(code);
      out.push(track);
    }
  }
  return out;
}

export const NONE = { left: false, right: false, gas: false, brake: false };

/** Turn the emulated phone on its side (or upright), keeping its size. */
export async function hold(page, orientation) {
  const { width, height } = page.viewportSize();
  const landscape = width > height;
  if ((orientation === "landscape") !== landscape) {
    await page.setViewportSize({ width: height, height: width });
  }
}

/**
 * Wait for the game, then go on to the Race screen, unless something on the main menu waits for an
 * answer: a question, a notice about saved tracks, or a link still in the address.
 */
export async function ready(page) {
  await page.waitForFunction(() => window.__game && window.__game.frames() > 2);
  const waiting = await page.evaluate(
    () =>
      Boolean(document.body.dataset.dialog) ||
      !document.getElementById("saves-notice").hidden ||
      location.hash !== "",
  );
  if (!waiting) await toRace(page);
}

/**
 * Open the game on the Race screen. Returns the errors the page reports.
 * @param {import("@playwright/test").Page} page
 */
export async function open(page, orientation = "landscape") {
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  await hold(page, orientation);
  await page.goto("/?test");
  await ready(page);
  return problems;
}

/** The builder's buttons that only its menu has. */
const ON_MENU = ["Open", "Save", "More"];
/** Whether this screen is up, with no panel over it. */
const onScreen = (page, name) =>
  page.evaluate((name) => window.__game?.screen() === name && !document.body.dataset.dialog, name);

/** Tap an on-screen button: the game reacts on pointerdown. */
export async function tap(page, name) {
  // Open, Save and More are on the builder menu (spec 34-04): from the grid, go Back first.
  if (ON_MENU.includes(name) && (await onScreen(page, "builder"))) await toBuilderMenu(page);
  // The Race screen's button names its choice ("Race, Short loop, 3 laps"), beside "Race against".
  const label = name === "Race" ? /^Race($|,)/ : name;
  // A player taps once a screen has settled; the game ignores taps for a moment after one changes.
  await page.waitForFunction(() => !window.__game || !window.__game.guarded());
  await page
    .getByRole("button", { name: label, exact: name !== "Race" })
    .dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
}

/** Tap a button by its selector: for two buttons with the same words, such as the two Log in. */
export async function tapId(page, selector) {
  await page.waitForFunction(() => !window.__game || !window.__game.guarded());
  await page
    .locator(selector)
    .dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
}

/**
 * From the menu, make an account with Sync on: Account, Create account, the PIN twice, Create; then Back to the
 * menu. Waits for the name to be claimed.
 */
export async function syncOn(page, pin = "402913") {
  await tap(page, "Account");
  await tapId(page, "#open-create");
  await page.locator("#create-pin").fill(pin);
  await page.locator("#create-again").fill(pin);
  await tapId(page, "#create-go");
  await expect.poll(() => page.evaluate(() => window.__game.account().token)).toBeTruthy();
  await tap(page, "Back");
}

/** Answer yes to the question Restart or Menu asks on the pause menu (spec 09-04). */
export async function sure(page) {
  await page.waitForFunction(() => !window.__game || !window.__game.guarded());
  await page
    .locator("#confirm-ok")
    .dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true });
}

/** From a builder screen, go Back to the builder menu (spec 34-04). */
export async function toBuilderMenu(page) {
  while (["builder", "generate", "tiles"].includes(await current(page))) {
    const back = { builder: "#tool-back", generate: "#generate-back", tiles: "#tiles-back" };
    await tapId(page, back[await current(page)]);
  }
  await unguarded(page);
}

/** From the builder menu, open the manual builder. */
export async function toManual(page) {
  if ((await current(page)) !== "builder-menu") return;
  await tapId(page, "#build-manual");
  await expect.poll(() => current(page)).toBe("builder");
  await unguarded(page);
}

/** From the main menu, open the builder's menu: it has the last track opened or saved there. */
export async function openBuilderMenu(page) {
  await unguarded(page);
  await tap(page, "Track Builder");
  await expect.poll(() => current(page)).toBe("builder-menu");
  await unguarded(page);
}

/** From the main menu, open the builder on its grid. */
export async function openBuilder(page) {
  await openBuilderMenu(page);
  await toManual(page);
}

/** In the builder, open a built-in or saved track by its name with Open, on the grid. */
export async function openInBuilder(page, name) {
  await toBuilderMenu(page);
  await tap(page, "Open");
  await expect(page.locator("#picker")).toBeVisible();
  await pickCard(page, name);
  await unguarded(page);
  await toManual(page);
}

/**
 * Open the builder on the track the Race screen shows: from there, back to the main menu, Track
 * Builder, then Open. From the main menu it opens as it was left.
 */
export async function toBuilder(page) {
  const name =
    (await current(page)) === "menu"
      ? await page.evaluate(() => window.__game.currentTrack().name)
      : null;
  await toHome(page);
  await openBuilder(page);
  if (name) await openInBuilder(page, name);
}

/** Open the builder on an empty grid: Track Builder, then More and New track. */
export async function newTrack(page) {
  await toHome(page);
  await openBuilderMenu(page);
  await tap(page, "More");
  await tap(page, "New track");
  await unguarded(page);
  await toManual(page);
}

/** The names of Button size, smallest first, and each one's value. */
export const SIZE_NAMES = ["Small", "Normal", "Large", "Extra large"];
const SIZE_VALUES = ["small", "normal", "large", "xlarge"];

/** In Settings, choose a Button size by its name. */
export const sizeTo = (page, name) =>
  tapId(page, `#settings [data-button-size="${SIZE_VALUES[SIZE_NAMES.indexOf(name)]}"]`);

/** In the open picker, tap the Built in or saved card with this name. */
export async function pickCard(page, name) {
  for (const tab of ["builtIn", "mine"]) {
    await tapId(page, `#picker [data-tab="${tab}"]`);
    const card = page
      .locator("#picker-cards button")
      .filter({ has: page.getByText(name, { exact: true }) });
    if (await card.count()) {
      // A card takes a click, so the grid can scroll under a finger.
      await page.waitForFunction(() => !window.__game || !window.__game.guarded());
      await card.dispatchEvent("click");
      await expect(page.locator("#picker")).toBeHidden();
      return;
    }
  }
  throw new Error(`no track named ${name}`);
}

/** On the Race screen, choose a track by its name with Change track (spec 19-02). */
export async function pick(page, name) {
  await toRace(page);
  await tapId(page, "#change-track");
  await pickCard(page, name);
}

/** On the Race screen, step Laps to a number. */
export async function pickLaps(page, laps) {
  await toRace(page);
  for (;;) {
    const now = Number(await page.locator("#laps-value").textContent());
    if (now === laps) return;
    await tapId(page, now < laps ? "#laps-more" : "#laps-less");
  }
}

/** From the menu, pick a track (and laps) and race. Stays in the countdown. */
export async function race(page, track = "Short loop", laps) {
  await toRace(page);
  await pick(page, track);
  if (laps) await pickLaps(page, laps);
  await tap(page, "Race");
  await expect.poll(() => page.evaluate(() => window.__game.screen())).toBe("race");
}

/** Run the countdown out at once rather than wait three seconds on a slow test browser. */
export async function skipCountdown(page) {
  await page.evaluate((none) => {
    const race = window.__game.race();
    while (race.state.phase === "countdown") race.step(none);
  }, NONE);
}

export const state = (page) => page.evaluate(() => window.__game.state());
export const frames = (page) => page.evaluate(() => window.__game.frames());
export const timer = (page) => page.locator("#timer").textContent();

/** Let a few more frames be drawn: enough for the game to step if it were running. CI draws slowly. */
export async function wait(page, n = 3) {
  const from = await frames(page);
  // A frame of a moving car can take a second on a busy CI machine: wait longer than the default 5 s.
  await expect.poll(() => frames(page), { timeout: 30000 }).toBeGreaterThan(from + n);
}

/** Press and hold an on-screen button with its own finger. */
export async function press(page, name, pointerId) {
  await page
    .getByRole("button", { name })
    .dispatchEvent("pointerdown", { pointerId, pointerType: "touch", isPrimary: pointerId === 1 });
}

/** The middle of a locator, or a point as it is. */
async function point(target) {
  if (typeof target.x === "number") return target;
  const box = await target.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * One finger: down on `from`, moved in steps, up on `to`. Events go where a finger would send them.
 * The game never relies on pointer capture, so these synthetic touches behave like real ones.
 */
export async function drag(page, from, to) {
  // The grid is the manual builder's (spec 34-04).
  if (await onScreen(page, "builder-menu")) await toManual(page);
  const a = await point(from);
  const b = await point(to);
  // A finger, like a tap, waits for a screen to settle.
  await page.waitForFunction(() => !window.__game || !window.__game.guarded());
  await page.evaluate(
    ([ax, ay, bx, by]) => {
      const target = document.elementFromPoint(ax, ay) ?? document.body;
      const fire = (type, x, y) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
            pointerId: 7,
            pointerType: "touch",
            isPrimary: true,
          }),
        );
      fire("pointerdown", ax, ay);
      const steps = ax === bx && ay === by ? 0 : 6;
      for (let i = 1; i <= steps; i++)
        fire("pointermove", ax + ((bx - ax) * i) / steps, ay + ((by - ay) * i) / steps);
      fire("pointerup", bx, by);
    },
    [a.x, a.y, b.x, b.y],
  );
}

/** A tap: down and up in the same place. */
export const touch = (page, target) => drag(page, target, target);

/** In the Save card, set the four boxes to a name made from the lists (spec 10-04). */
export async function pickName(page, name) {
  const parts = readTrackName(name);
  expect(parts, `${name} is a name from the lists`).not.toBeNull();
  await page.selectOption("#name-prefix1", parts.prefixes[0]);
  await page.selectOption("#name-prefix2", parts.prefixes[1] ?? "");
  await page.selectOption("#name-noun", parts.noun);
  await page.selectOption("#name-postfix", parts.postfix ?? "");
}

/** In the builder, open the Save card and give it a name; the card stays open. */
export async function openSave(page, name) {
  await toBuilderMenu(page);
  await tap(page, "Save");
  await expect(page.locator("#save-dialog")).toBeVisible();
  if (name) await pickName(page, name);
}

/** Tap the Save card's main button (Save or Replace). */
export const confirmSave = (page) => page.locator("#save-confirm").dispatchEvent("pointerdown");

/** In the builder, save under a name and wait for the card to go. */
export async function saveAs(page, name) {
  await openSave(page, name);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  await toManual(page);
}

/** A list name for the i-th of many saved tracks, such as "Sticky Bowl": every one differs. */
export const bowl = (i) => `${BREAKFAST_NAMES.prefixes[i]} Bowl`;

const current = (page) => page.evaluate(() => window.__game.screen());
export const unguarded = (page) => page.waitForFunction(() => !window.__game.guarded());

/** Answer the renamed-tracks notice that an old saved name brings, and go on to the Race screen. */
export async function pastNotice(page) {
  await tapId(page, "#renamed-ok");
  await toRace(page);
}

/** From the main menu, open the Race screen by its tile; anywhere else, do nothing. */
export async function toRace(page) {
  if ((await current(page)) !== "home") return;
  await unguarded(page);
  await tapId(page, "#home-race");
  await expect.poll(() => current(page)).toBe("menu");
  await unguarded(page);
}

/** From the Race screen, go back to the main menu; anywhere else, do nothing. */
export async function toHome(page) {
  if ((await current(page)) !== "menu") return;
  await unguarded(page);
  await tapId(page, "#race-back");
  await expect.poll(() => current(page)).toBe("home");
  await unguarded(page);
}

/** Leave the builder for the main menu, by way of its menu; it may ask about unsaved changes. */
export async function leaveBuilder(page) {
  await toBuilderMenu(page);
  await tapId(page, "#build-menu");
}

/**
 * From a builder screen, Generate on its own screen (spec 34-08), answering yes when it asks, and
 * come back to the manual builder.
 */
export async function generateHere(page, { replace = false } = {}) {
  await toBuilderMenu(page);
  await tapId(page, "#menu-generate");
  await tapId(page, "#generate-go");
  if (replace) await tapId(page, "#confirm-ok");
  await tapId(page, "#generate-back");
  await toManual(page);
}

/** On the manual builder, bring a piece into the palette from behind "..." (spec 34-05). */
export async function inPalette(page, type) {
  if (await page.locator(`#palette [data-piece="${type}"]`).isVisible()) return;
  await tapId(page, "#build-pieces");
  await tapId(page, `#pieces [data-pick="${type}"]`);
  await unguarded(page);
}

/** The message line of the builder screen that is up: the grid's or the menu's. */
export const builderLine = (page) =>
  page.locator("#problems, #menu-problems").filter({ visible: true });

/** Road or Table is chosen on the builder menu (spec 34-04). */
export async function pickTable(page, table) {
  await toBuilderMenu(page);
  await tapId(page, `[data-table="${table}"]`);
}

/**
 * On the Checkpoints screen, tap the seam of a place, or so far beside it, in tiles.
 * @param {import("@playwright/test").Page} page @param {any} track the track on the grid
 */
export async function tapSeam(page, track, place, beside = { x: 0, y: 0 }) {
  const mark = gateMarks(track, "laps").find((m) => m.place === place);
  if (!mark) throw new Error(`no seam at ${place}`);
  await page.waitForFunction(() => !window.__game.guarded());
  await page.evaluate(
    ([x, y]) => {
      const grid = document.getElementById("grid");
      const box = grid?.querySelector('[data-x="0"][data-y="0"]')?.getBoundingClientRect();
      if (!grid || !box) throw new Error("no grid");
      const at = { clientX: box.left + x * box.width, clientY: box.top + y * box.height };
      const touch = { bubbles: true, pointerType: "touch", isPrimary: true, ...at };
      grid.dispatchEvent(new PointerEvent("pointerdown", touch));
      grid.dispatchEvent(new PointerEvent("pointerup", touch));
    },
    [mark.line.x + beside.x, mark.line.y + beside.y],
  );
}
