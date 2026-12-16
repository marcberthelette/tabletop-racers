import assert from "node:assert/strict";
import test from "node:test";
import {
  ADJECTIVES,
  NOUNS,
  racerKey,
  randomName,
  readName,
  swapName,
} from "../../src/game/names.js";
import { mulberry32 } from "../../src/game/rng.js";

test("two lists of about 300 single words each, with no word in both", () => {
  for (const list of [ADJECTIVES, NOUNS]) {
    assert.ok(list.length >= 250, `${list.length} words`);
    assert.equal(new Set(list.map((w) => w.toLowerCase())).size, list.length, "no repeats");
    for (const word of list) assert.match(word, /^[A-Z][a-z]+$/, word);
  }
  const nouns = new Set(NOUNS);
  assert.deepEqual(
    ADJECTIVES.filter((w) => nouns.has(w)),
    [],
  );
});

test("names from the lists: an adjective and a noun, in either order", () => {
  assert.deepEqual(readName("Crunchy Toaster"), {
    adjective: "Crunchy",
    noun: "Toaster",
    swapped: false,
  });
  assert.deepEqual(readName("Toaster Crunchy"), {
    adjective: "Crunchy",
    noun: "Toaster",
    swapped: true,
  });
});

test("anything else is not a racer name", () => {
  for (const name of [
    "",
    "Crunchy",
    "Crunchy Crunchy",
    "Toaster Toaster",
    "crunchy toaster",
    "Crunchy  Toaster",
    " Crunchy Toaster",
    "Crunchy Toaster Teapot",
    "Crunchy Idiot",
    "Rude Toaster",
    "Crunchy\tToaster",
    42,
    null,
  ]) {
    assert.equal(readName(/** @type {any} */ (name)), null, String(name));
  }
});

test("swap the order: Crunchy Toaster becomes Toaster Crunchy and back", () => {
  assert.equal(swapName("Crunchy Toaster"), "Toaster Crunchy");
  assert.equal(swapName("Toaster Crunchy"), "Crunchy Toaster");
});

test("one name in both orders: the same key, whatever the order", () => {
  assert.equal(racerKey("Crunchy Toaster"), racerKey("Toaster Crunchy"));
  assert.notEqual(racerKey("Crunchy Toaster"), racerKey("Crunchy Teapot"));
});

test("a random name is a valid adjective-first name, the same for the same numbers", () => {
  const a = randomName(mulberry32(7));
  assert.equal(a, randomName(mulberry32(7)));
  assert.deepEqual(readName(a)?.swapped, false);
  const seen = new Set();
  const random = mulberry32(1);
  for (let i = 0; i < 200; i++) seen.add(randomName(random));
  assert.ok(seen.size > 190, "names spread over the lists");
  assert.equal(
    randomName(() => 0),
    `${ADJECTIVES[0]} ${NOUNS[0]}`,
  );
  assert.equal(
    randomName(() => 0.999999),
    `${ADJECTIVES.at(-1)} ${NOUNS.at(-1)}`,
  );
});
