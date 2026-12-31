// Tracks saved with the old spills and objects (spec 30-08), in the real game.
import { expect, test } from "@playwright/test";
import { boxOf, writeCode } from "../src/game/code.js";
import { makeLink } from "../src/game/link.js";
import { TRACKS } from "../tests/old-tracks.js";
import {
  confirmSave,
  hold,
  openSave,
  ready,
  tap,
  tapId,
  toHome,
  toRace,
  builderLine,
  leaveBuilder,
  openBuilderMenu,
  pickCard,
  toManual,
} from "./helpers.js";

const LOOP = TRACKS[1].track;
const CODE = String(writeCode(LOOP, "laps"));
const NAME = "Sticky Toast";
const at = boxOf(LOOP);
/** Honey and a boost pad on the first two pieces, as an older game saved them. */
const OLD = {
  version: 5,
  name: NAME,
  mode: "laps",
  code: CODE,
  cols: LOOP.cols,
  rows: LOOP.rows,
  x: at.x,
  y: at.y,
  layers: "S1BI",
};

const guarded = (page) => page.waitForFunction(() => !window.__game.guarded());
const stored = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tabletop-racers:track:old")));

async function open(page, hash = "") {
  await page.addInitScript((entry) => {
    if (!localStorage.getItem("tabletop-racers:track:old")) {
      localStorage.setItem("tabletop-racers:track:old", entry);
    }
  }, JSON.stringify(OLD));
  const problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  await hold(page, "landscape");
  await page.goto(`/?test${hash}`);
  await ready(page);
  return problems;
}

async function mine(page) {
  await toRace(page);
  await guarded(page);
  await tapId(page, "#change-track");
  await tapId(page, '#picker [data-tab="mine"]');
  return page.locator("#picker-cards button").filter({ hasText: NAME });
}

test("an old saved track is marked and cannot be raced", async ({ page }) => {
  const problems = await open(page);
  const card = await mine(page);
  await expect(card).toContainText("Old items: open in the builder");
  await expect(card).toBeDisabled();
  await expect(page.getByText("could not be read")).toHaveCount(0);
  expect(problems).toEqual([]);
});

test("it is opened in the builder without the old items, and saved it races", async ({ page }) => {
  await open(page);
  await toHome(page);
  await openBuilderMenu(page);
  await tap(page, "Open");
  await pickCard(page, NAME);
  await expect(builderLine(page)).toHaveText("The old spills and objects were removed");
  await toManual(page);
  await expect(page.locator('#grid [data-item="boost"]')).toHaveCount(1);
  await openSave(page);
  await confirmSave(page);
  await expect(page.locator("#save-dialog")).toBeHidden();
  expect((await stored(page)).layers).toBe("S1AI");
  await guarded(page);
  await leaveBuilder(page);
  await toHome(page);
  const card = await mine(page);
  await expect(card).toBeEnabled();
  await expect(card).not.toContainText("Old items");
});

test("a link with a cup says it cannot be raced, and adds nothing", async ({ page }) => {
  const link = makeLink("", CODE, "S1G");
  await open(page, link.slice(link.indexOf("#")));
  await expect(page.locator("#confirm-text")).toHaveText(
    "This track uses old items and cannot be raced",
  );
  const count = await page.evaluate(
    () => Object.keys(localStorage).filter((k) => k.startsWith("tabletop-racers:track:")).length,
  );
  expect(count).toBe(1);
});
