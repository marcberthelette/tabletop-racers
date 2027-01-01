// The eight built-in lap tracks of spec 40-02.
import assert from "node:assert/strict";
import test from "node:test";
import { writeCode } from "../../src/game/code.js";
import { trackId } from "../../src/game/layers.js";
import { createOpponents } from "../../src/game/opponents.js";
import { TOY_CAR } from "../../src/game/cars.js";
import { spotBar } from "../../src/game/placing.js";
import { isRetiredSpot } from "../../src/game/spots.js";
import { checkTrack, tableSize } from "../../src/game/track.js";
import { RETIRED_CODES, TRACKS, replacementOf } from "../../src/game/tracks.js";
import { createTracks } from "../../src/storage.js";
import { TRACKS as OLD } from "../old-tracks.js";

const loops = TRACKS.filter((t) => t.mode === "laps");
/** @typedef {import("../../src/game/track.js").Track} Track */

const count = (/** @type {Track} */ t, /** @type {string[]} */ ...types) =>
  t.tiles.filter((tile) => types.includes(tile.type)).length;
const kinds = (/** @type {Track} */ t) => (t.spots ?? []).map((s) => s.type);
const WIDE = ["wideStraight", "wideCurve", "wideStartFinish"];

/** What each row of the spec's table says: its table and what it holds. */
const ROWS = /** @type {Record<string, [string, (t: Track) => boolean]>} */ ({
  "short-loop": [
    "small",
    (t) => count(t, ...WIDE) === 0 && kinds(t).length >= 1 && kinds(t).length <= 2,
  ],
  "long-loop": ["large", (t) => t.tiles.filter((x) => x.item === "boost").length >= 2],
  "egg-cup": ["medium", (t) => count(t, ...WIDE) === t.tiles.length],
  "butter-dish": [
    "medium",
    (t) => [["widen"], ["outerTurn"], ["innerTurn"]].every((type) => count(t, ...type) > 0),
  ],
  "jam-jar": ["medium", (t) => count(t, "jump") >= 2 && count(t, "cross", "junction") === 0],
  "toast-rack": ["medium", (t) => count(t, "cross") >= 2],
  "cereal-bowl": ["large", (t) => count(t, "junction") >= 2],
  teapot: [
    "large",
    (t) =>
      t.open === true &&
      t.boosts === true &&
      ["mug", "bowl", "plate", "box-across", "box-down", "cup"].every((k) =>
        kinds(t).some((type) => type === k),
      ) &&
      ["honey", "milk"].every((k) => kinds(t).some((type) => type.startsWith(k))),
  ],
});

test("valid: each can be raced, holds what its row says and has an obstacle", () => {
  assert.deepEqual(
    loops.map((t) => t.id),
    Object.keys(ROWS),
  );
  for (const t of loops) {
    const [table, holds] = ROWS[t.id];
    assert.ok(checkTrack(t.track, "laps").ok, t.name);
    assert.equal(tableSize(t.track), table, t.name);
    assert.ok(holds(t.track), t.name);
    const spots = t.track.spots ?? [];
    assert.ok(spots.length >= 1, `${t.name} has an obstacle`);
    for (const spot of spots) {
      assert.ok(!isRetiredSpot(spot), t.name);
      assert.equal(spotBar(t.track, "laps", spot), null, `${t.name} ${spot.type}`);
    }
  }
});

test("computer car: Hard finishes each, from every place on the grid", () => {
  for (const t of loops) {
    for (const places of [
      [0, 1, 2],
      [3, 0, 1],
    ]) {
      const cars = createOpponents({
        track: t.track,
        mode: "laps",
        laps: 3,
        car: TOY_CAR,
        count: 3,
        level: "hard",
        places,
      });
      cars.finishAll(120 * 200);
      assert.deepEqual(
        cars.states.map((s) => s.phase),
        ["finished", "finished", "finished"],
        `${t.name} from ${places}`,
      );
    }
  }
});

test("retired: the eight old codes, each answered by the new track of its name", () => {
  const old = OLD.filter((t) => t.mode === "laps");
  assert.deepEqual(
    RETIRED_CODES,
    old.map((t) => writeCode(t.track, t.mode)),
  );
  for (const [i, code] of RETIRED_CODES.entries()) {
    assert.equal(TRACKS.find((t) => t.id === replacementOf(code))?.name, old[i].name);
  }
  assert.equal(replacementOf(String(trackId(loops[0].track, "laps"))), null);
});

test("share: the phone has each by its id, and an old road saved is the player's own", () => {
  const items = new Map();
  const tracks = createTracks(() => ({
    get length() {
      return items.size;
    },
    key: (i) => [...items.keys()][i] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }));
  for (const t of loops) {
    assert.equal(tracks.existing(undefined, "laps", t.track)?.name, t.name);
  }
  for (const t of OLD.filter((o) => o.mode === "laps")) {
    assert.equal(tracks.existing(undefined, "laps", t.track), null, t.name);
  }
});
