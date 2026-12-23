// Spec 19-06: Account, Settings and the screens under them are full screens that fit a small phone.
import { expect, test } from "@playwright/test";
import { hold, open, ready, tap, tapId } from "./helpers.js";
import { SIZES, expectFits } from "./layout.js";

const PIN = "402913";

const API = "http://127.0.0.1:4174";
const SMALL = { width: SIZES[0][0], height: SIZES[0][1] };

/** The game talking to the test server, with every call that reaches it. */
async function openWithServer(page) {
  const calls = [];
  page.on("request", (r) => {
    if (r.url().startsWith(API))
      calls.push({ method: r.method(), path: r.url().slice(API.length) });
  });
  await hold(page, "landscape");
  await page.goto(`/?test&api=${API}`);
  await ready(page);
  return calls;
}
const account = (page) => page.evaluate(() => window.__game.account());
const full = async (page, id) => {
  const box = await page.locator(id).boundingBox();
  const { width, height } = page.viewportSize();
  expect([box.width, box.height], id).toEqual([width, height]);
};

test("Sync switch: from On to Off keeps the account and deletes nothing", async ({ page }) => {
  const calls = await openWithServer(page);
  await tap(page, "Account");
  await tapId(page, "#open-create");
  await page.locator("#create-pin").fill(PIN);
  await page.locator("#create-again").fill(PIN);
  await tapId(page, "#create-go");
  const on = page.getByRole("button", { name: "On", exact: true });
  await expect(on).toHaveAttribute("aria-pressed", "true");
  await tapId(page, '[data-sync="pause"]');
  await expect(page.getByRole("button", { name: "Off", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  expect((await account(page)).choice).toBe("pause");
  expect((await account(page)).token).toBeTruthy();
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([]);
});

test("Account fits: at 568 by 320 a member sees every button without scrolling", async ({
  page,
}) => {
  await openWithServer(page);
  await page.setViewportSize(SMALL);
  await tap(page, "Account");
  await tapId(page, "#open-create");
  await page.locator("#create-pin").fill(PIN);
  await page.locator("#create-again").fill(PIN);
  await tapId(page, "#create-go");
  await expect(page.locator("#log-out")).toBeVisible();
  await full(page, "#account");
  for (const name of ["Log out", "Delete my times", "Opt out"]) {
    await expect(page.getByRole("button", { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  const scrolls = await page
    .locator("#account .full-body")
    .evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(scrolls).toBe(false);
  await expectFits(page, "#account");
});

test("Preview: at 568 by 320 Settings shows the four driving buttons at their real size", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize(SMALL);
  await tap(page, "Settings");
  await full(page, "#settings");
  for (const look of ["left", "right", "brake", "gas"]) {
    await expect(page.locator(`#settings [data-look="${look}"]`)).toBeInViewport({ ratio: 1 });
  }
});

test("Log in and Create account are screens of their own, with the note kept beside the PIN", async ({
  page,
}) => {
  await open(page);
  await page.setViewportSize(SMALL);
  await tap(page, "Account");
  await tapId(page, "#open-create");
  await full(page, "#create");
  await expect(page.locator("#account")).toBeHidden();
  await expect(page.locator("#create")).toContainText(
    "Times set on this phone will be sent to this account.",
  );
  await expect(page.locator("#create-go")).toBeInViewport({ ratio: 1 });
  await tapId(page, "#create-back");
  await tapId(page, "#open-login");
  await full(page, "#login");
  await expect(page.locator("#login-go")).toBeInViewport({ ratio: 1 });
});
