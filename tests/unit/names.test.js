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

test("two lists of 26 single words, one for each letter A to Z, with no word in both", () => {
  for (const list of [ADJECTIVES, NOUNS]) {
    assert.deepEqual(
      list.map((w) => w[0]),
      [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"],
    );
    for (const word of list) assert.match(word, /^[A-Z][a-z]+$/, word);
  }
  const nouns = new Set(NOUNS);
  assert.deepEqual(
    ADJECTIVES.filter((w) => nouns.has(w)),
    [],
  );
});

test("names from the lists: an adjective and a noun, in either order", () => {
  assert.deepEqual(readName("Goofy Taco"), {
    adjective: "Goofy",
    noun: "Taco",
    swapped: false,
  });
  assert.deepEqual(readName("Taco Goofy"), {
    adjective: "Goofy",
    noun: "Taco",
    swapped: true,
  });
});

test("anything else is not a racer name", () => {
  for (const name of [
    "",
    "Goofy",
    "Goofy Goofy",
    "Taco Taco",
    "crunchy toaster",
    "Goofy  Taco",
    " Goofy Taco",
    "Goofy Taco Pickle",
    "Goofy Idiot",
    "Rude Taco",
    "Goofy\tTaco",
    42,
    null,
  ]) {
    assert.equal(readName(/** @type {any} */ (name)), null, String(name));
  }
});

test("swap the order: Goofy Taco becomes Taco Goofy and back", () => {
  assert.equal(swapName("Goofy Taco"), "Taco Goofy");
  assert.equal(swapName("Taco Goofy"), "Goofy Taco");
});

test("one name in both orders: the same key, whatever the order", () => {
  assert.equal(racerKey("Goofy Taco"), racerKey("Taco Goofy"));
  assert.notEqual(racerKey("Goofy Taco"), racerKey("Goofy Pickle"));
});

test("a random name is a valid adjective-first name, the same for the same numbers", () => {
  const a = randomName(mulberry32(7));
  assert.equal(a, randomName(mulberry32(7)));
  assert.deepEqual(readName(a)?.swapped, false);
  const seen = new Set();
  const random = mulberry32(1);
  for (let i = 0; i < 200; i++) seen.add(randomName(random));
  assert.ok(seen.size > 150, "names spread over the lists");
  assert.equal(
    randomName(() => 0),
    `${ADJECTIVES[0]} ${NOUNS[0]}`,
  );
  assert.equal(
    randomName(() => 0.999999),
    `${ADJECTIVES.at(-1)} ${NOUNS.at(-1)}`,
  );
});
