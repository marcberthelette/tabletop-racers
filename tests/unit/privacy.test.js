// The privacy page (spec 09-01, owner answers #19, #35, #36, #38 and #39): what it must say, and
// that it never names the owner. The wording is the owner's to review in the pull request.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const html = readFileSync(new URL("../../public/privacy.html", import.meta.url), "utf8");
/** The page's words: tags and the style sheet removed, repeated until nothing more goes. */
function wordsOf(/** @type {string} */ page) {
  let now = page;
  for (let before = ""; before !== now;) {
    before = now;
    now = now.replace(/<style[\s\S]*?<\/style>/g, "").replace(/<[^>]*>/g, " ");
  }
  return now.replace(/\s+/g, " ");
}
const text = wordsOf(html);

test("the page says what is sent, where, for how long and how to delete it", () => {
  const says = [
    /nothing is sent until you turn Sync on/i,
    /random ID/i,
    /racer name/i,
    /6-digit PIN/i,
    /slow hash/i,
    /fingerprint of the track/i,
    /never your saved tracks/i,
    /no analytics/i,
    /No IP address is written to disk/i,
    /deleted after 30 days/i,
    /Delete my times/,
    /Opt out/,
    /7 days/,
    /12 months/,
    /30 days at most/,
    /cannot be recovered/i,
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

test("the page never names the owner", () => {
  for (const name of ["Berthelette", "Marc", "marcberthelette", "@gmail"]) {
    assert.ok(!html.toLowerCase().includes(name.toLowerCase()), name);
  }
});

test("the contact is the game's own address, or says plainly that it is not set up yet", () => {
  const address = /<span id="contact-address">([^<]*)<\/span>/.exec(html)?.[1] ?? "";
  assert.ok(
    /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(address) || /not set up yet/.test(address),
    address,
  );
});
