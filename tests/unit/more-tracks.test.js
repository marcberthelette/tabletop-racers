import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pickTrack } from "../../src/game/pick.js";
import { sameTiles } from "../../src/game/builder.js";
import { checkTrack } from "../../src/game/track.js";
import { TRACKS } from "../../src/game/tracks.js";

const loops = TRACKS.filter((t) => t.mode === "laps");
const NEW = ["egg-cup", "butter-dish", "jam-jar", "toast-rack", "cereal-bowl", "teapot"];

test("the built-in list: eight lap tracks, easiest first, then A to B", () => {
  assert.deepEqual(
    TRACKS.map((t) => t.id),
    ["short-loop", "long-loop", ...NEW, "a-to-b"],
  );
  assert.deepEqual(
    TRACKS.map((t) => t.name),
    [
      "Short loop",
      "Long loop",
      "Egg cup",
      "Butter dish",
      "Jam jar",
      "Toast rack",
      "Cereal bowl",
      "Teapot",
      "A to B",
    ],
  );
});

test("eight valid loops: each passes the laps check, and no two of the eight have the same tiles", () => {
  assert.equal(loops.length, 8);
  for (const t of loops) assert.ok(checkTrack(t.track, "laps").ok, t.name);
  for (let i = 0; i < loops.length; i++) {
    for (let j = i + 1; j < loops.length; j++) {
      assert.ok(!sameTiles(loops[i].track, loops[j].track), `${loops[i].name} / ${loops[j].name}`);
    }
  }
});

test("pick rule: one of the list, never the last pick, and every other track can come out", () => {
  const list = loops;
  for (const last of [null, "short-loop", "teapot"]) {
    const seen = new Set();
    for (let i = 0; i < 800; i++) {
      const pick = pickTrack(list, last, i / 800);
      assert.ok(list.includes(pick));
      assert.notEqual(pick.id, last);
      seen.add(pick.id);
    }
    assert.equal(seen.size, last === null ? 8 : 7);
  }
});

test("pick rule: a number out of range is clamped and still gives a track", () => {
  for (const n of [-1, 1, 5, NaN, Infinity, -Infinity]) {
    assert.ok(loops.includes(pickTrack(loops, "jam-jar", n)));
  }
  assert.equal(pickTrack(loops, null, 0), loops[0]);
  assert.equal(pickTrack(loops, null, 1), loops[7]);
  assert.equal(pickTrack(loops.slice(0, 1), "short-loop", 0.5), loops[0], "a list of one repeats");
});

test("fixed tiles: the eight are written in tracks.js, not made by the generator when the game loads", () => {
  const source = readFileSync(new URL("../../src/game/tracks.js", import.meta.url), "utf8");
  assert.ok(!/generate/.test(source.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
  // A change to these tiles would change the track's best times: this fails so it is deliberate.
  const hashes = {
    "short-loop": "07180a449f40",
    "long-loop": "36afcb683364",
    "egg-cup": "153d99ea581e",
    "butter-dish": "46d097c15646",
    "jam-jar": "e09d6deabfbc",
    "toast-rack": "be5cc170f10a",
    "cereal-bowl": "960c9c2b4f7a",
    teapot: "a1a4315777c6",
  };
  for (const [id, hash] of Object.entries(hashes)) {
    const track = TRACKS.find((t) => t.id === id)?.track;
    const tiles = JSON.stringify([track?.tiles, track?.spots]);
    assert.equal(createHash("sha256").update(tiles).digest("hex").slice(0, 12), hash, id);
  }
});
