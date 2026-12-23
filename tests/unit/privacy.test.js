// The privacy page (spec 09-01, owner answers #19, #35, #36, #38 and #39): what it must say, and
// that it never names the owner. The wording is the owner's to review in the pull request.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const html = readFileSync(new URL("../../public/privacy.html", import.meta.url), "utf8");
// The page as written, its lines joined: every phrase checked sits inside one element, so no
// tags need stripping.
const text = html.replace(/\s+/g, " ");

test("the page says what is sent, where, for how long and how to delete it", () => {
  const says = [
    /nothing is sent until you log in or create an account/i,
    /random ID/i,
    /racer name/i,
    /6-digit PIN/i,
    /slow hash/i,
    /fingerprint of the track/i,
    /Your tries/,
    /on a track, built-in or your own/,
    /rules version/i,
    /random ID for that send/i,
    /never your saved tracks/i,
    /no analytics/i,
    /the time, your IP address, your ID/i,
    /statistics and to make the game more secure/i,
    /Opt out does not remove your lines/i,
    /roll over/i,
    /Delete my times/,
    /Opt out/,
    /7 days/,
    /12 months/,
    /30 days at most/,
    /cannot be recovered/i,
    /public leaderboards/i,
    /checked automatically/i,
    /go through every tile of the track in order and be as long as its time/i,
    /kept off the board/i,
    /for 30 days to see whether the check was fair/i,
    /does not keep the ghost of a run that fails/i,
    /delete all the times of one player/i,
    /Sync off stops sending but keeps your entries on the boards until you use Delete my times or Opt out/,
    /share one yourself: the link goes through the app you pick, never through the server/,
    /same fingerprint for everyone who races it/,
  ];
  for (const re of says) assert.match(text, re);
});

test("the page names the developer and the game's email, the place and the laws, and Cloudflare", () => {
  assert.match(text, /The developer of the game/);
  assert.match(text, /Email:/);
  assert.match(text, /Ontario, Canada/);
  assert.match(text, /PIPEDA/);
  assert.match(text, /GDPR/);
  assert.match(text, /Quebec \(Law 25\)/);
  assert.match(text, /Cloudflare, a company in the United States/);
  assert.match(text, /your PIN in transit/);
});

test("the page says the game is not aimed at children under 13, has no age check, and how a parent deletes", () => {
  assert.match(text, /not aimed at children under 13/);
  assert.match(text, /no age check/);
  assert.match(text, /A parent can delete a child's data/);
});

test("the page never names the owner, except in the game's contact address (owner answer #36 keeps the domain)", () => {
  const page = html.replace(/<span id="contact-address">[^<]*<\/span>/, "");
  for (const name of ["Berthelette", "Marc", "marcberthelette", "@gmail"]) {
    assert.ok(!page.toLowerCase().includes(name.toLowerCase()), name);
  }
});

test("the contact is the game's own address, on the owner's domain", () => {
  const address = /<span id="contact-address">([^<]*)<\/span>/.exec(html)?.[1] ?? "";
  assert.equal(address, "contact@marcberthelette.com");
});

test("consent is logging in or creating an account, and the page says whose the times set before it are (spec 07-07, owner answers #68 and #71)", () => {
  assert.match(text, /Logging in or creating an account is your consent/);
  assert.match(
    text,
    /Times set on this phone before an account are sent under the account that logs in or is created here next/,
  );
  assert.match(text, /Opt out deletes the server's copy but not the phone's/);
  assert.match(text, /sent again under the next account that logs in here/);
  // Nothing says Sync is turned on to give consent any more, and Settings no longer holds the account.
  assert.ok(!/turn(ing)? Sync on/i.test(text));
  assert.ok(!/Settings, Racer name/.test(text));
});

test("a lobby's racer name goes to the players in the same lobby and is not kept (spec 14-03)", () => {
  assert.match(
    text,
    /In a multiplayer lobby your racer name goes to the players in the same lobby/,
  );
  assert.match(text, /and is not kept/);
  assert.match(text, /only in its memory/);
});

test("a live position goes to the players in the same lobby and is not kept (spec 14-04)", () => {
  assert.match(text, /your live position and your finish time go to the players in the same lobby/);
  assert.match(text, /same way, and are not kept/);
});

test("the page says your car's look goes to the players in your lobby", () => {
  assert.match(text, /your car's look[^.]*go(es)? to the players in (the same|your) lobby/i);
});

test("showing a track on the Race screen is said: its fingerprint and laps, without the ID; opening the game sends nothing", () => {
  const text = html.replace(/\s+/g, " ");
  assert.match(
    text,
    /when a track is shown on the Race screen: its fingerprint and the number of laps, without your ID/,
  );
  assert.match(text, /sent even with Ghost off/);
  assert.doesNotMatch(text, /on opening the game too/);
});
