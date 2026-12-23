// The Find a track screen's rules (spec 17-02).
import assert from "node:assert/strict";
import test from "node:test";
import { addRows, authorWords, cardTitle, suggestAuthors } from "../../src/game/find.js";

const row = (over = {}) => ({
  code: "T1abc",
  mode: "laps",
  laps: 3,
  author: "Zany Taco",
  builtIn: false,
  tries: 4,
  mine: false,
  ...over,
});

test("author suggestions match the start of either word, ignoring case", () => {
  const names = ["Zany Taco", "Goofy Yeti", "Tiny Yeti"];
  assert.deepEqual(suggestAuthors(names, "ta"), ["Zany Taco"]);
  assert.deepEqual(suggestAuthors(names, "YE"), ["Goofy Yeti", "Tiny Yeti"]);
  assert.deepEqual(suggestAuthors(names, "goofy y"), ["Goofy Yeti"]);
  assert.deepEqual(suggestAuthors(names, "aco"), []);
  assert.deepEqual(suggestAuthors(names, "  "), []);
});

test("author words: the name, else the game for a built-in track, else a former racer", () => {
  assert.equal(authorWords(row()), "Zany Taco");
  assert.equal(authorWords(row({ author: null, builtIn: true })), "Tabletop Racers");
  assert.equal(authorWords(row({ author: null })), "former racer");
});

test("a row already showing is not added again; the same track with other laps is", () => {
  const rows = addRows([row()], [row({ tries: 9 }), row({ laps: 1 }), row({ code: "T1def" })]);
  assert.deepEqual(
    rows.map((r) => `${r.code} ${r.laps} ${r.tries}`),
    ["T1abc 3 4", "T1abc 1 4", "T1def 3 4"],
  );
});

test("the published name is the title, before the phone's own; a built-in keeps its name", () => {
  const row = { author: "Goofy Taco", builtIn: false, name: "Sticky Toast" };
  assert.equal(cardTitle(row, "Soggy Waffle"), "Sticky Toast");
  assert.equal(cardTitle({ ...row, name: "nonsense" }, "Soggy Waffle"), "Soggy Waffle");
  assert.equal(cardTitle({ ...row, name: "nonsense" }, ""), "Goofy Taco's track");
  assert.equal(cardTitle({ ...row, builtIn: true }, "Short loop"), "Short loop");
});
