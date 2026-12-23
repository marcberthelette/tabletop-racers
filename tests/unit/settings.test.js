import assert from "node:assert/strict";
import test from "node:test";
import {
  CONTROL_MODES,
  NAME_SIZES,
  NEXT_TILE_STEPS,
  SIZES,
  createSettings,
} from "../../src/storage.js";

const KEY = "tabletop-racers:settings";
const LOOK = { primary: "red", secondary: "white", pattern: "single" };
const DEFAULTS = {
  size: "normal",
  controls: "auto",
  nextTile: 0,
  ghost: true,
  look: LOOK,
  names: "big",
  opponents: 0,
  level: "medium",
  start: "front",
  collision: false,
  hits: "normal",
  skid: "none",
};

/** A stand-in for the browser's localStorage. */
const memory = (/** @type {Record<string, string>} */ start = {}) => {
  const items = new Map(Object.entries(start));
  return {
    items,
    getItem: (/** @type {string} */ key) => items.get(key) ?? null,
    setItem: (/** @type {string} */ key, /** @type {string} */ value) => void items.set(key, value),
  };
};
const broken = {
  getItem: () => {
    throw new Error("storage is off");
  },
  setItem: () => {
    throw new Error("storage is off");
  },
};

test("the four sizes and three control choices, Normal and Auto first by default", () => {
  assert.deepEqual(SIZES, ["small", "normal", "large", "xlarge"]);
  assert.deepEqual(CONTROL_MODES, ["auto", "always", "never"]);
  assert.deepEqual(NEXT_TILE_STEPS, [-30, 0, 30], "Dim, Off and Tint, each at 30%");
  assert.deepEqual(createSettings(() => memory()).get(), DEFAULTS);
});

