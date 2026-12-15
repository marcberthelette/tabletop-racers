import assert from "node:assert/strict";
import test from "node:test";
import { CONTROL_MODES, NEXT_TILE_STEPS, SIZES, createSettings } from "../../src/storage.js";

const KEY = "tabletop-racers:settings";
const DEFAULTS = { size: "normal", controls: "auto", nextTile: 0 };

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
  assert.deepEqual(
    NEXT_TILE_STEPS,
    [-60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60],
    "13 stops: dim to the left of Off, tint to the right",
  );
  assert.deepEqual(createSettings(() => memory()).get(), DEFAULTS);
});

test("a choice is kept: one entry under tabletop-racers:settings with a format version", () => {
  const store = memory();
  const settings = createSettings(() => store);
  settings.set({ size: "large" });
  settings.set({ controls: "never" });
  assert.deepEqual(settings.get(), { size: "large", controls: "never", nextTile: 0 });
  assert.deepEqual([...store.items.keys()], [KEY]);
  assert.deepEqual(JSON.parse(store.items.get(KEY) ?? ""), {
    v: 1,
    size: "large",
    controls: "never",
    nextTile: 0,
  });
});

test("an unknown value falls back on its own and the other setting is kept", () => {
  const store = memory({ [KEY]: JSON.stringify({ v: 1, size: "huge", controls: "always" }) });
  assert.deepEqual(createSettings(() => store).get(), {
    size: "normal",
    controls: "always",
    nextTile: 0,
  });
  const edited = memory({ [KEY]: JSON.stringify({ v: 1, size: "small", controls: 7 }) });
  assert.deepEqual(createSettings(() => edited).get(), {
    size: "small",
    controls: "auto",
    nextTile: 0,
  });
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

test("Next tile: Off by default, -60 to 60 in steps of 10 kept (a minus dims), any other value reads Off, the rest kept", () => {
  const store = memory();
  const settings = createSettings(() => store);
  for (const step of [-60, -50, -40, -30, -20, -10, 0, 10, 20, 30, 40, 50, 60]) {
    settings.set({ nextTile: step });
    assert.equal(createSettings(() => store).get().nextTile, step, String(step));
  }
  settings.set({ nextTile: 40 });
  assert.equal(createSettings(() => store).get().nextTile, 40);
  settings.set({ nextTile: 60 });
  assert.equal(createSettings(() => store).get().nextTile, 60);
  assert.deepEqual(JSON.parse(store.items.get(KEY) ?? ""), {
    v: 1,
    size: "normal",
    controls: "auto",
    nextTile: 60,
  });
  // 35, -35 and -70 are not steps; "-40" (and one with a true minus) is text, never converted.
  for (const bad of [35, -35, -70, 100, "40", "-40", "\u221240", null, 20.5, -20.5, undefined]) {
    const edited = memory({
      [KEY]: JSON.stringify({ v: 1, size: "large", controls: "never", nextTile: bad }),
    });
    assert.deepEqual(
      createSettings(() => edited).get(),
      { size: "large", controls: "never", nextTile: 0 },
      String(bad),
    );
  }
  const old = memory({ [KEY]: JSON.stringify({ v: 1, size: "small", controls: "always" }) });
  assert.deepEqual(createSettings(() => old).get(), {
    size: "small",
    controls: "always",
    nextTile: 0,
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
