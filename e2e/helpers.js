// What the browser tests share: holding the phone, opening the game and starting a race.
import { expect } from "@playwright/test";
import { emptyTrack } from "../src/game/builder.js";
import { writeCode } from "../src/game/code.js";
import { generateLap } from "../src/game/generate.js";
import { BREAKFAST_NAMES, readTrackName } from "../src/game/track-names.js";
import { A_TO_B, SHORT_LOOP, TRACKS } from "../src/game/tracks.js";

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
    const track = generateLap(seed, emptyTrack());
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

/** Tap an on-screen button: the game reacts on pointerdown. */
export async function tap(page, name) {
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
 * From the menu, make an account with Sync on: Account, New, the PIN twice, Create; then Back to the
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

/** From the main menu, open the builder: it has the last track opened or saved there (spec 19-04). */
export async function openBuilder(page) {
  await unguarded(page);
  await tap(page, "Track Builder");
  await expect.poll(() => current(page)).toBe("builder");
}

/** In the builder, open a built-in or saved track by its name with Open. */
export async function openInBuilder(page, name) {
  await tap(page, "Open");
  await expect(page.locator("#picker")).toBeVisible();
  await pickCard(page, name);
  await unguarded(page);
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
  await openBuilder(page);
  await tap(page, "More");
  await tap(page, "New track");
  await unguarded(page);
}

/** Set a slider by its value, as a finger or a key would: the input event carries it. */
export const slide = (page, id, value) =>
  page.evaluate(
    ([id, value]) => {
      const el = /** @type {HTMLInputElement} */ (document.getElementById(id));
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    [id, value],
  );

/** The names of Button size, smallest first; its slider's value is the position in this list. */
export const SIZE_NAMES = ["Small", "Normal", "Large", "Extra large"];

/** Set a Settings slider and let go, as a finger or a key would: the input event, then change. */
export const release = async (page, id, value) => {
  // A player moves a handle once a screen has settled; the game ignores touches for a moment after.
  await page.waitForFunction(() => !window.__game || !window.__game.guarded());
  await page.evaluate(
    ([id, value]) => {
      const el = /** @type {HTMLInputElement} */ (document.getElementById(id));
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [id, value],
  );
};

/** In Settings, set Button size by its name. */
export const sizeTo = (page, name) => release(page, "slide-size", SIZE_NAMES.indexOf(name));

/** Next tile's 13 stops, left to right: dim 60% to 10%, Off, tint 10% to 60%. Off is in the middle. */
export const TINT_OFF = 6;

/** In Settings, set Next tile by its percent (-60 dims, 60 tints; its slider counts the steps). */
export const tintTo = (page, percent) => release(page, "slide-tint", TINT_OFF + percent / 10);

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
}

/** A list name for the i-th of many saved tracks, such as "Sticky Bowl": every one differs. */
export const bowl = (i) => `${BREAKFAST_NAMES.prefixes[i]} Bowl`;

const current = (page) => page.evaluate(() => window.__game.screen());
const unguarded = (page) => page.waitForFunction(() => !window.__game.guarded());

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