test("a choice is kept: one entry under tabletop-racers:settings with a format version", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  settings.set({ controls: "never" });
  assert.deepEqual(settings.get(), {
    size: "large",
    controls: "never",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
  assert.deepEqual([...store.items.keys()], [KEY]);
  assert.deepEqual(JSON.parse(store.items.get(KEY) ?? ""), {
    v: 1,
    size: "large",
    controls: "never",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
});

test("an unknown value falls back on its own and the other setting is kept", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, size: "huge", controls: "always" }) });
  assert.deepEqual(createSettings(() => store).get(), {
    size: "normal",
    controls: "always",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
  const edited = memory({ [KEY]: JSON.stringify({ v: 1, size: "small", controls: 7 }) });
  assert.deepEqual(createSettings(() => edited).get(), {
    size: "small",
    controls: "auto",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
});

test("a Next tile strength saved by the old slider reads as Dim or Tint (spec 19-06)", () => {
  for (const [kept, read] of [
    [-60, -30],
    [-10, -30],
    [10, 30],
    [35, 30],
    [60, 30],
    [0, 0],
    ["40", 0],
  ]) {
    const store = memory({ [KEY]: JSON.stringify({ v: 1, nextTile: kept }) });
    assert.equal(createSettings(() => store).get().nextTile, read, String(kept));
  }
});

test("garbage, a wrong shape or no entry gives the defaults", () => {
  for (const text of ["not json", "null", "[]", "42", '"large"', "{}"]) {
    const store = memory({ [KEY]: text });
    assert.deepEqual(createSettings(() => store).get(), DEFAULTS, text);
  }
});

test("storage that throws gives the defaults and no error, on reading and on saving", () => {
  const settings = createSettings(() => broken);
  assert.deepEqual(settings.get(), DEFAULTS);
  assert.doesNotThrow(() => settings.set({ size: "large" }));
  const none = createSettings(() => {
    throw new Error("no storage at all");
  });
  assert.deepEqual(none.get(), DEFAULTS);
  assert.doesNotThrow(() => none.set({ controls: "never" }));
});

test("a change reads what is saved first, so another tab's other setting is not undone", () => {
  const store = memory();
  const first = createSettings(() => store);
  const second = createSettings(() => store);
  first.set({ size: "large" });
  second.set({ controls: "always" });
  assert.deepEqual(createSettings(() => store).get(), {
    size: "large",
    controls: "always",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
});

test("choosing the value already saved writes nothing", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  let writes = 0;
  const counting = { ...store, getItem: store.getItem, setItem: () => void (writes += 1) };
  createSettings(() => counting).set({ size: "large" });
  assert.equal(writes, 0);
});

test("Next tile: Off by default, Dim and Tint kept, text reads Off, the rest kept", () => {
  const store = memory();
  const settings = createSettings(() => store);
  for (const step of [-30, 30, 0, -30]) {
    settings.set({ nextTile: step });
    assert.equal(createSettings(() => store).get().nextTile, step, String(step));
  }
  settings.set({ nextTile: 30 });
  assert.deepEqual(JSON.parse(store.items.get(KEY) ?? ""), {
    v: 1,
    size: "normal",
    controls: "auto",
    nextTile: 30,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
  // "-40" (and one with a true minus) is text, never converted.
  for (const bad of ["40", "-40", "\u221240", null, undefined]) {
    const edited = memory({
      [KEY]: JSON.stringify({ v: 1, size: "large", controls: "never", nextTile: bad }),
    });
    assert.deepEqual(
      createSettings(() => edited).get(),
      {
        size: "large",
        controls: "never",
        nextTile: 0,
        ghost: true,
        look: LOOK,
        names: "big",
        opponents: 0,
        level: "medium",
        start: "front",
        collision: false,
        hits: "normal",
        skid: "none",
      },
      String(bad),
    );
  }
  const old = memory({ [KEY]: JSON.stringify({ v: 1, size: "small", controls: "always" }) });
  assert.deepEqual(createSettings(() => old).get(), {
    size: "small",
    controls: "always",
    nextTile: 0,
    ghost: true,
    look: LOOK,
    names: "big",
    opponents: 0,
    level: "medium",
    start: "front",
    collision: false,
    hits: "normal",
    skid: "none",
  });
});

test("changing only the tint is saved", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  let writes = 0;
  const counting = { ...store, getItem: store.getItem, setItem: () => void (writes += 1) };
  createSettings(() => counting).set({ nextTile: 20 });
  assert.equal(writes, 1);
});

test("Ghost: on by default; off is kept with a format version, and any other value reads On", () => {
  const store = memory();
  const settings = createSettings(() => store);
  assert.equal(settings.get().ghost, true);
  settings.set({ ghost: false });
  assert.equal(createSettings(() => store).get().ghost, false);
  assert.equal(JSON.parse(store.items.get(KEY) ?? "").ghost, false);
  settings.set({ size: "large" });
  assert.equal(createSettings(() => store).get().ghost, false, "another setting keeps it");
  settings.set({ ghost: true });
  assert.equal(createSettings(() => store).get().ghost, true);
  // An older entry has no ghost field: no migration, it reads On.
  const old = memory({
    [KEY]: JSON.stringify({ v: 1, size: "small", controls: "always", nextTile: 20 }),
  });
  assert.equal(createSettings(() => old).get().ghost, true);
  for (const bad of ["false", 0, null, "off", [], {}]) {
    const edited = memory({ [KEY]: JSON.stringify({ v: 1, ghost: bad }) });
    assert.equal(createSettings(() => edited).get().ghost, true, String(bad));
  }
  let writes = 0;
  const counting = { ...store, getItem: store.getItem, setItem: () => void (writes += 1) };
  createSettings(() => counting).set({ ghost: true });
  assert.equal(writes, 0, "the value already saved writes nothing");
});

test("the look: red, white, single until chosen", () => {
  assert.deepEqual(createSettings(() => memory()).get().look, LOOK);
  assert.deepEqual(createSettings(() => memory()).get(), DEFAULTS);
});

test("a look is kept as words in the settings entry, with no format change", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ look: { primary: "violet", secondary: "yellow", pattern: "cross" } });
  const saved = JSON.parse(store.items.get(KEY) ?? "null");
  assert.equal(saved.v, 1);
  assert.deepEqual(saved.look, { primary: "violet", secondary: "yellow", pattern: "cross" });
  assert.deepEqual(createSettings(() => store).get().look, {
    primary: "violet",
    secondary: "yellow",
    pattern: "cross",
  });
});

test("a look-only change is written, and another setting is kept with it", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  settings.set({ look: { primary: "blue", secondary: "white", pattern: "single" } });
  const again = createSettings(() => store).get();
  assert.equal(again.size, "large");
  assert.equal(again.look.primary, "blue");
  // Setting the same look again writes nothing new.
  const text = store.items.get(KEY);
  settings.set({ look: { ...again.look } });
  assert.equal(store.items.get(KEY), text);
});

