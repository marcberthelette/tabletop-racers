// Spec 09-05: the link to a track is the game's address, `#t=` and the track's code; reading one
// accepts exactly that and nothing else.
import assert from "node:assert/strict";
import test from "node:test";
import { emptyTrack } from "../../src/game/builder.js";
import { writeCode } from "../../src/game/code.js";
import { generateLap } from "../../src/game/generate.js";
import { makeLink, readLink } from "../../src/game/link.js";
import { A_TO_B, SHORT_LOOP } from "../../src/game/tracks.js";

const KITCHEN = generateLap(1, emptyTrack(), { road: "skinny" });
const CODE = String(writeCode(KITCHEN, "laps"));

test("a link is the page's address, #t= and the code, and reads back to the same track", () => {
  const link = makeLink("https://tabletop-racers.marcberthelette.com", CODE);
  assert.equal(link, `https://tabletop-racers.marcberthelette.com/#t=${CODE}`);
  const read = readLink(new URL(link).hash);
  assert.ok(read?.ok);
  assert.equal(read.code, CODE);
  assert.equal(read.mode, "laps");
  assert.equal(writeCode(read.track, read.mode), CODE, "the round trip keeps the code");
  assert.deepEqual(
    read.track.tiles.map((t) => [t.type, t.rotation]).sort(),
    KITCHEN.tiles.map((t) => [t.type, t.rotation]).sort(),
  );
});

test("a link from another address, such as a test page, uses that page's own", () => {
  assert.equal(makeLink("http://localhost:8080", CODE), `http://localhost:8080/#t=${CODE}`);
});

test("an address with no link in it is not a link at all", () => {
  for (const hash of ["", "#", "#top", "#x=1", "#tt=" + CODE, "#?t=" + CODE]) {
    assert.equal(readLink(hash), null, hash);
  }
});

test("a link to a built-in track and to an A to B track read like any other", () => {
  const short = readLink(`#t=${writeCode(SHORT_LOOP, "laps")}`);
  assert.ok(short?.ok);
  assert.equal(short.mode, "laps");
  const run = readLink(`#t=${writeCode(A_TO_B, "aToB")}`);
  assert.ok(run?.ok);
  assert.equal(run.mode, "aToB");
});

test("anything that is not exactly one valid code does not work", () => {
  const changed = CODE.slice(0, -1) + (CODE.endsWith("A") ? "B" : "A");
  const hostile = [
    "#t=not-a-code",
    "#t=",
    `#t=${changed}`,
    `#t=${CODE}&t=${CODE}`,
    `#t=${CODE}${CODE}`,
    `#t=${CODE}&x=1`,
    `#t=${CODE}/`,
    `#t=${CODE} `,
    `#t= ${CODE}`,
    `#t=${CODE.slice(0, -1)}`,
    `#t=${CODE}%00`,
    `#t=%54${CODE.slice(1)}`,
    "#t=<script>alert(1)</script>",
    '#t="><img src=x onerror=alert(1)>',
    `#t=${CODE}<b>`,
    `#t=${"A".repeat(5000)}`,
    `#t=${"%41".repeat(1000)}`,
    "#t=javascript:alert(1)",
  ];
  for (const hash of hostile) {
    const read = readLink(hash);
    assert.ok(read && !read.ok, `refused: ${hash.slice(0, 40)}`);
    assert.equal(read.reason, "bad", hash.slice(0, 40));
  }
});

test("a code of another version says the game must be newer", () => {
  const read = readLink(`#t=T5${CODE.slice(2)}`);
  assert.deepEqual(read, { ok: false, reason: "newer" });
  // Version 2 is this game's own (spec 22-01): a bad one is bad, not newer.
  assert.deepEqual(readLink(`#t=T2${CODE.slice(2)}`), { ok: false, reason: "bad" });
});

test("the fragment is cut before the reader sees more than 2 KB", () => {
  const read = readLink(`#t=T1${"A".repeat(2100)}`);
  assert.deepEqual(read, { ok: false, reason: "bad" });
});
