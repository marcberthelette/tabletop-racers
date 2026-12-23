// On the real address the page moves itself to https before anything reads storage (spec 02-06).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const root = new URL("../..", import.meta.url).pathname;
const html = readFileSync(`${root}index.html`, "utf8");
const DOMAIN = readFileSync(`${root}public/CNAME`, "utf8").trim();
// The first script in the page with no type: a classic script that runs before the module.
const first = /<script>([\s\S]*?)<\/script>/i.exec(html);

/** Run the switch against a pretend address; return where it sent the page, if anywhere. */
function open(url) {
  const { protocol, hostname, host, pathname, search, hash } = new URL(url);
  let moved = null;
  const location = {
    protocol,
    hostname,
    host,
    pathname,
    search,
    hash,
    replace: (to) => (moved = to),
  };
  new Function("location", first?.[1] ?? "")(location);
  return moved;
}

test("the switch is the first script in the page, before the game's module", () => {
  assert.ok(first, "no classic <script> in index.html");
  assert.ok(html.indexOf(first[0]) < html.indexOf('type="module"'));
  assert.ok(html.indexOf(first[0]) < html.indexOf("<link"));
});

test("http on the real address moves to the same path on https", () => {
  assert.equal(open(`http://${DOMAIN}/?test#x`), `https://${DOMAIN}/?test#x`);
});

test("https, localhost and other addresses are left alone", () => {
  assert.equal(open(`https://${DOMAIN}/`), null);
  assert.equal(open("http://localhost:8080/"), null);
  assert.equal(open("http://127.0.0.1:4173/?test"), null);
  assert.equal(open("http://marcberthelette.github.io/tabletop-racers/"), null);
});
