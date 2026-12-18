import assert from "node:assert/strict";
import test from "node:test";
import {
  BREAKFAST_NAMES,
  MAX_NAME_LENGTH,
  freeName,
  joinName,
  randomTrackName,
  readTrackName,
} from "../../src/game/track-names.js";
import { TRACKS } from "../../src/game/tracks.js";
import { mulberry32 } from "../../src/game/rng.js";

const { prefixes, nouns, postfixes } = BREAKFAST_NAMES;

test("the lists are sound: no empty list, single words of 1 to 7 letters, no word twice", () => {
  const all = [...prefixes, ...nouns, ...postfixes];
  for (const list of [prefixes, nouns, postfixes]) assert.ok(list.length >= 20);
  for (const word of all) assert.match(word, /^[A-Z][a-z]{0,6}$/, word);
  assert.equal(new Set(all).size, all.length, "a word sits in two lists or twice in one");
});

test("the longest name is 31 characters and no built-in track name can be made", () => {
  const longest = (list) => Math.max(...list.map((w) => w.length));
  assert.equal(
    longest(prefixes) * 2 + longest(nouns) + longest(postfixes) + 3 <= MAX_NAME_LENGTH,
    true,
  );
  assert.equal(MAX_NAME_LENGTH, 31);
  for (const t of TRACKS) assert.equal(readTrackName(t.name), null, t.name);
});

test("a name is one or two prefixes, a noun and no or one postfix", () => {
  const [p1, p2] = prefixes;
  const [n] = nouns;
  const [post] = postfixes;
  assert.deepEqual(readTrackName(`${p1} ${n}`), { prefixes: [p1], noun: n, postfix: null });
  assert.deepEqual(readTrackName(`${p1} ${n} ${post}`), { prefixes: [p1], noun: n, postfix: post });
  assert.deepEqual(readTrackName(`${p2} ${p1} ${n} ${post}`), {
    prefixes: [p2, p1],
    noun: n,
    postfix: post,
  });
  assert.equal(
    joinName({ prefixes: [p2, p1], noun: n, postfix: post }),
    `${p2} ${p1} ${n} ${post}`,
  );
  assert.equal(joinName({ prefixes: [p1], noun: n, postfix: null }), `${p1} ${n}`);
});

test("names that are not made from the lists read as null and nothing throws", () => {
  const [p1] = prefixes;
  const [n] = nouns;
  const [post] = postfixes;
  for (const bad of [
    `${n} ${p1}`, // the noun first
    n, // no prefix
    `${p1} ${post}`, // no noun
    `${p1} ${n} ${post} ${post}`, // two postfixes
    `${p1} ${p1} ${p1} ${n}`, // three prefixes
    `${p1}  ${n}`, // two spaces
    `${p1.toLowerCase()} ${n}`, // other casing
    "My Track",
    "",
    "   ",
  ]) {
    assert.equal(readTrackName(bad), null, JSON.stringify(bad));
  }
  for (const odd of [null, undefined, 5, {}, [], "__proto__", "constructor"]) {
    assert.equal(readTrackName(/** @type {any} */ (odd)), null);
  }
  assert.notEqual(readTrackName(`  ${p1} ${n}  `), null, "outer spaces do not count");
});

test("a random name always reads, and repeats for a seed", () => {
  const a = mulberry32(11);
  const b = mulberry32(11);
  const lengths = new Set();
  for (let i = 0; i < 300; i++) {
    const name = randomTrackName(a);
    assert.equal(name, randomTrackName(b));
    assert.notEqual(readTrackName(name), null, name);
    assert.ok(name.length <= MAX_NAME_LENGTH);
    lengths.add(name.split(" ").length);
  }
  assert.deepEqual([...lengths].sort(), [2, 3, 4], "names of 2, 3 and 4 words all come up");
});

test("a free name is not taken, however many are", () => {
  const random = mulberry32(3);
  const taken = [];
  for (let i = 0; i < 58; i++) taken.push(freeName(random, taken).toLowerCase());
  assert.equal(new Set(taken).size, 58);
});

test("when every draw is taken the first free name in list order is used", () => {
  const first = `${prefixes[0]} ${nouns[0]}`;
  const second = `${prefixes[0]} ${nouns[1]}`;
  const stuck = () => 0; // the same draw every time
  const drawn = randomTrackName(stuck);
  assert.equal(freeName(stuck, [drawn.toLowerCase()]), first === drawn ? second : first);
  assert.equal(
    freeName(stuck, [drawn.toLowerCase(), first.toLowerCase()]),
    second === drawn ? `${prefixes[0]} ${nouns[2]}` : second,
  );
});

test("the lists give more than 50 times the 50-track limit in free names", () => {
  assert.ok(prefixes.length * nouns.length > 50 * 50);
});