test("an entry saved before looks existed reads the default look", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, size: "large", controls: "never" }) });
  const now = createSettings(() => store).get();
  assert.deepEqual(now.look, LOOK);
  assert.equal(now.size, "large");
});

test("a bad part of a stored look falls back alone; only known words match", () => {
  const read = (/** @type {unknown} */ look) =>
    createSettings(() => memory({ [KEY]: JSON.stringify({ v: 1, look }) })).get().look;
  assert.deepEqual(read({ primary: "green", secondary: "pink", pattern: "double" }), {
    primary: "green",
    secondary: "white",
    pattern: "double",
  });
  assert.deepEqual(read({ primary: "blue" }), { ...LOOK, primary: "blue" });
  assert.deepEqual(read("red"), LOOK);
  assert.deepEqual(read(null), LOOK);
  assert.deepEqual(read(["violet"]), LOOK);
  assert.deepEqual(
    read({ primary: "__proto__", secondary: "constructor", pattern: "toString" }),
    LOOK,
  );
  const raw = memory({ [KEY]: '{"v":1,"look":{"__proto__":{"primary":"green"}}}' });
  assert.deepEqual(createSettings(() => raw).get().look, LOOK);
});

test("storage that fails still gives a look, and a choice made then is not an error", () => {
  const settings = createSettings(() => broken);
  assert.deepEqual(settings.get().look, LOOK);
  assert.doesNotThrow(() => settings.set({ look: { ...LOOK, primary: "green" } }));
});

test("other racers' names: Small, Big or Off, Big by default and for anything unknown", () => {
  assert.deepEqual(NAME_SIZES, ["small", "big", "off"]);
  for (const names of NAME_SIZES) {
    const store = memory();
    createSettings(() => store).set({ names });
    assert.equal(createSettings(() => store).get().names, names);
  }
  const huge = memory({ [KEY]: JSON.stringify({ v: 1, names: "huge" }) });
  assert.equal(createSettings(() => huge).get().names, "big");
});

test("a change of the names alone is saved over an entry that is already there", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  settings.set({ names: "off" });
  assert.equal(JSON.parse(store.items.get(KEY) ?? "").names, "off");
});

test("opponents: each value falls back on its own, and a written one is read back", () => {
  const stored = memory({ [KEY]: JSON.stringify({ opponents: 2, level: "hard" }) });
  assert.equal(createSettings(() => stored).get().opponents, 2);
  assert.equal(createSettings(() => stored).get().level, "hard");
  const bad = memory({ [KEY]: JSON.stringify({ opponents: 9, level: "Impossible" }) });
  assert.equal(createSettings(() => bad).get().opponents, 0);
  assert.equal(createSettings(() => bad).get().level, "medium");
  const settings = createSettings(() => bad);
  settings.set({ opponents: 3 });
  settings.set({ level: "easy" });
  assert.equal(createSettings(() => bad).get().opponents, 3);
  assert.equal(createSettings(() => bad).get().level, "easy");
});

test("the start is Front, Back or Random; anything else reads as Front (spec 23-06)", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, start: "pole" }) });
  const settings = createSettings(() => store);
  assert.equal(settings.get().start, "front");
  settings.set({ start: "back" });
  assert.equal(createSettings(() => store).get().start, "back");
  settings.set({ start: "random" });
  assert.equal(JSON.parse(store.items.get(KEY) ?? "").start, "random");
});

test("collision is off unless it was turned on (spec 23-02)", () => {
  for (const collision of [undefined, "true", 1, false]) {
    const store = memory({ [KEY]: JSON.stringify({ v: 1, collision }) });
    assert.equal(createSettings(() => store).get().collision, false, String(collision));
  }
  const store = memory();
  createSettings(() => store).set({ collision: true });
  assert.equal(createSettings(() => store).get().collision, true);
});

test("hits are Light, Normal or Strong; anything else reads as Normal", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, hits: "huge" }) });
  const settings = createSettings(() => store);
  assert.equal(settings.get().hits, "normal");
  for (const hits of /** @type {const} */ (["light", "strong", "normal"])) {
    settings.set({ hits });
    assert.equal(createSettings(() => store).get().hits, hits);
  }
});

test("skid is None, Short or Long; anything else reads as None", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, skid: "forever" }) });
  const settings = createSettings(() => store);
  assert.equal(settings.get().skid, "none");
  for (const skid of /** @type {const} */ (["short", "long", "none"])) {
    settings.set({ skid });
    assert.equal(createSettings(() => store).get().skid, skid);
  }
});
